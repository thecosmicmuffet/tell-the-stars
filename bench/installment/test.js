'use strict';
const assert=require('node:assert/strict'),M=require('./model.js');
let passed=0;
function check(name,fn){fn();passed++;console.log('ok '+passed+' - '+name);}
function same(a,b){for(const k of M.FIELDS)assert.equal(a[k],b[k],k);}
const pick=r=>[r.paidPrincipal,r.paidExtra,r.principalWhole,r.full,r.partial,r.unpaid,
  r.principalWeeks,r.needShort,r.cash,r.paymentWeeks];
const trace={opening:10,weeks:[{income:6,need:4},{income:0,need:6},{income:10,need:2},{income:0,need:7}]};
check('hand trace: receipts are not release, and tomorrow has a cost',()=>{
  const p={weeks:4,buffer:10};
  const a=M.run(p,'none',trace),b=M.run(p,'parts',trace),c=M.run(p,'buffer',trace),d=M.run(p,'extra',trace);
  assert.deepEqual([a.paidPrincipal,a.needShort,a.cash,a.principalWeeks],[0,0,7,400]);
  assert.deepEqual([b.paidPrincipal,b.needShort,b.cash,b.principalWeeks,b.pendingPrincipal,b.full],[20,13,0,336,80,0]);
  assert.deepEqual([c.paidPrincipal,c.needShort,c.cash,c.principalWeeks,c.pendingPrincipal,c.full],[4,0,3,388,96,0]);
  assert.deepEqual([d.paidPrincipal,d.paidExtra,d.needShort,d.principalWeeks,d.pendingPrincipal],[0,20,13,400,100]);
  same(a,M.run(p,'lump',trace));same(a,M.run(p,'principal',trace));
});
check('thresholds, payment of the fifth, and no debt creation',()=>{
  const s={opening:100,weeks:[{income:0,need:0},{income:20,need:0}]};
  const r=M.run({weeks:2},'principal',s),l=M.run({weeks:2},'lump',s);
  assert.deepEqual(r.log.map(w=>[w.pp,w.pe,w.principal,w.extra]),[[100,0,0,20],[0,20,0,0]]);
  assert.deepEqual(l.log.map(w=>[w.pp,w.pe,w.principal,w.extra]),[[0,0,100,20],[100,20,0,0]]);
  assert.equal(r.full,1);assert.equal(l.full,1);assert.equal(r.principalWeeks,0);assert.equal(l.principalWeeks,100);
  const no=M.run({weeks:1},'parts',{opening:0,weeks:[{income:0,need:5}]});
  assert.equal(no.needShort,5);assert.equal(no.pendingPrincipal,100);assert.equal(no.pendingExtra,20);
});
check('normalization and API boundaries',()=>{
  assert.equal(M.normalize({buffer:'',incomeMax:0}).buffer,10);
  assert.equal(M.normalize({buffer:'',incomeMax:0}).incomeMax,0);
  assert.throws(()=>M.run({},'bogus'));
  assert.throws(()=>M.run({weeks:1},'parts',{opening:0,weeks:[]}));
  assert.throws(()=>M.run({weeks:1},'parts',{opening:0,weeks:[{need:-1,income:2}]}));
  assert.throws(()=>M.batch({seed:M.MAX_SEED},2));
  assert.equal(M.batch({seed:M.MAX_SEED},1).length,6);
  assert.throws(()=>M.batch({},0));
});
function invariant(p, count, offset=0){
  const rows=M.batch(p,count,offset),n=M.normalize(p);
  for(const r of rows){
    assert.equal(r.opening+r.income,r.metNeed+r.paidPrincipal+r.paidExtra+r.cash);
    assert.equal(r.need,r.metNeed+r.needShort);
    assert.equal(r.paidPrincipal+r.pendingPrincipal,count*M.PRINCIPAL);
    assert.equal(r.paidExtra+r.pendingExtra,count*M.EXTRA);
    assert.equal(r.principalWhole+r.partial+r.unpaid,count);
    assert.ok(r.full<=r.principalWhole&&r.principalWeeks<=count*n.weeks*M.PRINCIPAL);
    assert.ok(r.needShort>=rows[0].needShort);
    assert.equal(r.income,rows[0].income);assert.equal(r.need,rows[0].need);
  }
  const a=rows[3],b=rows[5];
  for(const k of ['opening','income','need','metNeed','needShort','needWeeks','cash','full','paymentWeeks'])
    assert.equal(a[k],b[k],k);
  assert.equal(a.paidPrincipal+a.paidExtra,b.paidPrincipal+b.paidExtra);
  assert.ok(a.principalWeeks<=b.principalWeeks);
  if(n.buffer===0)same(rows[3],rows[4]);
  for(let seed=n.seed+offset;seed<n.seed+offset+Math.min(count,20);seed++){
    const q={...n,seed},s=M.story(q);
    const A=M.run(q,'parts',s),B=M.run(q,'extra',s);
    assert.deepEqual(A.log.map(t=>[t.pp+t.pe,t.cash,t.met]),B.log.map(t=>[t.pp+t.pe,t.cash,t.met]));
    for(const [w] of M.WAYS){
      const r=M.run(q,w,s);let cash=s.opening,P=100,E=20,area=0;
      for(const t of r.log){
        assert.equal(t.met,Math.min(cash+t.income,t.need));
        assert.equal(t.cash,cash+t.income-t.met-t.pp-t.pe);
        assert.equal(t.principal,P-t.pp);assert.equal(t.extra,E-t.pe);
        assert.ok(Math.min(t.cash,t.principal,t.extra,t.pp,t.pe)>=0);
        if(w==='buffer'&&t.pp+t.pe>0)assert.ok(t.cash>=n.buffer);
        cash=t.cash;P=t.principal;E=t.extra;area+=P;
      }
      assert.equal(area,r.principalWeeks);
    }
  }
}
check('every receipt, unpaid unit, cash unit and need is accounted for',()=>invariant({},200));
check('default totals',()=>{
  assert.deepEqual(M.batch().map(pick),[
    [0,0,0,0,0,1000,5200000,471,115517,0],
    [47400,9480,474,474,0,526,4724300,916,59082,474],
    [72200,12803,722,560,0,278,4159600,4633,34676,3435],
    [99963,19553,993,955,7,0,1449900,33368,28898,24622],
    [92811,9798,636,352,364,0,2384338,2276,14713,23856],
    [99516,20000,955,955,45,0,2124874,33368,28898,24622]]);
});
check('lean income exposes the cost of the quicker return',()=>{
  assert.deepEqual(M.batch({incomeMax:8}).map(r=>[r.paidPrincipal,r.full,r.needShort,r.principalWeeks]),[
    [0,0,8232,5200000],[0,0,8232,5200000],[0,0,8232,5200000],
    [72747,0,62181,3035336],[21222,0,15452,4537956],[52890,0,62181,4004155]]);
});
check('paired cost compared with no transfer',()=>{
  let parts=0,buffer=0;
  for(let seed=1;seed<=1000;seed++){
    const p={seed},s=M.story(p),a=M.run(p,'none',s);
    parts+=Number(M.run(p,'parts',s).needShort>a.needShort);
    buffer+=Number(M.run(p,'buffer',s).needShort>a.needShort);
  }
  assert.deepEqual([parts,buffer],[1000,395]);
});
check('zero buffer parity and exact offset',()=>{
  invariant({buffer:0},100);
  const a=M.batch({},40,0),b=M.batch({},60,40),c=M.batch({},100);
  for(let i=0;i<c.length;i++)for(const k of M.FIELDS)assert.equal(a[i][k]+b[i][k],c[i][k]);
});
if(process.env.INSTALLMENT_ROBUST==='1'){
  check('three disjoint fresh seed blocks',()=>{for(const seed of [50001,70001,90001])invariant({seed},1000);});
  check('10,000 additional cases',()=>invariant({seed:20001},10000));
  check('500 varied settings',()=>{for(let i=0;i<500;i++)invariant({seed:i*37,weeks:i%104+1,
    openingMax:i%21,incomeMax:i%21,needMax:2+(i*3)%15,buffer:(i*7)%31},24);});
}
console.log(passed+' checks passed');
