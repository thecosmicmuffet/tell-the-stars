'use strict';
const assert=require('assert/strict'), F=require('./model.js');
const Quiet=require('../quiet/model.js');
let checks=0;
function check(name,fn){fn();checks++;console.log('ok '+checks+' - '+name);}
const hand={needs:true,avoid:true,doorGrant:true,routeGrant:true,compromised:false,error:false,hold:true,routeLost:[false,true,false,false]};
function account(r,budget){
  assert.equal(r.needWeeks,r.fed+r.hungry);
  assert.equal(r.spent,r.fed+r.routeLost+r.notNeeded);
  assert.equal(r.spent+r.remaining,budget);
  assert.ok(r.remaining>=0 && r.unwanted<=r.knocks && r.routeLost<=r.routeSent);
  for(const k of F.FIELDS)assert.ok(Number.isInteger(r[k]) && r[k]>=0, k);
}
check('normalization preserves explicit zero and defaults blanks',()=>{
  assert.equal(F.normalize({need:0,budget:0,seed:0}).need,0);
  assert.equal(F.normalize({budget:0}).budget,0);
  assert.equal(F.normalize({doorGrant:'',seed:null}).doorGrant,F.DEFAULTS.doorGrant);
  assert.equal(F.normalize({seed:null}).seed,F.DEFAULTS.seed);
  assert.equal(F.normalize({budget:7}).budget,F.WEEKS);
  assert.throws(()=>F.decide('unknown',{}),/Unknown policy/);
});
check('same grants, same no: different scope and actual allocation',()=>{
  const t=F.runAll({},hand,true);
  assert.deepEqual(F.MODES.map(m=>[t[m].knocks,t[m].unwanted,t[m].fed,t[m].hungry,t[m].spent]),[[1,1,4,0,4],[0,0,0,4,0],[0,0,3,1,4],[0,0,3,1,4]]);
  assert.equal(t.whole.suppressedRoute,1);
  assert.equal(t.scoped.suppressedRoute,0);
  assert.equal(t.scoped.weeks[1].lost,1);
});
check('a friend cannot widen either ungranted route',()=>{
  for(const hold of [true,false])for(const mode of F.MODES){
    const t=F.runStory(mode,{}, {...hand,hold,doorGrant:false,routeGrant:false},true);
    assert.equal(t.knocks,0);assert.equal(t.spent,0);assert.equal(t.hungry,4);
  }
});
check('hold changes no decision without a door grant, except the misuse',()=>{
  const t=F.runAll({}, {...hand,doorGrant:false});
  assert.equal(t.direct.fed,3);assert.equal(t.scoped.fed,3);assert.equal(t.quiet.fed,3);assert.equal(t.whole.fed,0);
});
check('without an alternate grant, scoped and whole have the same physical results',()=>{
  const t=F.runAll({}, {...hand,routeGrant:false});
  for(const k of F.FIELDS)assert.equal(t.whole[k],t.scoped[k],k);
});
check('without need, quiet offers consume grain but do not count as care',()=>{
  const t=F.runAll({}, {...hand,needs:false,routeLost:[false,false,false,false]});
  assert.equal(t.direct.spent,0);assert.equal(t.scoped.spent,4);assert.equal(t.scoped.notNeeded,4);assert.equal(t.scoped.fed,0);
});
check('budget cuts delivery, not the demand denominator',()=>{
  for(const b of [0,1,2,4])for(const m of F.MODES){
    const r=F.runStory(m,{budget:b},hand,true);account(r,b);assert.equal(r.needWeeks,4);assert.ok(r.spent<=b);
    assert.equal(r.weeks.reduce((a,w)=>a+w.fed,0),r.fed);
  }
});
check('public decisions do not read hidden need, current preference, friend state or road',()=>{
  const record={doorGrant:true,routeGrant:true,hold:true};
  for(const k of ['needs','avoid','compromised','error','routeLost'])Object.defineProperty(record,k,{get(){throw Error('hidden '+k);}});
  assert.deepEqual(F.decide('scoped',record),{knock:false,quietRoute:true,heldDoor:true,suppressedRoute:false});
  assert.equal(F.decide('whole',record).quietRoute,false);
});
check('matched keyed events and extreme friend conditions',()=>{
  for(let seed=1;seed<=100;seed++){
    const a=F.buildStory({seed}), b=F.buildStory({seed,budget:0});assert.deepEqual(a,b);
    assert.equal(a.needs,Quiet.keyed(seed,0,1510)<F.DEFAULTS.need);
    const honest=F.buildStory({seed,friendError:0,compromised:0});assert.equal(honest.hold,honest.avoid);
    assert.equal(F.buildStory({seed,compromised:1}).hold,true);
  }
});
check('default figures, conserved portions, and paired scope',()=>{
  const b=F.runBatch({});
  assert.deepEqual(b.groups,{needs:523,avoid:430,hold:510,compromised:124,heldNeed:266,heldNeedNoRoute:58});
  const cols=['hungry','unmetStories','knocks','unwanted','routeSent','routeLost','notNeeded','spent','remaining'];
  assert.deepEqual(F.MODES.map(m=>cols.map(k=>b.modes[m][k])),[
    [172,69,800,339,572,118,218,2256,1744], [1134,296,397,37,264,59,95,1112,2888],
    [459,197,397,37,1824,357,682,2672,1328], [808,346,0,0,3004,590,1130,3004,996]]);
  assert.equal(b.modes.whole.suppressedRoute,390);
  for(const m of F.MODES)account(b.modes[m],4000);
  assert.equal(b.modes.scoped.fed-b.modes.whole.fed,675);
});
check('controls: perfectly informed veto, capture, absent alternate grant, broken road, thin purse',()=>{
  const expected={faithful:[[982,0,1296],[411,0,2596]],captured:[[2092,0,0],[808,0,3004]],noRoute:[[1244,37,848],[1244,37,848]],brokenRoad:[[1244,37,1112],[1244,37,2672]],thin:[[1616,37,556],[1284,37,1336]]};
  for(const [k,v] of Object.entries(expected)){
    const b=F.runBatch(F.PRESETS[k]);assert.deepEqual(['whole','scoped'].map(m=>['hungry','unwanted','spent'].map(k=>b.modes[m][k])),v,k);
  }
});
check('seed boundary, explicit empty batch and partition parity',()=>{
  assert.throws(()=>F.runBatch({seed:F.MAX_SEED},2),/seed boundary/);
  assert.throws(()=>F.runBatch({},-1),/count/);
  assert.equal(F.runBatch({seed:F.MAX_SEED},1).count,1);
  assert.equal(F.runBatch({},0).count,0);
  const a=F.runBatch({},20), b=F.runBatch({},9),c=F.runBatch({},11,9);
  for(const m of F.MODES)for(const k of F.FIELDS)assert.equal(a.modes[m][k],b.modes[m][k]+c.modes[m][k]);
});
check('page DOM surrogate: live controls, trace and retained configuration',()=>{
  const fs=require('fs'),vm=require('vm');
  const html=fs.readFileSync(require('path').join(__dirname,'index.html'),'utf8');let items={};
  const elem=id=>items[id]||(items[id]={value:id==='count'?'1000':id==='traceSeed'?'9':'',innerHTML:'',textContent:'',hidden:false,checked:false,setAttribute(k,v){this[k]=v;}});
  const ctx={FriendModel:F,document:{getElementById:elem}};vm.runInNewContext(html.match(/<script>\n([\s\S]*)<\/script>/)[1],ctx);
  assert.match(elem('status').textContent,/Rendered 1,000/);assert.match(elem('rows').innerHTML,/1,134/);assert.match(elem('rows').innerHTML,/459/);assert.match(elem('decision').textContent,/separately granted/);assert.equal(elem('hidden').hidden,true);
  elem('reveal').checked=true;elem('reveal').onchange();assert.equal(elem('hidden').hidden,false);assert.match(elem('traceRows').innerHTML,/<td>4<\/td><td>quiet<\/td><td>1<\/td><td>0<\/td><td>1<\/td>/);
  for(const k of Object.keys(F.PRESETS)){elem('count').value='24';elem('preset-'+k).onclick();assert.match(elem('status').textContent,/Rendered 24/);assert.doesNotMatch(elem('rows').innerHTML,/NaN|undefined|Infinity/);for(const m of F.MODES){elem('traceMode').value=m;elem('traceMode').onchange();assert.doesNotMatch(elem('traceRows').innerHTML,/NaN|undefined|Infinity/);}}
  elem('preset-mixed').onclick();elem('need').value='';elem('budget').value='0';elem('run').onclick();assert.match(elem('renderedConfig').textContent,/Need \(\%\) 50/);assert.match(elem('renderedConfig').textContent,/Measures per story 0/);
  let old=elem('rows').innerHTML,config=elem('renderedConfig').textContent;elem('seed').value=String(F.MAX_SEED);elem('run').onclick();assert.match(elem('status').textContent,/Run failed/);assert.equal(elem('rows').innerHTML,old);assert.equal(elem('renderedConfig').textContent,config);
  elem('preset-mixed').onclick();for(const n of ['24','200','1000','10000']){elem('count').value=n;elem('run').onclick();assert.match(elem('status').textContent,/Rendered/);}
});
if(process.env.FRIEND_ROBUST==='1'){
  check('two disjoint 1000-story blocks and a separate 10000-story block',()=>{
    const blocks=[[5001,1000, [151,1023,427,746]],[9001,1000,[107,1166,487,777]],[20001,10000,[1480,11129,4790,7920]]];
    for(const [seed,n,hunger] of blocks){const b=F.runBatch({seed},n);assert.deepEqual(F.MODES.map(m=>b.modes[m].hungry),hunger);assert.ok(b.modes.direct.unwanted>b.modes.scoped.unwanted);assert.equal(b.modes.whole.unwanted,b.modes.scoped.unwanted);for(const m of F.MODES)account(b.modes[m],4*n);}
  });
  check('500 deterministically varied stories; only granted routes, paired scope and stock-flow invariants',()=>{
    for(let seed=1;seed<=500;seed++){
      const p={seed,...Object.fromEntries(['need','avoid','doorGrant','routeGrant','friendError','compromised','routeLoss'].map((k,i)=>[k,Quiet.keyed(seed,7,1600+i)])),budget:seed%5};
      const s=F.buildStory(p), t=F.runAll(p,s,true);
      for(const m of F.MODES){const r=t[m];account(r,p.budget);assert.equal(r.needWeeks,s.needs?4:0);if(!s.doorGrant)assert.equal(r.knocks,0);if(!s.routeGrant)assert.equal(r.routeSent,0);}
      assert.equal(t.scoped.knocks,t.whole.knocks);assert.equal(t.scoped.unwanted,t.whole.unwanted);assert.ok(t.scoped.hungry<=t.whole.hungry);assert.ok(t.scoped.spent>=t.whole.spent);
    }
  });
}
console.log('bench/friend: '+checks+' checks passed.');
