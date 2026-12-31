'use strict';
const assert = require('node:assert/strict');
const M = require('./model.js'), Q = require('../quiet/model.js');
let checks=0;
function check(name,fn){fn(); checks++; console.log('ok - '+name);}
const keys=['wrongOff','wrongReturned','newReturned','withheld','owed','repaired','overpaid',
  'outstanding','held','discardedOwed','excludedByProof','resumed'];
function row(r){return keys.map(k=>r[k]);}
const canonical=M.ensemble();
const joined=M.ensemble({join:.5});
const partial=M.ensemble({join:.5,proof:.5});
check('default: Quiet is reproduced and all four policies are matched',()=>{
  const q=Q.ensemble({rule:'count',needed:3,burst:20},4000);
  assert.equal(q.wrongCount,580);
  assert.equal(canonical.rows.restore.wrongOff,580);
  assert.equal(canonical.rows.restore.wrongReturned,507);
  assert.equal((100*507/580).toFixed(1),'87.4');
  assert.equal(q.back,507/580);
  for(const mode of M.MODES) assert.equal(canonical.rows[mode].resumed,1216);
});
const canonRows={
 restore:[580,507,0,56868,1104,0,0,1104,0,1104,0,1216],
 hold:[580,507,0,56868,1104,0,0,1104,56868,0,0,1216],
 replay:[580,507,0,56868,1104,812,0,292,56056,0,0,1216],
 dated:[580,507,0,56868,1104,812,0,292,56056,0,0,1216]
};
for(const mode of M.MODES)check('default '+mode,()=>assert.deepEqual(row(canonical.rows[mode]),canonRows[mode]));
const joinedRows={
 restore:[580,507,6290,44819,2893,0,0,2893,0,2893,0,13265],
 hold:[580,507,6290,44819,2893,0,0,2893,44819,0,0,13265],
 replay:[580,507,6290,44819,2893,1343,12580,1550,30896,0,0,13265],
 dated:[580,507,6290,44819,2893,1343,0,1550,30896,0,12580,13265]
};
for(const mode of M.MODES)check('half of those absent initially enroll on call five: '+mode,()=>
  assert.deepEqual(row(joined.rows[mode]),joinedRows[mode]));
check('incomplete proof preserves uncertainty instead of authorizing backpay',()=>{
  assert.deepEqual(row(partial.rows.dated),[580,507,6290,44819,2893,688,0,2205,38045,0,6086,13265]);
  assert.equal(partial.rows.dated.proofs,3308);
  assert.equal(joined.rows.dated.proofs,6797);
  assert.deepEqual(partial.rows.replay, Object.assign({},joined.rows.replay,{proofs:3308}));
});
check('no certificate cannot authorize a historical credit',()=>{
  const r=M.ensemble({join:.5,proof:0});
  const a=r.rows.dated;
  assert.equal(a.repaired,0); assert.equal(a.overpaid,0);
  assert.equal(a.held,a.withheld); assert.equal(a.excludedByProof,0);
  assert.equal(a.resumed,joined.rows.dated.resumed);
});
check('one road with independent loss has a different interruption count',()=>{
  const a=M.ensemble({burst:1}).rows.dated;
  assert.deepEqual([a.wrongOff,a.wrongReturned,a.owed,a.repaired,a.outstanding],[273,270,364,352,12]);
});
check('near rule still has a debt even when few present are written off',()=>{
  const a=M.ensemble({rule:'near',needed:2}).rows.dated;
  assert.deepEqual([a.wrongOff,a.wrongReturned,a.owed,a.repaired,a.outstanding],[1,1,2,2,0]);
});
check('retained static histories match Quiet event for event',()=>{
  for(const rule of Q.RULES)for(const roads of [1,2])for(const burst of [1,20])for(let seed=1;seed<=100;seed++){
    const p={seed,roads,burst,rule,needed:1+seed%6,stray:.05};
    const a=M.history(p),q=Q.run(p);
    for(const k of ['heard','off','first'])assert.deepEqual(a[k],q[k]);
  }
});
check('delayed enrollment changes only the response mask, not the road',()=>{
  for(let seed=1;seed<=150;seed++)for(const rule of Q.RULES){
    const p={seed,join:.5,rule,roads:2,needed:2};
    const h=M.history(p),q=Q.run(Object.assign({},p,{there:1}));
    for(let i=0;i<Q.PEOPLE;i++){
      assert.deepEqual(h.heard[i],q.heard[i].map((x,c)=>x&&h.start[i]!==null&&c>=h.start[i]));
      const f=h.heard[i].indexOf(true);
      const eligible=h.heard[i].map((x,c)=>!x&&(f<0||c<f)&&
        (rule==='count'||h.heard.some((y,j)=>j!==i&&y[c]&&(rule==='heard'||i%2===j%2))));
      const n=eligible.map((x,c)=>x?c:null).filter(x=>x!==null);
      assert.equal(h.first[i],f<0?null:f); assert.equal(h.off[i],n.length<2?null:n[1]);
    }
  }
});
check('every candidate has one outcome; an owed credit is repaired, held or discarded',()=>{
  for(let seed=1;seed<=1000;seed++) {
    const h=M.history({seed,join:(seed%3)/2,proof:(seed%4)/3,roads:1+seed%2,needed:1+seed%6,rule:Q.RULES[seed%3]});
    for(const mode of M.MODES){
      const r=M.apply(mode,h,true);
      assert.equal(r.withheld,r.repaired+r.overpaid+r.held+r.discarded+r.excludedByProof);
      assert.equal(r.owed,r.repaired+r.heldOwed+r.discardedOwed);
      assert.equal(r.outstanding,r.heldOwed+r.discardedOwed);
      assert.equal(r.returned,r.wrongReturned+r.newReturned);
      if(mode==='dated')assert.equal(r.overpaid,0);
      for(const a of r.people) {
        assert.equal(a.slots.length,new Set(a.slots.map(x=>x.call)).size);
        for(const s of a.slots) {
          assert.ok(s.call>=a.off);
          if(a.first!==null)assert.ok(s.call<a.first);
          if(s.status==='paid'){
            assert.equal(s.paidAt,a.first);
            if(mode==='dated')assert.ok(a.certificate!==null&&s.call>=a.certificate);
          } else assert.equal(s.paidAt,null);
        }
      }
    }
  }
});
check('seed 189: identical heard roll, different past entitlement',()=>{
  const a=M.history({seed:189,there:1,join:0}),b=M.history({seed:189,there:0,join:1});
  for(const k of ['heard','off','first'])assert.deepEqual(a[k],b[k]);
  assert.deepEqual(a.off,Array(7).fill(2)); assert.deepEqual(a.first,Array(7).fill(5));
  assert.deepEqual(a.heard,Array.from({length:7},()=>[false,false,false,false,false,true]));
  for(const [h,owed,extra] of [[a,21,0],[b,7,14]]){
    const r=M.apply('replay',h),d=M.apply('dated',h);
    assert.deepEqual([r.withheld,r.owed,r.repaired,r.overpaid,r.resumed],[21,owed,owed,extra,7]);
    assert.deepEqual([d.repaired,d.overpaid,d.excludedByProof],[owed,0,extra]);
  }
});
check('all gone, nobody answers; no paid repair or inferred entitlement',()=>{
  for(const mode of M.MODES){
    const a=M.run(mode,{there:0,join:0});
    assert.equal(a.owed,0);assert.equal(a.repaired,0);assert.equal(a.overpaid,0);
  }
});
check('clear wire with static enrollment has no wrongful exclusion',()=>{
  for(const mode of M.MODES) {
    const r=M.run(mode,{loss:0,stray:0,join:0});
    assert.equal(r.wrongOff,0);assert.equal(r.owed,0);
  }
});
check('near rule cannot find an entirely absent roll',()=>{
  const r=M.run('dated',{there:0,join:0,rule:'near',needed:1});
  assert.equal(r.off,0);assert.equal(r.held,0);
});
for(const [p,expected] of [
  [{fields:10000},[2955,2151,804,0,0]],
  [{fields:10000,join:.5},[7648,3654,3994,31484,31484]],
  [{fields:10000,join:.5,proof:.5},[7648,1838,5810,31484,15594]]
])check('10,000 fields '+JSON.stringify(p),()=>{
  const {rows:r}=M.ensemble(p);
  assert.deepEqual([r.dated.owed,r.dated.repaired,r.dated.outstanding,r.replay.overpaid,r.dated.excludedByProof],expected);
  assert.equal(r.dated.overpaid,0);
});
check('eight seed blocks: dated repair preserves legitimate replay but rejects backdating',()=>{
  const expected=[[710,342,368,3098],[666,328,338,3298],[757,367,390,3000],[760,306,454,3184],
    [797,451,346,3260],[645,327,318,3248],[772,346,426,3046],[756,342,414,3202]];
  [1,1001,2001,3001,4001,5001,10001,50001].forEach((seed,i)=>{
    const r=M.ensemble({seed,fields:1000,join:.5}).rows;
    assert.deepEqual([r.dated.owed,r.dated.repaired,r.dated.outstanding,r.replay.overpaid],expected[i]);
    assert.equal(r.dated.repaired,r.replay.repaired);assert.equal(r.dated.overpaid,0);
    assert.equal(r.dated.excludedByProof,r.replay.overpaid);
  });
});
check('Restore discards nonreturning episodes without releasing what is owed',()=>{
  let never=0,neverEnrolled=0,heldAbsent=0,heldOwed=0,discardedOwed=0;
  for(let seed=1;seed<=4000;seed++){
    const h=M.history({seed}),restore=M.apply('restore',h,true),dated=M.apply('dated',h,true);
    for(const a of restore.people){
      if(a.off===null||a.first!==null)continue;
      const d=dated.people[a.person];
      never++;
      assert.ok(a.slots.every(x=>x.status==='discarded'));
      assert.ok(d.slots.every(x=>x.status==='held'));
      if(a.start===null){neverEnrolled++;heldAbsent+=d.slots.length;}
      else{heldOwed+=d.slots.filter(x=>x.owed).length;discardedOwed+=a.slots.filter(x=>x.owed).length;}
    }
  }
  assert.deepEqual([never,never-neverEnrolled,heldAbsent,heldOwed,discardedOwed],
    [14014,73,55764,292,292]);
  const r=canonical.rows.restore,d=canonical.rows.dated;
  assert.deepEqual([r.discarded,r.discardedOwed,r.outstanding,d.held],
    [56868,1104,1104,56056]);
});
check('compact dated exclusion episodes reconstruct the same Dated payments',()=>{
  for(const [p,expected] of [[{},812],[{join:.5},1343],[{join:.5,proof:.5},688]]){
    let episodes=0,candidates=0,paid=0;
    for(let seed=1;seed<=4000;seed++){
      const h=M.history(Object.assign({seed},p)),d=M.apply('dated',h,true);
      let fieldPaid=0;
      for(let i=0;i<Q.PEOPLE;i++){
        if(h.off[i]===null)continue;
        // One episode records its start, end (if heard), and available proof.
        // Reconstruct a count using dates alone, with no per-call ledger.
        const episode={off:h.off[i],end:h.first[i],certificate:h.certificates[i]};
        episodes++;
        candidates+=(episode.end===null?Q.CALLS:episode.end)-episode.off;
        const eligible=episode.end!==null&&episode.certificate!==null
          ? Math.max(0,episode.end-Math.max(episode.off,episode.certificate)) : 0;
        assert.equal(eligible,d.people[i].slots.filter(x=>x.status==='paid').length);
        fieldPaid+=eligible;
      }
      assert.equal(fieldPaid,d.repaired+d.overpaid);
      assert.equal(d.overpaid,0);
      paid+=fieldPaid;
    }
    const ref=p.proof===.5?partial.rows.dated:p.join===.5?joined.rows.dated:canonical.rows.dated;
    assert.equal(episodes,ref.off);
    assert.equal(candidates,ref.withheld);
    assert.equal(paid,expected);
    if(!p.join) assert.deepEqual([episodes,candidates],[14521,56868]);
  }
});
check('new enrollment: fifth-call and sixth-call returns explain Replay overpayment',()=>{
  const counts={5:[0,0,0],6:[0,0,0]};
  for(let seed=1;seed<=4000;seed++){
    const r=M.run('replay',{seed,join:.5},true);
    for(const a of r.people){
      if(a.start!==M.JOIN_CALL||a.off===null||a.first===null)continue;
      const c=counts[a.first+1];
      c[0]++;
      c[1]+=a.slots.filter(x=>x.status==='paid'&&x.owed).length;
      c[2]+=a.slots.filter(x=>x.status==='paid'&&!x.owed).length;
    }
  }
  assert.deepEqual(counts,{5:[5759,0,11518],6:[531,531,1062]});
  assert.equal(counts[5][0]+counts[6][0],joined.rows.replay.newReturned);
  assert.equal(counts[5][2]+counts[6][2],joined.rows.replay.overpaid);
});
check('ensemble seeds wrap from the largest signed 31-bit value to zero',()=>{
  const p={seed:0x7ffffffe,fields:4,join:.5,proof:.5};
  const combined=M.ensemble(p).rows;
  const seeds=[0x7ffffffe,0x7fffffff,0,1];
  for(const mode of M.MODES){
    const individual=seeds.map(seed=>M.run(mode,Object.assign({},p,{seed})));
    for(const k of M.METRICS)assert.equal(combined[mode][k],individual.reduce((n,r)=>n+r[k],0));
  }
});
console.log('restitution bench: '+checks+' checks passed');
