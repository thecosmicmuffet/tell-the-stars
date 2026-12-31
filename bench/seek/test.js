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
  const v=[[1,484,136],[2,942,253],[4,1425,385],[7,1529,421],[140,1529,421]];
  for(const [capacity,ack,never] of v){
    const a=M.ensemble({capacity}).rows.witnessed;
    assert.deepEqual([a.acknowledged,a.ackNever],[ack,never]);
  }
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
console.log('seek bench: '+n+' checks passed');
