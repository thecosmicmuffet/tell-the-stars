'use strict';
const assert=require('node:assert/strict'), M=require('./model.js'), S=M.Sheaf;
let n=0;function test(name,fn){fn();console.log('ok '+(++n)+' - '+name);}
const E=M.ensemble(), R=E.rows;
const keys=['attempts','attemptedNoWrong','acknowledged','ackNever','ackUnwitnessed',
 'ackUnwitnessedNever','recordSeasons','peak','neverNoAck','neitherFoodNorAck'];
const expected={
 none:[0,0,0,0,0,0,0,0,1258,1776],
 fifo:[75824,74660,516,122,49,12,296060,8,1136,1593],
 witnessed:[3304,0,1529,421,0,0,5660,8,837,1203],
 reserve:[75719,72827,1256,361,53,17,160429,8,897,1277]
};
test('Sheaf parity for the inherited betterCorner roll, learning and food',()=>{
  for(let seed=1;seed<=200;seed++)for(const chance of [0,.15,.6,1]){
    const p={seed,chance,sheaves:seed%9,strangers:seed%9};
    const h=M.history(p),a=M.apply('none',h,true),b=S.run({...p,leaves:'betterCorner'},true);
    assert.deepEqual([a.wronged,a.back,a.fedBack,a.never,a.strangers,a.fedStrangers,a.sheavesLeft,h.learned],
      [b.wronged,b.back,b.met,b.never,b.passed,b.fed,b.left,b.learned]);
    assert.deepEqual(h.seasons.map(x=>x.off.filter(e=>e.wrong).length),b.bySeason);
    for(let y=0;y<S.SEASONS;y++)assert.deepEqual([h.seasons[y].visits.length,h.seasons[y].fedBack,h.seasons[y].off.length],
      [b.seasons[y].back,b.seasons[y].met,b.seasons[y].off]);
  }
});
test('canonical 2,000 histories match Sheaf and split witnessed from unwitnessed',()=>{
  const b=S.ensemble({leaves:'betterCorner'});
  for(const m of M.POLICIES){
    const a=R[m];assert.deepEqual([a.wronged,a.back,a.fedBack,a.never,a.fedStrangers],
      [b.wronged,b.back,b.met,b.never,b.fed]);
    assert.deepEqual([a.wronged,a.back,a.fedBack,a.never,a.off,a.witnessedWrong,a.unwitnessedWrong,a.unwitnessedNever],
      [4944,3686,3168,1258,143791,4245,699,198]);
  }
});
for(const m of M.POLICIES)test('default '+m,()=>assert.deepEqual(keys.map(k=>R[m][k]),expected[m]));
test('every address gets at most one attempt; no future knowledge in admissions, visits or search',()=>{
  for(let seed=1;seed<=200;seed++){
    const h=M.history({seed,capacity:seed%13,searches:seed%5,chance:(seed%10)/10});
    const by=new Map(h.episodes.map(e=>[e.key,e]));
    for(const mode of M.POLICIES){
      const a=M.apply(mode,h,true),seen=new Set();
      assert.equal(a.off,a.listed+a.dropped);
      assert.equal(a.listed,a.attempts+a.removedOnVisit+a.pending);
      assert.equal(a.wronged,a.back+a.never);
      assert.equal(a.wronged,a.acknowledged+a.wrongNoAck);
      assert.equal(a.never,a.ackNever+a.neverNoAck);
      assert.equal(a.wronged,a.eitherFoodOrAck+a.neitherFoodNorAck);
      assert.equal(a.attempts,a.attemptedWrong+a.attemptedNoWrong);
      for(const s of a.seasons){
        assert.ok(s.queue<=h.params.capacity);
        assert.ok(s.events.length<=h.params.searches);
        for(const x of s.events){
          const e=by.get(x.key);
          assert.ok(e.season<s.season);
          assert.ok(e.visit===null||e.visit>s.season);
          assert.ok(!seen.has(x.key));seen.add(x.key);
          if(mode==='witnessed')assert.ok(e.witnessed);
          if(x.acknowledgment){assert.ok(e.wrong&&x.delivered&&x.engaged&&(e.witnessed||x.proof));}
          if(!x.engaged)assert.equal(x.acknowledgment,false);
        }
      }
      assert.equal(seen.size,a.attempts);
    }
  }
});
test('altering hidden truth without changing public history cannot alter the search schedule',()=>{
  for(let seed=1;seed<=200;seed++){
    const h=M.history({seed});
    // Witness status and chance visits remain fixed; swap only hidden truth
    // of unwitnessed cases. This is a scheduler isolation test, not a new world.
    const altered={...h,episodes:h.episodes.map(e=>e.witnessed?e:{...e,wrong:!e.wrong})};
    for(const m of M.POLICIES){
      const events=x=>x.seasons.map(s=>s.events.map(a=>a.key));
      assert.deepEqual(events(M.apply(m,h,true)),events(M.apply(m,altered,true)));
    }
  }
});
test('capacity ladder: compact witnessed queue nearly reaches uncapped result',()=>{
  const v=[[1,484,136],[2,942,253],[4,1425,385],[5,1502,409],[6,1526,421],[7,1529,421],[8,1529,421],[140,1529,421]];
  const ladder=new Map();
  for(const [capacity,ack,never] of v){
    const rows=M.ensemble({capacity}).rows,a=rows.witnessed;
    assert.deepEqual([a.acknowledged,a.ackNever],[ack,never]);
    ladder.set(capacity,rows);
  }
  // All capacities below six (including the missing three-slot rung).
  const three=M.ensemble({capacity:3}).rows;
  ladder.set(3,three);ladder.set(0,M.ensemble({capacity:0}).rows);
  const caps=[0,1,2,3,4,5,6,7,8,140];
  for(const cap of caps){
    const a=ladder.get(cap).witnessed;
    if(cap<6)assert.ok(a.ackNever<421);
    if(cap<7)assert.ok(a.acknowledged<1529);
    if(cap<8){assert.ok(a.attempts<3304);assert.ok(a.recordSeasons<5660);}
    else assert.deepEqual([a.attempts,a.recordSeasons],[3304,5660]);
  }
  assert.deepEqual([ladder.get(7).fifo.acknowledged,ladder.get(8).fifo.acknowledged],[524,516]);
});
test('zero capacity, zero attempts, zero reach or zero willingness cannot yield acknowledgment',()=>{
  for(const p of [{capacity:0},{searches:0},{reach:0},{willing:0}]){
    const r=M.ensemble({...p,fields:100}).rows;
    for(const m of M.POLICIES)assert.equal(r[m].acknowledged,0);
  }
});
test('zero supplied proof prevents acknowledgments of unwitnessed exclusions',()=>{
  const r=M.ensemble({proof:0}).rows;
  for(const m of M.POLICIES)assert.equal(r[m].ackUnwitnessed,0);
  assert.equal(r.witnessed.acknowledged,1529);
  assert.equal(r.reserve.acknowledged,1203);
});
test('fresh seed blocks confirm the tradeoff',()=>{
  for(const seed of [2001,4001]){
    const r=M.ensemble({seed}).rows;
    assert.ok(r.witnessed.acknowledged>r.reserve.acknowledged&&r.reserve.acknowledged>r.fifo.acknowledged);
    assert.ok(r.witnessed.attempts<r.fifo.attempts/10);
    assert.equal(r.witnessed.ackUnwitnessed,0);
    assert.ok(r.reserve.ackUnwitnessedNever>0);
  }
});
test('disjoint 10,000-history block',()=>{
  const r=M.ensemble({seed:10001,fields:10000}).rows;
  assert.deepEqual([r.none.wronged,r.none.never,r.witnessed.acknowledged,r.witnessed.ackNever,r.reserve.acknowledged,r.reserve.ackNever,r.reserve.ackUnwitnessedNever],
   [23733,5883,7118,1904,6025,1662,67]);
});
test('Reserve: not-wronged attempts, delivered invitations and engagement are distinct',()=>{
  let attempts=0,delivered=0,engaged=0;
  for(let seed=1;seed<=2000;seed++){
    const h=M.history({seed}),by=new Map(h.episodes.map(e=>[e.key,e]));
    const r=M.apply('reserve',h,true);
    for(const s of r.seasons)for(const e of s.events){
      if(by.get(e.key).wrong)continue;
      attempts++;delivered+=+e.delivered;engaged+=+e.engaged;
      if(e.engaged)assert.equal(e.delivered,true);
    }
  }
  assert.deepEqual([attempts,delivered,engaged,delivered-engaged],[72827,43642,32640,11002]);
  assert.equal(attempts,R.reserve.attemptedNoWrong);
});
test('same reserve slots, different search priority: test-only reference control',()=>{
  // Independent pair of queues. First reproduce the alternating control,
  // then change only which queue gets first claim on each search.
  function control(h,firstWitnessed){
    const p=h.params,K=S.Quiet.keyed,by=new Map(h.episodes.map(e=>[e.key,e]));
    const q=[[],[]],lim=[Math.ceil(p.capacity/2),Math.floor(p.capacity/2)];
    let acknowledged=0,unwitnessed=0;
    for(let y=0;y<S.SEASONS;y++){
      const row=h.seasons[y],visits=new Set(row.visits);
      for(let c=0;c<2;c++)q[c]=q[c].filter(e=>!visits.has(e.key));
      let prefer=y%2===0?1:0;
      for(let n=0;n<p.searches&&(q[0].length||q[1].length);n++){
        const wanted=firstWitnessed?1:prefer;
        const e=q[wanted].length?q[wanted].shift():q[1-wanted].shift();
        prefer=1-prefer;
        const truth=by.get(e.key);
        const delivered=K(e.key,y,920)<p.reach,engaged=delivered&&K(e.key,y,921)<p.willing;
        const proof=engaged&&truth.wrong&&K(e.key,y,922)<p.proof;
        if(engaged&&(e.witnessed||proof)){acknowledged++;unwitnessed+=+!e.witnessed;}
      }
      for(const e of row.off){
        const c=+e.witnessed;
        if(q[c].length<lim[c])q[c].push({key:e.key,witnessed:e.witnessed});
      }
    }
    return [acknowledged,unwitnessed];
  }
  const sums=[[0,0],[0,0]];
  for(let seed=1;seed<=2000;seed++){
    const h=M.history({seed}),r=M.apply('reserve',h);
    const alternating=control(h,false);
    assert.deepEqual(alternating,[r.acknowledged,r.ackUnwitnessed]);
    [alternating,control(h,true)].forEach((a,i)=>a.forEach((v,j)=>sums[i][j]+=v));
  }
  assert.deepEqual(sums,[[1256,53],[1475,50]]);
  assert.equal(R.witnessed.acknowledged-sums[0][0],273);
  assert.equal(R.witnessed.acknowledged-sums[1][0],54);
});
test('Witnessed: chance visitors removed without outreach, food/acknowledgment overlap',()=>{
  assert.equal(R.witnessed.removedOnVisit,819);
  let removed=0,both=0;
  for(let seed=1;seed<=2000;seed++){
    const h=M.history({seed}),by=new Map(h.episodes.map(e=>[e.key,e]));
    const a=M.apply('witnessed',h,true),attempts=new Set(a.seasons.flatMap(s=>s.events.map(e=>e.key)));
    removed+=a.removedOnVisit;
    for(const s of a.seasons)for(const e of s.events)if(e.acknowledgment&&by.get(e.key).fed)both++;
    assert.equal(a.seasons.length,20);
    assert.equal(attempts.size,a.attempts);
  }
  assert.deepEqual([removed,both],[819,956]);
  assert.equal(both,R.witnessed.acknowledged+R.witnessed.fedBack-R.witnessed.eitherFoodOrAck);
  assert.equal((100*both/R.witnessed.acknowledged).toFixed(1),'62.5');
});
console.log('seek bench: '+n+' checks passed');
