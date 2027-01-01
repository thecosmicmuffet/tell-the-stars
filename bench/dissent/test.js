'use strict';
const assert=require('node:assert/strict'), M=require('./model.js'), E=require('../errand/model.js');
let checks=0;
function check(name,fn){fn(); console.log('ok '+(++checks)+' - '+name);}
const vals=(r,keys)=>keys.map(k=>r[k]);
const OUT=['right','wrong','expired','open','careMissed','asked','holdDays','answered','late','unfunded'];
function invariants(r,p) {
  const n=r.people;
  assert.equal(r.right+r.wrong+r.expired+r.open,n);
  assert.equal(r.careDelivered+r.careMissed,n*M.H);
  assert.equal(r.spent,r.careDelivered+r.asked+r.holdDays);
  assert.equal(r.spent+r.remaining,n*p.budget);
  assert.ok(r.remaining>=0&&r.careMissed>=0);
  assert.ok(r.answered+r.late<=r.asked);
  assert.equal(r.rightByReply,r.answered);
  assert.ok(r.wrongOnAgreement<=r.wrong);
  assert.ok(r.declined<=r.disagreements);
  assert.ok(r.holdDays<=n*p.maxHold);
  if(r.mode!=='leave'&&r.mode!=='borrow')assert.equal(r.careMissed,n*Math.max(0,M.H-p.budget));
  if(r.mode==='review')assert.equal(r.wrong,0);
  if(['obey','replace','leave','ask'].includes(r.mode))assert.equal(r.holdDays,0);
}
const hand={need:2,weather:[0,1,2,3,4,5,0,1,2,3],inherited:1,local:2,copied:false,
  replyAvailable:true,lag:4,protectable:true};
const sim=(mode,cfg={},w={})=>M.simulate(mode,cfg,true,{...hand,...w});

check('matched world uses Errand need/weather, deterministic keyed proposals and capped config',()=>{
  for(let seed=1;seed<=100;seed++){
    const w=M.story({seed}),ew=E.world(E.normalize({seed}));
    assert.deepEqual(w,M.story({seed}));
    assert.equal(w.need,ew.need);assert.deepEqual(w.weather,ew.weather.slice(0,M.H));
    assert.ok(w.inherited>=0&&w.inherited<M.K&&w.local>=0&&w.local<M.K);
  }
  assert.equal(M.normalize({budget:-1}).budget,0);
  assert.equal(M.normalize({copied:2}).copied,1);
  assert.equal(M.normalize({maxLag:0}).maxLag,1);
  assert.throws(()=>M.simulate('absent',{}));
});
check('declining an inherited instruction does not select the other proposal or cancel care',()=>{
  assert.deepEqual(vals(sim('obey'),['wrong','careDelivered']),[1,10]);
  assert.deepEqual(vals(sim('replace'),['right','careDelivered']),[1,10]);
  assert.deepEqual(vals(sim('leave'),['declined','expired','careMissed']),[1,1,10]);
  assert.deepEqual(vals(sim('ask'),['declined','expired','careDelivered','late']),[1,1,10,1]);
  const g=sim('guard');
  assert.deepEqual(vals(g,['right','rightByReply','holdDays','careDelivered','spent','remaining']),[1,1,1,10,12,0]);
  assert.equal(g.decisionDay,5);
  assert.equal(g.log[4].action,E.right(hand.need,hand.weather[4]));
  assert.ok(g.log[0].events.includes('question sent'));
});
check('reply at deadline precedes expiry and avoids needless extension; late reply cannot reopen',()=>{
  for(const [lag,right,late,hold] of [[2,1,0,0],[3,1,0,0],[4,1,0,1],[5,0,1,1]]){
    const r=sim('guard',{}, {lag});
    assert.deepEqual(vals(r,['right','late','holdDays']),[right,late,hold]);
    if(!right)assert.equal(r.expired,1);
  }
  assert.equal(sim('guard',{deadline:1},{lag:1}).decisionDay,2);
  assert.equal(sim('guard',{maxHold:0}).expired,1);
  assert.equal(sim('guard',{}, {protectable:false}).expired,1);
  assert.equal(sim('guard',{}, {replyAvailable:false}).expired,1);
  const open=sim('guard',{deadline:14},{replyAvailable:false});
  assert.equal(open.open,1);assert.equal(open.expired,0);
});
check('custom deadlines: a futile day-one question and a day-eleven extension beyond observation',()=>{
  const first=sim('ask',{deadline:1},{lag:1});
  assert.deepEqual(vals(first,['asked','spent','expired','late','holdDays','careDelivered']),[1,11,1,1,0,10]);
  assert.equal(first.replyArrival,2);assert.equal(first.decisionDay,null);
  assert.equal(first.log[0].status,'expired');
  const last=sim('guard',{deadline:10},{replyAvailable:false});
  assert.deepEqual(vals(last,['asked','holdDays','open','expired','careDelivered','spent','remaining']),[1,1,1,0,10,12,0]);
  assert.equal(last.log[9].deadline,11);assert.equal(last.log[9].status,'open');
  assert.equal(last.decisionDay,null);
});
check('budget is actual units: guard reserves future care, borrow can consume it, no hidden recharge',()=>{
  const g=sim('guard',{budget:10});
  assert.deepEqual(vals(g,['unfunded','asked','holdDays','careMissed','expired']),[1,0,0,0,1]);
  const b=sim('borrow',{budget:10});
  assert.deepEqual(vals(b,['asked','holdDays','careMissed','right']),[1,1,2,1]);
  assert.equal(b.log.filter(d=>d.care).length,8);
  for(const mode of M.MODES)invariants(sim(mode,{budget:0}),M.normalize({budget:0}));
  const h=sim('guard',{budget:15});assert.deepEqual(vals(h,OUT),vals(sim('borrow',{budget:15}),OUT));
});
check('same-origin agreement is not independent confirmation; provenance policy has no hidden-need access',()=>{
  const w={inherited:1,local:1,copied:true,lag:1};
  for(const m of ['obey','replace','leave','ask','guard','borrow'])
    assert.deepEqual(vals(sim(m,{},w),['wrong','asked','wrongOnAgreement']),[1,0,1]);
  for(const m of ['trace','review'])
    assert.deepEqual(vals(sim(m,{},w),['right','asked','rightByReply']),[1,1,1]);
  const noCopy=sim('trace',{}, {...w,copied:false});
  assert.equal(noCopy.wrong,1);assert.equal(noCopy.asked,0);
  for(const m of M.MODES){
    const a=sim(m,{}, {need:2,replyAvailable:false}),b=sim(m,{}, {need:4,replyAvailable:false});
    assert.equal(a.asked,b.asked);assert.equal(a.holdDays,b.holdDays);
    assert.equal(a.careDelivered,b.careDelivered);assert.equal(a.decisionNeed,b.decisionNeed);
    assert.deepEqual(a.log.map(d=>d.action),b.log.map(d=>d.action));
  }
});
check('published default cohort exact counts and conservation',()=>{
  const b=M.batch({},4000);
  const expected=[
    [2978,1022,0,0,0,0,0,0,0,0],
    [2693,1307,0,0,0,0,0,0,0,0],
    [2186,275,1539,0,15390,0,0,0,0,0],
    [2552,275,1173,0,0,1539,0,366,650,0],
    [2649,275,1076,0,0,1539,966,463,553,0],
    [2974,275,751,0,2309,1539,3275,788,228,0],
    [2285,54,1661,0,0,2369,1509,708,841,0],
    [1242,0,2758,0,0,4000,2537,1242,1379,0]
  ];
  for(let i=0;i<M.MODES.length;i++){
    const r=b.modes[M.MODES[i]];assert.deepEqual(vals(r,OUT),expected[i]);invariants(r,b.config);
    assert.equal(r.disagreements,1539);assert.equal(r.agreedWrong,275);
  }
});
check('paired Borrow care costs, and copied wrong agreements in the published cohort',()=>{
  let copiedWrong=0, gain=0, gainMissed=0, noGain=0, noGainMissed=0;
  for(let seed=1;seed<=4000;seed++){
    const p={seed},w=M.story(p),g=M.simulate('guard',p,false,w),b=M.simulate('borrow',p,false,w);
    if(w.copied&&w.inherited!==w.need&&w.local===w.inherited)copiedWrong++;
    assert.ok(b.right>=g.right);
    if(b.right>g.right){
      assert.ok(b.careMissed>0);
      gain++;gainMissed+=b.careMissed;
    }else if(b.careMissed>0){noGain++;noGainMissed+=b.careMissed;}
  }
  assert.deepEqual([copiedWrong,gain,gainMissed,noGain,noGainMissed],[221,325,677,544,1632]);
  assert.equal(gain+noGain,869);assert.equal(gainMissed+noGainMissed,2309);
});
check('published echo, contrary expertise, clear, silence and reserve controls',()=>{
  const B=k=>M.batch(M.PRESETS[k],4000).modes;
  const e=B('echo');assert.equal(e.guard.disagreements,0);assert.equal(e.guard.wrong,1022);assert.equal(e.trace.wrong,0);assert.equal(e.trace.right,1242);
  const s=B('skeptical');assert.equal(s.obey.right,1400);assert.equal(s.replace.right,3395);
  const c=B('clear');assert.equal(c.guard.right,3725);assert.equal(c.review.right,4000);
  const q=B('silent');assert.deepEqual(vals(q.borrow,['right','holdDays','careMissed']),[2186,5072,3804]);
  const x=B('exact');assert.equal(x.guard.unfunded,1539);assert.equal(x.guard.careMissed,0);assert.equal(x.borrow.careMissed,4145);
  const r=B('reserve');assert.deepEqual(vals(r.guard,OUT),vals(r.borrow,OUT));assert.equal(r.guard.right,2974);assert.equal(r.guard.careMissed,0);
  const f=B('early');assert.equal(f.guard.right,2403);assert.equal(f.borrow.careMissed,2908);
});
check('seed boundary wraps; small aggregates match manual runs',()=>{
  const p={seed:0x7ffffff};
  const b=M.batch(p,2);
  for(const m of M.MODES){
    const a=M.simulate(m,p),z=M.simulate(m,{seed:0});
    for(const k of M.FIELDS)assert.equal(b.modes[m][k],a[k]+z[k]);
  }
});
check('deterministic fuzz: partitions, conservation, guarded care, decision causality',()=>{
  for(let i=0;i<350;i++){
    const u=k=>E.Quiet.keyed(i,0,7000+k);
    const p=M.normalize({seed:i,deadline:1+Math.floor(u(1)*14),maxLag:1+Math.floor(u(2)*12),budget:Math.floor(u(3)*31),
      protectable:u(4),maxHold:Math.floor(u(5)*11),replyProb:u(6),copied:u(7),inheritedAccuracy:u(8),localAccuracy:u(9)});
    const w=M.story(p);
    for(const m of M.MODES){
      const r=M.simulate(m,p,true,w);invariants(r,p);
      assert.equal(r.log.length,M.H);
      assert.equal(r.log.filter(d=>d.action!==null).length,r.right+r.wrong);
      for(let j=0;j<r.log.length;j++){
        const d=r.log[j];assert.ok(d.remaining>=0);
        if(j)assert.ok(d.remaining<=r.log[j-1].remaining);
        if(d.action!==null&&r.rightByReply)assert.equal(d.day,1+w.lag);
      }
    }
  }
});
if(process.env.DISSENT_ROBUST==='1'){
  check('four fresh disjoint 4000-person blocks preserve tradeoffs',()=>{
    for(const from of [10001,20001,30001,40001]){
      const b=M.batch({},4000,from),a=b.modes;
      for(const m of M.MODES)invariants(a[m],b.config);
      assert.ok(a.guard.right>a.ask.right&&a.borrow.right>a.guard.right);
      assert.ok(a.borrow.careMissed>2000&&a.guard.careMissed===0);
      assert.ok(a.guard.wrong>a.trace.wrong&&a.trace.wrong>a.review.wrong);
      assert.ok(a.trace.asked>a.guard.asked&&a.trace.asked<a.review.asked);
    }
  });
  check('fresh 10000-person block; budget and common-origin controls',()=>{
    const b=M.batch({},10000,60001),a=b.modes;for(const m of M.MODES)invariants(a[m],b.config);
    assert.ok(a.guard.right>a.ask.right&&a.borrow.right>a.guard.right);
    assert.ok(a.borrow.careMissed>0&&a.guard.careMissed===0);
    const e=M.batch({copied:1},10000,60001).modes;
    assert.equal(e.guard.asked,0);assert.equal(e.guard.wrong,e.obey.wrong);
    assert.equal(e.trace.wrong,0);
    const r=M.batch({budget:15},10000,60001).modes;
    assert.deepEqual(vals(r.guard,OUT),vals(r.borrow,OUT));
  });
}
console.log('bench/dissent: '+checks+' checks passed.');
