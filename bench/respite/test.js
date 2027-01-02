'use strict';
const assert=require('node:assert/strict'), M=require('./model.js'), W=M.WAYS.map(w=>w.id);
let tests=0;
function check(name,f){f();console.log('ok '+(++tests)+' - '+name)}
function close(a,b){assert.ok(Math.abs(a-b)<1e-8, a+' != '+b)}
function account(p,id){
  const n=M.normalize(p),r=M.run(n,id,true);
  assert.equal(r.asked,r.served+r.missed);assert.equal(r.care,r.served);
  assert.equal(r.ordinary+r.care+r.rest+r.unable,3*7*n.weeks);
  assert.equal(r.scheduled,3*n.weeks);
  assert.equal(r.scheduled,r.scheduledRest+r.scheduledInterrupted+r.scheduledUnable);
  assert.equal(r.rest,r.scheduledRest+r.returned);
  assert.equal(r.makeupAttempt,r.returned+r.makeupInterrupted);
  assert.equal(r.open,r.scheduledInterrupted-r.returned);
  close(n.opening+r.grown,r.eaten+r.rotted+r.spilt+r.left);
  close(r.short+r.eaten,3*7*n.weeks);
  let debt=[0,0,0],b=n.opening;
  for(const x of r.log){
    const e=M.events(n,x.day-1);
    assert.deepEqual(x.able,e.able);assert.deepEqual(x.willing,e.willing);assert.equal(x.calls,e.calls);
    const expected=x.acts.filter(a=>a==='care').length;
    assert.equal(x.calls,expected+x.missed);
    if(x.makeup>=0){assert.ok(debt[x.makeup]>0&&x.able[x.makeup]&&!x.scheduled.includes(x.makeup))}
    for(let i=0;i<3;i++){
      if(x.acts[i]==='care'){assert.ok(x.able[i]&&x.willing[i]);if(x.scheduled.includes(i))debt[i]++}
      if(i===x.makeup&&x.acts[i]==='rest')debt[i]--;
      if(!x.able[i])assert.equal(x.acts[i],'unable');
    }
    assert.deepEqual(x.open,debt);
    close(b+x.grown,x.eaten+x.rotted+x.spilt+x.barn);b=x.barn;
  }
  assert.deepEqual(r.people.map(x=>x.open),debt);
  return r;
}
check('input, repeatability and explicit zero',()=>{
  assert.deepEqual(M.run({},'return'),M.run({},'return'));
  assert.throws(()=>M.run({},'bad'),/unknown/);
  assert.throws(()=>M.batch({seed:M.MAX_SEED},2),/range/);
  assert.throws(()=>M.batch({},1,-1),/range/);
  assert.equal(M.normalize({callRate:' '}).callRate,M.DEFAULTS.callRate);
  assert.equal(M.normalize({callRate:'0',opening:0}).opening,0);
  assert.equal(M.normalize({callRate:'0'}).callRate,0);
});
check('no calls: common-day policies identical, rest is not illness',()=>{
  const p={callRate:0,unavailable:0,weeks:2};
  const a=M.run(p,'uninterrupted');for(const id of W.slice(1,4))assert.deepEqual(M.run(p,id),a);
  assert.equal(a.rest,6);assert.equal(a.together,2);
  const sick=M.run({...p,unavailable:1},'return');assert.equal(sick.rest,0);assert.equal(sick.scheduledUnable,6);
});
check('no willing responders: no calls served or rest interrupted',()=>{
  for(const id of W){const r=account({willing:0,callRate:1},id);assert.equal(r.served,0);assert.equal(r.missed,280);assert.equal(r.open,0)}
});
check('same act, same price: one shift, common pantry',()=>{
  for(const id of W)account({seed:31},id);
  const p={weeks:1,callRate:1,unavailable:0,willing:1,yield:2,leanRate:0,opening:0,rot:0,cap:100};
  const fixed=account(p,'fixed'), quiet=account(p,'uninterrupted');
  assert.equal(fixed.care,14);assert.equal(quiet.care,12);
  assert.equal(fixed.ordinary,6);assert.equal(quiet.ordinary,6);
  assert.equal(fixed.grown,12);assert.equal(quiet.grown,12);
  assert.equal(fixed.open,2);assert.equal(quiet.open,0);
});
check('a repeatedly interrupted replacement remains the same outstanding day',()=>{
  const r=account({seed:31,weeks:3},'return');
  const [a,b,c]=r.log.slice(6,9);
  assert.deepEqual(a.acts,['care','rest','rest']);assert.deepEqual(a.open,[1,0,0]);
  assert.equal(b.makeup,0);assert.equal(b.acts[0],'care');assert.deepEqual(b.open,[1,0,0]);
  assert.equal(c.makeup,0);assert.equal(c.acts[0],'rest');assert.deepEqual(c.open,[0,0,0]);
});
check('ordinary days and consent: fixed, rotate, return and stagger cover the same calls',()=>{
  for(let seed=1;seed<=100;seed++){
    const results=W.map(id=>account({seed},id));
    for(const r of results.slice(2))assert.equal(r.served,results[1].served);
    assert.equal(results[1].scheduledInterrupted,results[2].scheduledInterrupted);
    assert.equal(results[2].scheduledInterrupted,results[3].scheduledInterrupted);
    assert.equal(results[1].short,results[2].short);
    assert.ok(results[3].short+1e-8>=results[2].short);
    assert.equal(results[4].together,0);
  }
});
function figures(p,seed=1,count=1000){return M.batch({...p,seed},count).map(x=>['missed','scheduledInterrupted','returned','open','rest','together','interruptionSpread','short'].map(k=>+x[k].toFixed(2)))}
check('every default table entry',()=>{assert.deepEqual(figures({}),[
  [13.35,0,0,0,56.97,17.12,0,2.52],[2.55,10.8,0,10.8,46.17,8.97,6.62,2.52],
  [2.55,10.8,0,10.8,46.17,8.97,2.66,2.52],[2.55,10.8,10.26,0.54,56.43,8.97,2.66,7.46],
  [2.55,2.58,2.53,0.06,56.84,0,1.37,7.03]
]);const [a,b,c,d,e]=M.batch({});assert.equal(a.asked,78.532);assert.equal(b.served,75.978);
  assert.equal(d.makeupAttempt,10.778);assert.equal(d.makeupInterrupted,.521);assert.equal(d.returned,10.257);assert.equal(d.open,.541);
  for(const x of [a,b,c,d])assert.equal(x.scheduledUnable,3.03);assert.equal(e.scheduledUnable,3.108);
});
check('heavy calls table',()=>assert.deepEqual(figures({callRate:.65}),[
  [34.86,0,0,0,56.97,17.12,0,102.36],[10.4,24.47,0,24.47,32.5,2.25,10.39,102.36],
  [10.4,24.47,0,24.47,32.5,2.25,3.54,102.36],[10.4,24.47,23.23,1.23,55.74,2.25,3.54,139.41],
  [10.4,9.92,9.63,0.28,56.61,0,2.76,140.7]
]));
function fresh(seed,count){
  const [a,b,c,d,e]=M.batch({seed},count);
  assert.ok(a.missed>b.missed);close(b.missed,c.missed);close(c.missed,d.missed);close(d.missed,e.missed);
  close(b.scheduledInterrupted,c.scheduledInterrupted);close(c.scheduledInterrupted,d.scheduledInterrupted);
  assert.ok(b.interruptionSpread>c.interruptionSpread);assert.ok(d.rest>c.rest);assert.ok(d.short>c.short);
  assert.ok(e.scheduledInterrupted<d.scheduledInterrupted);assert.equal(e.together,0);
}
check('disjoint block 50001',()=>fresh(50001,1000));
if(process.env.RESPITE_ROBUST==='1'){
  check('three further disjoint blocks',()=>[90001,130001,170001].forEach(s=>fresh(s,1000)));
  check('10000 matched rosters',()=>fresh(300001,10000));
  check('500 varied configurations, boundary seed, conserved actor-days and grain',()=>{
    for(let i=0;i<500;i++){
      const p={seed:i===499?M.MAX_SEED:700001+i,weeks:1+i%12,callRate:(i%11)/10,unavailable:(i%7)/10,willing:(i%6)/5,
        yield:(i%13)/3,cap:i%17,opening:i%5,rot:(i%5)/10,leanRate:(i%4)/3};
      for(const id of W)account(p,id);
    }
    assert.equal(M.batch({seed:M.MAX_SEED},1).length,5);
  });
}
console.log('1..'+tests);
