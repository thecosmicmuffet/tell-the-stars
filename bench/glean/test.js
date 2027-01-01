'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const M = require('./model.js'), robust = process.env.GLEAN_ROBUST === '1';
let n=0;
const test=(name,f)=>{f();console.log('ok '+(++n)+' - '+name);};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8, a+' != '+b);
const fields=['aShort','bShort','afterShort','bWork','bHarvest','strength','given','taken'];
const row=r=>fields.map(k=>r[k].toFixed(2));
const expected=[
 ['0.16','7.57','2.33','49.64','71.62','2.00','0.00','0.00'],
 ['0.20','3.08','1.88','52.27','76.78','2.00','1.66','0.00'],
 ['0.21','8.32','6.92','49.28','70.75','1.88','2.42','19.36']
];
const defaults=M.batch({});
test('default table and paired harms',()=>{
 assert.deepEqual(M.MODES.map(m=>row(defaults.rows[m.id])),expected);
 assert.equal((defaults.rows.gift.bHarvest-defaults.rows.alone.bHarvest).toFixed(2),"5.15");
 assert.deepEqual(defaults.paired,{lessB:1000,moreB:0,moreA:152,moreWork:1000,moreAfterWork:680});
});
test('hand trace: bread goes to the meal, not the strength stock',()=>{
 const ys=[{lean:false,willing:true,asks:true},{lean:false,willing:false,asks:true},{lean:false,willing:true,asks:true}];
 const g=M.run({},'gift',true,ys).log, a=M.run({},'alone',true,ys).log;
 close(g[0].gift,.315); close(g[0].ate,1); close(g[0].strength,.96); close(a[0].strength,g[0].strength);
 close(g[1].gift,1); close(g[1].work,0); close(g[1].strength,.898);
 close(g[2].work,1); close(a[2].work,.35); close(g[2].bHarvest,.8082);
});
test('claim is a funded seizure of surplus and survives cessation of gifts',()=>{
 const ys=Array.from({length:8},()=>({lean:false,willing:true,asks:true}));
 const g=M.run({giftYears:1,rot:0,claimShare:.5},'claim',true,ys);
 assert.ok(g.given>0 && g.taken>0);
 for (const d of g.log) {close(d.taken,d.year===1?0: Math.max(0,d.bOpen+d.bHarvest-d.ownFood)*.5); if(d.year>1) close(d.gift,0);}
 assert.ok(M.run({giftYears:0},'claim').taken===0);
});
test('stock and action conservation, per year, separately for each actor',()=>{
 for(let seed=1;seed<=70;seed++) audit({seed});
});
function audit(p) {
 for(const m of M.MODES){
  const q=M.normalize(p), r=M.run(q,m.id,true);
  let lastFood=1;
  for(const d of r.log){
   close(d.aOpen+d.aHarvest+d.taken,d.aAte+d.gift+d.aSpill+d.aRot+d.aEnd);
   close(d.bOpen+d.bHarvest+d.gift,d.ate+d.taken+d.bSpill+d.bRot+d.bEnd);
   close(d.work,d.willing?1-q.foodLink*(1-lastFood):0);
   close(d.bHarvest,d.startStrength*q.land*(d.lean?.35:1)*d.work);
   close(d.strength,d.startStrength+q.learn*(.65+1.55*d.work-d.startStrength));
   assert.ok(d.gift<=d.ask+1e-9 && d.ate<=1+1e-9 && d.aEnd>=-1e-9 && d.bEnd>=-1e-9);
   assert.ok(d.gift<=Math.max(0,d.aOpen+d.aHarvest-d.aAte-q.keep)+1e-9);
   if(d.year>q.giftYears || m.id==='alone') close(d.gift,0);
   if(m.id!=='claim') close(d.taken,0);
   lastFood=d.ate;
  }
  close(r.aHarvest+Math.min(1.5,q.cap)+r.taken,60-r.aShort+r.given+r.aSpill+r.aRot+r.aEnd);
  close(r.bHarvest+.1+r.given,60-r.bShort+r.taken+r.bSpill+r.bRot+r.bEnd);
 }
}
test('unchosen work earns nothing but never bars bread',()=>{
 const b=M.batch({workChance:0});
 assert.equal(b.rows.gift.bWork,0); assert.equal(b.rows.gift.bHarvest,0); close(b.rows.gift.strength,.65);
 assert.deepEqual([b.rows.alone.bShort,b.rows.gift.bShort,b.rows.gift.given,b.rows.gift.afterShort].map(x=>x.toFixed(2)),['59.90','46.73','13.17','40.00']);
});
test('no nutrition-to-work link: exact matched work and harvest without transfer to strength',()=>{
 const b=M.batch({foodLink:0});
 for(const k of ['bWork','bHarvest','strength','afterWork']) close(b.rows.alone[k],b.rows.gift[k]);
 assert.deepEqual([b.rows.alone.bShort,b.rows.gift.bShort,b.rows.alone.afterShort,b.rows.gift.afterShort].map(x=>x.toFixed(2)),['3.19','1.75','0.92','0.92']);
});
test('no learning: more work but identical fixed strength',()=>{
 const b=M.batch({learn:0});
 assert.deepEqual([b.rows.alone.bShort,b.rows.gift.bShort,b.rows.alone.bWork,b.rows.gift.bWork,b.rows.alone.strength,b.rows.gift.strength].map(x=>x.toFixed(2)),['45.85','33.57','27.65','34.83','0.65','0.65']);
});
test('no request or no period of giving, all policies agree; zero seizure parity',()=>{
 for(const p of [{askChance:0},{giftYears:0}]){const b=M.batch(p,24);assert.deepEqual(b.rows.alone,b.rows.gift);assert.deepEqual(b.rows.alone,b.rows.claim);}
 const b=M.batch({claimShare:0},24);assert.deepEqual(b.rows.gift,b.rows.claim);
});
test('normalization and seed boundaries',()=>{
 assert.equal(M.normalize({learn:' ',foodLink:null}).learn,.2);
 assert.equal(M.normalize({learn:0}).learn,0);
 assert.throws(()=>M.run({},'no-such-policy')); assert.throws(()=>M.batch({seed:M.MAX_SEED},2));
 assert.throws(()=>M.batch({},0)); assert.equal(M.batch({seed:M.MAX_SEED},1).count,1);
});
test('README table matches the engine',()=>{
 const md=fs.readFileSync(path.join(__dirname,'../README.md'),'utf8');
 for(const m of M.MODES) assert.ok(md.includes('| '+[m.name,...row(defaults.rows[m.id])].join(' | ')+' |'));
});
function checkBlock(seed,count){
 const b=M.batch({seed},count), a=b.rows.alone,g=b.rows.gift,c=b.rows.claim;
 assert.equal(b.paired.lessB,count); assert.ok(g.bShort<a.bShort && g.afterShort<a.afterShort && g.bWork>a.bWork);
 assert.ok(g.aShort>a.aShort && c.bShort>g.bShort && c.taken>c.given);
}
test('disjoint block',()=>checkBlock(50001,1000));
if(robust){
 test('two further disjoint blocks and independent 10,000 pairs',()=>{
  checkBlock(90001,1000); checkBlock(120001,1000); checkBlock(300001,10000);
 });
 test('500 deterministic varied configurations, stock audit',()=>{
  for(let i=0;i<500;i++) audit({seed:200001+i,cap:1+i%6,rot:(i%11)/10,foodLink:(i%13)/12,
    learn:(i%7)/6,askChance:(i%9)/8,workChance:(i%17)/16,giftYears:i%61,keep:i%7,land:(i%16)/10,claimShare:(i%5)/4});
 });
}
console.log('1..'+n+'\nall '+n+' passed');
