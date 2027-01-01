'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const M=require('./model.js'),S=require('../storehouse/model.js');
let n=0;
function check(label,fn){fn();console.log('ok '+(++n)+' - '+label);}
const sum=a=>a.reduce((s,v)=>s+v,0),near=(a,b,t=1e-5)=>A.ok(Math.abs(a-b)<t,a+' != '+b),fmt=x=>x.toFixed(2);
const rowFields=['short','worst','homesWorse','laid','outsiderShort','lockedWhileShort','keeperShort','halfYears','priorityExtra'];
const page=fs.readFileSync(path.join(__dirname,'index.html'),'utf8'),readme=fs.readFileSync(path.join(__dirname,'../README.md'),'utf8');
function accounting(r){
  near(r.harvest,M.H*M.Y*M.N-r.short+r.rotted+r.left,1e-3);
  near(r.laid,sum(r.homes.map(h=>h.gave)));near(r.drawn,sum(r.homes.map(h=>h.got)));
  A.ok(r.short>=0&&r.left>=0);A.ok(r.homes.every(h=>h.years.every(s=>s>=0&&s<=M.N)));
}
function invariants(a) {
  const {modes:r,village:v}=a;
  for(const m of M.MODES){
    accounting(r[m]);near(r[m].harvest,r.alone.harvest);
    near(r[m].outsiderDrawn,sum(r[m].homes.map((h,i)=>v.signed[i]?0:h.got)));
    for(let h=0;h<M.H;h++)if(!v.signed[h]&&m!=='required')near(r[m].homes[h].gave,0);
  }
  for(const m of ['members','keeper']){
    near(r[m].laid,r.common.laid);r[m].homes.forEach((h,i)=>near(h.gave,r.common.homes[i].gave));
  }
  near(r.common.short,r.keeper.short,1e-4);near(r.common.drawn,r.keeper.drawn,1e-4);
  near(r.members.outsiderShort,r.alone.outsiderShort,1e-4);near(r.members.outsiderDrawn,0);
  for(const m of ['required','open','common','keeper'])near(r[m].lockedWhileShort,0,1e-4);
  if(r.common.log.length){
    for(const m of M.MODES)for(const [i,t] of r[m].log.entries()){
      A.ok(t.store>=0&&t.barn.every(x=>x>=0));
      near(sum(t.give),Math.min(t.available,sum(t.lack.map((s,h)=>m==='members'&&!v.signed[h]?0:s))),1e-4);
      for(let h=0;h<M.H;h++){
        A.ok(t.put[h]>=0&&t.put[h]<=Math.max(0,t.harvest[h]-M.N)+1e-8);
        if(['common','members','keeper'].includes(m)){
          const prior=i?r[m].log[i-1].barn[h]:0;
          if(t.put[h]>1e-8)A.ok(prior+Math.max(0,t.harvest[h]-M.N)-t.put[h]>=v.reserves[h]-1e-8);
        }
      }
    }
    for(const m of ['members','keeper'])r[m].log.forEach((t,i)=>t.put.forEach((x,h)=>near(x,r.common.log[i].put[h])));
  }
}
check('same harvests and exact Storehouse parity, all join and reserve zero',()=>{
  for(let seed=1;seed<=100;seed++){
    const a=M.runAll({seed,join:1,reserve:0},true);
    for(const mode of ['alone','required','open','common','members']){
      const s=S.run({seed,way:mode==='alone'?'alone':'store'},true),r=a.modes[mode];
      for(const f of ['harvest','short','shortLean','halfYears','laid','drawn','rotted','left'])near(s[f],r[f],1e-4);
      for(let h=0;h<M.H;h++)near(s.homes[h].short,r.homes[h].short);
    }
    invariants(a);
  }
});
check('refusal gives zero contributions; with nobody opting in all voluntary modes equal Alone',()=>{
  const a=M.runAll({join:0},true);invariants(a);
  for(const m of ['open','common','members','keeper']){near(a.modes[m].short,a.modes.alone.short);near(a.modes[m].laid,0);}
});
check('a recipient can decline the gift invitation yet receive; member gate withholds and keeper privileges',()=>{
  const signed=Array(M.H).fill(true);signed[0]=false;
  const g=[8,4,...Array(M.H-2).fill(0)],common=M.allocate('common',g,5,signed,1),members=M.allocate('members',g,5,signed,1),keeper=M.allocate('keeper',g,5,signed,1);
  near(common[0],4.5);near(common[1],0.5);near(members[0],0);near(members[1],4);near(keeper[0],1);near(keeper[1],4);
  const full=M.allocate('keeper',g,12,signed,1);near(sum(full),12);
});
check('public allocation rejects unknown policies',()=>{
  const lack=Array(M.H).fill(1),signed=Array(M.H).fill(true);
  for(const mode of ['typo','toString','',undefined])A.throws(()=>M.allocate(mode,lack,5,signed,0),/unknown mode/);
});
check('outsider receipt, opted-in nongiver receipt, and nonmember keeper priority',()=>{
  const signed=Array(M.H).fill(true);signed[0]=false;
  const reserves=Array(M.H).fill(0);reserves[1]=10;
  const harvests=Array.from({length:M.Y},(_,y)=>({lean:false,got:y===0?[2,6,25,...Array(M.H-3).fill(10)]:Array(M.H).fill(10)}));
  const a=M.runAll({keeper:0},true,{signed,reserves,harvests}),r=a.modes;
  invariants(a);
  near(r.common.homes[0].got,4.5);near(r.common.outsiderDrawn,4.5);
  near(r.members.homes[0].got,0);near(r.members.outsiderDrawn,0);
  near(r.members.homes[1].gave,0);near(r.members.homes[1].got,4);
  near(r.keeper.homes[0].got,5);near(r.keeper.outsiderDrawn,5);near(r.keeper.priorityExtra,0.5);
});
check('private reserve has real force without requiring the keeper to know it',()=>{
  const signed=Array(M.H).fill(true), reserves=Array(M.H).fill(100);
  const a=M.runAll({seed:1},true,{signed,reserves});invariants(a);near(a.modes.common.laid,0);A.ok(a.modes.open.laid>0);
});
check('matched ledgers, grain conservation, exact gifts and per-year claims across 120 varied villages',()=>{
  for(let seed=1;seed<=120;seed++)invariants(M.runAll({seed,join:(seed%11)/10,reserve:seed%31,rots:(seed%6)/5,own:(seed%8)/10,all:(seed%5)/10,keeper:seed%M.H,poor:seed%13},true));
});
check('seed/count bounds reject repeated max seeds, custom malformed harvests reject',()=>{
  A.throws(()=>M.batch({seed:M.MAX_SEED},2));A.throws(()=>M.batch({},0));A.throws(()=>M.batch({},4,-1));
  A.throws(()=>M.runAll({},false,{harvests:[]}));
  A.deepEqual(M.batch({seed:12},2).modes,M.batch({seed:1},2,12).modes);
});
check('default benchmark and static prose figures are exact',()=>{
  const b=M.batch({},1000);
  const expected=[
    ['195.90','61.20','0.00','0.00','48.53','0.00','8.52','12.99','0.00'],
    ['88.48','9.87','3.67','775.89','22.30','0.00','7.00','2.68','0.00'],
    ['94.28','11.65','3.33','580.70','17.14','0.00','7.32','3.09','0.00'],
    ['109.49','16.81','3.52','356.72','22.14','0.00','8.05','3.89','0.00'],
    ['126.98','34.24','2.97','356.72','48.53','24.14','8.04','5.95','0.00'],
    ['109.49','17.33','3.42','356.72','22.24','0.00','5.93','4.18','2.11']
  ];
  for(let i=0;i<M.MODES.length;i++){
    const m=M.MODES[i],vals=rowFields.map(f=>fmt(b.modes[m][f]/1000));
    A.deepEqual(vals,expected[i]);
    A.ok(readme.includes('| '+[M.LABELS[m],...vals].join(' | ')+' |'));
  }
  A.equal(fmt(b.modes.common.signed/1000),'8.99');
  for(const s of ['109.49','126.98','24.14','2.11','8.05','5.93','8.99','3.52','94.28'])A.ok(page.includes(s),'missing page claim '+s);
});
check('default distribution, nongivers, keeper positions and optional figures',()=>{
  let zero=0,notSigned=0,notSignedReceive=0,notSignedPriority=0,memberWorse=0,save=0,outsider=0;
  let loss=0,drawn=0,lean=0,outsiderDrawn=0;
  const extra=[0,0,0];
  for(let seed=1;seed<=1000;seed++){
    const {modes:r,village:v}=M.runAll({seed}),c=r.common,m=r.members,k=r.keeper;
    for(let h=0;h<M.H;h++){
      const d=m.homes[h].short-c.homes[h].short;
      if(v.signed[h]){if(c.homes[h].gave<1e-6)zero++;if(d>1e-6)memberWorse++;save-=d;}else outsider+=d;
    }
    if(!v.signed[v.p.keeper]){
      notSigned++;
      if(k.homes[v.p.keeper].got>1e-6)notSignedReceive++;
      if(k.priorityExtra>1e-6)notSignedPriority++;
    }
    loss+=c.worseBy;drawn+=c.drawn;lean+=c.shortLean;outsiderDrawn+=c.outsiderDrawn;extra[2]+=k.priorityExtra;
    for(let h=0;h<2;h++)extra[h]+=M.runAll({seed,keeper:h}).modes.keeper.priorityExtra;
  }
  A.deepEqual([zero,notSigned,notSignedReceive,notSignedPriority,memberWorse],[987,238,169,123,0]);
  A.deepEqual([save,outsider,loss,drawn,lean,outsiderDrawn,...extra].map(x=>fmt(x/1000)),['8.90','26.39','13.13','159.12','89.26','26.39','4.10','4.07','2.11']);
  for(const s of ['0.99','238','169','123','8.90','26.39','13.13','159.12','89.26','4.10','4.07']){
    A.ok(page.includes(s),'missing page claim '+s);A.ok(readme.includes(s),'missing README claim '+s);
  }
});
check('page numeric blanks restore defaults, explicit zeros remain zero',()=>{
  // Exercise the actual inline script, without claiming a browser layout test.
  const elements={};
  for(const [,id] of page.matchAll(/id="([^"]+)"/g)){
    let value='';
    elements[id]={get value(){return value;},set value(v){value=String(v);},innerHTML:'',textContent:'',events:{},addEventListener(k,fn){this.events[k]=fn;}};
  }
  elements.count.value='24';elements.year.value='0';
  vm.runInNewContext(page.match(/<script>([\s\S]*?)<\/script>/)[1],{KeyModel:M,document:{getElementById(id){return elements[id];}}});
  const run=()=>elements.run.events.click(),defaultRows=elements.rows.innerHTML;
  A.match(elements.status.textContent,/24 matched villages/);
  A.match(elements['trace-caption'].textContent,/famine/);
  const numeric=['join','part','rots','own','all','seed','reserve','poor'];
  const defaults=numeric.map(id=>elements[id].value);
  for(const id of numeric)elements[id].value='';
  run();
  A.deepEqual(numeric.map(id=>elements[id].value),defaults);
  A.equal(elements.rows.innerHTML,defaultRows);
  elements.join.value='0';run();
  A.match(elements.summary.innerHTML,/<b>0.00<\/b><span>Mean opt-ins/);
  A.notEqual(elements.rows.innerHTML,defaultRows);
  for(const preset of Object.keys(M.PRESETS)){
    elements.presets.events.click({target:{dataset:{preset}}});
    A.match(elements.status.textContent,/24 matched villages/);
    A.ok(!/NaN|undefined/.test(elements.rows.innerHTML));
    for(const mode of M.MODES){
      elements.world.value=mode;elements.year.value=String(M.Y-1);
      elements.world.events.change();
      A.equal((elements.trace.innerHTML.match(/<tr>/g)||[]).length,M.H);
      A.ok(!/NaN|undefined/.test(elements.trace.innerHTML));
    }
  }
});
if(process.env.KEY_ROBUST==='1'){
  check('two disjoint 1000-village blocks and a separate 10000-village run retain governance comparisons',()=>{
    for(const [start,count] of [[5001,1000],[9001,1000],[20001,10000]]){
      const {modes:r}=M.batch({},count,start);
      near(r.common.short,r.keeper.short,1e-2);near(r.common.laid,r.members.laid,1e-3);near(r.common.laid,r.keeper.laid,1e-3);
      A.ok(r.members.short>r.common.short&&r.members.lockedWhileShort>0&&r.keeper.keeperShort<r.common.keeperShort);
      A.ok(r.common.short<r.alone.short&&r.common.homesWorse>0&&r.keeper.priorityExtra>0);
    }
  });
}
console.log('bench/key: '+n+' checks passed.');
