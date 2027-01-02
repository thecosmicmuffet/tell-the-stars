'use strict';
const M=require('./model.js');
let n=0;
function ok(x){if(!x)throw Error('assertion failed');}
function eq(a,b){if(JSON.stringify(a)!==JSON.stringify(b))throw Error(JSON.stringify(a)+' != '+JSON.stringify(b));}
function throws(f){let caught=false;try{f();}catch(e){caught=true;}ok(caught);}
function check(name,f){f();n++;console.log('ok '+name);}
const outcomes=r=>[r.correct,r.wrong,r.held];
const c=(id,day,mark,record)=>({id,day,mark,record});
const sample={owner:1,claims:[c(0,1,true,false),c(1,8,true,true)]};
check('competing matches',()=>{
  eq(outcomes(M.run({},'private',sample)),[0,1,0]);
  eq(outcomes(M.run({},'window',sample)),[0,0,1]);
  eq(outcomes(M.run({},'both',sample)),[1,0,0]);
});
check('forgotten mark',()=>{
  const s={owner:1,claims:[c(1,4,false,true)]};
  eq(outcomes(M.run({},'window',s)),[0,0,1]);
  eq(outcomes(M.run({},'either',s)),[1,0,0]);
  eq(outcomes(M.run({},'both',s)),[0,0,1]);
});
check('observer boundary',()=>{
  for(const [way] of M.WAYS)eq(M.run({},way,sample).decision,
    M.run({},way,{...sample,owner:0}).decision);
});
check('inclusive last day, silence',()=>{
  eq(M.decide([c(1,10,true,false)],10,'window').recipient,1);
  eq(M.decide([],10,'either').recipient,null);
  eq(M.decide([],10,'either').releaseDay,10);
});
check('bounds and inputs',()=>{
  eq(M.normalize({memory:'',rivalMark:0}).memory,.8);
  eq(M.normalize({memory:'',rivalMark:0}).rivalMark,0);
  throws(()=>M.decide([],10,'unknown'));
  throws(()=>M.decide([c(1,11,true,true)],10,'window'));
  throws(()=>M.decide([c(1,1,true,true),c(1,2,true,true)],10,'window'));
  throws(()=>M.batch({seed:M.MAX_SEED},2));
  eq(M.batch({seed:M.MAX_SEED},1).length,6);
});
check('default figures',()=>{
  const rows=M.batch();
  eq(rows.map(r=>[r.correct,r.wrong,r.held,r.heldWithOwner,r.conflict,r.checks,r.custodyDays,r.ownerWait,r.ownerNoMarkCorrect]),[
    [432,525,43,0,0,0,3770,1334,87],[432,525,43,0,0,957,3770,1334,87],
    [630,91,279,147,0,1338,6480,928,0],[600,44,356,224,77,1527,10000,3796,0],
    [663,37,300,170,110,3054,10000,3796,84],[386,1,613,460,0,3054,10000,3796,0]]);
  for(const r of rows)eq([r.ownerArrived,r.rivalArrived,r.ownerNoMark],[846,681,169]);
});
check('paired changes from mark only to either evidence',()=>{
  const pairs={};
  const label=r=>r.correct?'right':r.wrong?'wrong':'held';
  for(let seed=1;seed<=1000;seed++){
    const q={seed},s=M.story(q);
    const k=label(M.run(q,'window',s))+'->'+label(M.run(q,'either',s));
    pairs[k]=(pairs[k]||0)+1;
  }
  eq([pairs['held->right'],pairs['right->held'],pairs['wrong->held'],pairs['held->wrong'],
    pairs['right->right']+pairs['held->held']+pairs['wrong->wrong']],[84,21,10,3,882]);
});
check('mark reaches all rivals',()=>{
  eq(M.batch({rivalMark:1}).map(outcomes),[
    [432,525,43],[432,525,43],[345,555,100],[219,223,558],[253,161,586],[371,12,617]]);
});
function invariant(p,count){
  const rs=M.batch(p,count);
  for(const r of rs){
    eq(r.correct+r.wrong+r.held,count);
    ok(r.correct<=r.ownerArrived&&r.wrong<=r.rivalArrived&&r.heldWithOwner<=r.held);
    ok(r.ownerNoMarkCorrect<=r.ownerNoMark&&r.ownerWait>=0&&r.custodyDays<=count*M.normalize(p).days);
  }
  eq(outcomes(rs[0]),outcomes(rs[1]));
  ok(rs[3].wrong<=rs[2].wrong&&rs[3].held>=rs[2].held);
}
check('accounting',()=>invariant({},200));
if(process.env.MARK_ROBUST==='1'){
  check('three fresh blocks',()=>{for(const seed of [50001,70001,90001])invariant({seed},1000);});
  check('large ensemble',()=>invariant({seed:20001},10000));
  check('varied settings',()=>{for(let i=0;i<500;i++)invariant({seed:i*37,days:1+i%60,
    ownerAppears:(i%11)/10,rivalAppears:((i*3)%11)/10,memory:((i*5)%11)/10,
    rivalMark:((i*7)%11)/10,ownerRecord:((i*9)%11)/10,rivalRecord:((i*2)%11)/10},24);});
}
console.log(n+' checks passed');
