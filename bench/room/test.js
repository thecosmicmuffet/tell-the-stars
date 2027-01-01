'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const R = require('./model.js');
let checks = 0;
function check(name, fn) { fn(); console.log('ok ' + (++checks) + ' - ' + name); }
function compareCore(a,b) { for (const f of ['hungry','long','laid','visits','spare']) assert.equal(a[f], b[f],f); }
function trace(mode, opt) { return R.run(mode,opt,true); }
function audit(mode,p) {
  const q = R.normalize(p), r = trace(mode,q);
  let counts = Object.fromEntries(R.FIELDS.map(f=>[f,0])), tired = [0,0], shelf=0, streak=0;
  for(const x of r.log) {
    assert.equal(x.off,x.week%q.every===0);
    assert.equal(x.candidate,x.up[0]&&!x.off);
    assert.equal(x.blocked,mode==='toll'&&x.candidate&&!x.accepted);
    assert.equal(x.came,x.candidate&&!x.blocked);
    assert.equal(x.room,x.came&&x.accepted);
    if(x.offered) assert.ok(x.up[1]&&x.candidate&&mode!=='alone');
    if(x.accepted) assert.ok(x.offered);
    assert.equal(x.extra,x.came&&(x.week+1)%q.every===0?1:0);
    assert.equal(x.fromShelf,shelf>0); shelf=x.extra;
    assert.equal(x.ate,x.came||x.fromShelf);
    assert.equal(x.work,x.came?1+q.load*x.extra-(x.room?q.relief:0):0);
    assert.equal(x.hostWork,x.room?q.roomCost:0);
    assert.equal(x.relief,x.room?q.relief:0);
    // An illness onset clears wear before the action. A continuing illness already has zero.
    for(let i=0;i<2;i++) if(!x.up[i]) tired[i]=0;
    tired[0]=x.came?tired[0]+x.work:Math.max(0,tired[0]-q.mend);
    tired[1]=x.hostWork>0?tired[1]+x.hostWork:Math.max(0,tired[1]-q.mend);
    assert.deepEqual(x.tired,tired);
    if(x.ate) streak=0; else {counts.hungry++; if(++streak===4) counts.long++;}
    counts.laid+=!x.up[0]; counts.hostLaid+=!x.up[1];
    counts.visits+=x.came; counts.spare+=x.extra; counts.rooms+=x.room;
    counts.offers+=x.offered; counts.declined+=x.offered&&!x.accepted;
    if(mode!=='alone'&&x.candidate&&!x.offered) counts[x.up[1]?'noOfferAble':'noOfferIll']++;
    counts.blocked+=x.blocked; counts.fedWithoutRoomVisit+=x.came&&!x.room;
    counts.fedShelf+=x.fromShelf; counts.visitorWork+=x.work;
    counts.hostWork+=x.hostWork; counts.visitorRelief+=x.relief;
  }
  for(const f of R.FIELDS) assert.equal(r[f],counts[f],f);
  assert.equal(r.hungry+r.visits+r.fedShelf,R.WEEKS); // no new visit on a scheduled rest week
  assert.equal(r.rooms+r.fedWithoutRoomVisit,r.visits);
  assert.equal(r.rooms+r.declined,r.offers);
  assert.equal(r.visitorWork+r.visitorRelief,r.visits+q.load*r.spare);
  assert.equal(r.hostWork,q.roomCost*r.rooms);
  if(mode==='gift') assert.equal(r.blocked,0);
  if(mode==='toll') assert.equal(r.blocked,r.noOfferAble+r.noOfferIll+r.declined);
  if(mode==='alone') assert.equal(r.rooms,0);
}
check('Bread only matches Two ahead tick for tick',()=>{
  for(let seed=1;seed<=100;seed++){
    const q={seed,every:2+seed%11,wear:(seed%9)/200,load:(seed%5)/2};
    const a=trace('alone',q), b=R.Two.run({...q,way:'ahead'},true);
    compareCore(a,b);
    a.log.forEach((x,i)=>{const y=b.log[i]; assert.equal(x.tired[0],y.tired[0]);assert.equal(x.ate,y.ate);assert.equal(x.came,y.came===0);});
  }
});
check('clear four-week trace: two gifts, same physical acts in gift and toll',()=>{
  const q={ill:0,wear:0,hostWear:0,offer:1,accept:1};
  const a=trace('gift',q),b=trace('toll',q);
  assert.deepEqual(a,b);
  const x=a.log.slice(0,4);
  assert.deepEqual(x.map(t=>[t.came,t.room,t.extra,t.fromShelf,t.ate,t.work,t.hostWork]),
    [[true,true,0,false,true,.25,1],[true,true,0,false,true,.25,1],[true,true,1,false,true,.75,1],[false,false,0,true,true,0,0]]);
});
check('no host offer does not gate gifts; toll withholds each new portion',()=>{
  for(const mode of ['noOffer','noAccept']){
    const q={...R.PRESETS[mode],seed:41}; const a=trace('alone',q), b=trace('gift',q), c=trace('toll',q);
    compareCore(a,b);assert.equal(a.hostLaid,b.hostLaid);assert.equal(b.rooms,0);
    assert.equal(c.visits,0);assert.equal(c.hungry,R.WEEKS);assert.ok(c.blocked>0);
    if(mode==='noAccept') assert.equal(b.offers,b.declined);
  }
});
check('released shelf portion still feeds without any fresh permission',()=>{
  const r=trace('toll',{ill:0,wear:0,hostWear:0,offer:1,accept:1});
  assert.ok(r.log[3].ate&&!r.log[3].room&&!r.log[3].offered);
});
check('room never occurs when either person is unable or on a week off',()=>{
  for(let s=1;s<=30;s++) for(const m of R.MODES) audit(m,{seed:s});
});
check('zero relief affects no visitor trajectory in freely offered world',()=>{
  for(let seed=1;seed<=50;seed++){const p={seed,relief:0}; compareCore(trace('alone',p),trace('gift',p));}
});
check('default exact headline and paired counts',()=>{
  const a=R.batch({},1000,1), triple=m=>[m.hungry,m.laid,m.hostLaid,m.visits,m.rooms,m.blocked,m.fedWithoutRoomVisit];
  assert.deepEqual(triple(a.modes.alone),[10473,10653,6899,70178,0,0,70178]);
  assert.deepEqual(triple(a.modes.gift),[8939,9059,8541,71318,44342,0,26976]);
  assert.deepEqual(triple(a.modes.toll),[44050,7584,8562,44956,44956,27420,0]);
  assert.deepEqual(a.paired.gift,{moreHungry:10,moreVisitorLaid:8,moreHostLaid:229,bothNoWorse:762});
  assert.deepEqual([a.modes.gift.noOfferIll,a.modes.gift.noOfferAble,a.modes.gift.declined],[5827,16212,4937]);
});
check('costly room and zero relief controls',()=>{
  let a=R.batch(R.PRESETS.frailHost,1000,1);
  assert.deepEqual([a.modes.gift.hungry,a.modes.gift.laid,a.modes.gift.hostLaid,a.paired.gift.moreHostLaid],[9395,9538,39693,1000]);
  a=R.batch(R.PRESETS.littleRelief,1000,1);
  assert.deepEqual([a.modes.gift.hungry,a.modes.gift.laid,a.modes.gift.hostLaid],[10473,10653,8503]);
});
check('blank, explicit zero and seed bounds',()=>{
  assert.equal(R.normalize({offer:''}).offer,R.DEFAULTS.offer);
  assert.equal(R.normalize({offer:0}).offer,0);
  assert.throws(()=>R.run('bad',{}),/unknown/);
  assert.throws(()=>R.batch({},2,R.MAX_SEED),/range/);
  assert.equal(R.batch({},1,R.MAX_SEED).count,1);
  assert.throws(()=>R.batch({},0,1),/range/);
});
check('pinned page script syntax and documentation figures',()=>{
  const page=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
  for(const s of page.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Function(s[1]);
  const readme=fs.readFileSync(path.join(__dirname,'../README.md'),'utf8');
  for(const term of ['Z_GIFT_AS_PRICE','10,473','8,939','44,050','39,693','26,976','229']) {
    assert.ok(readme.includes(term),term); assert.ok(page.includes(term),term);
  }
  const a=R.batch({},1000,1);
  for(const m of R.MODES){
    const x=a.modes[m], label=m==='toll'?'Room required':R.LABELS[m];
    const row='| '+[label,...[x.hungry,x.laid,x.hostLaid,x.visits,x.rooms,x.fedWithoutRoomVisit,x.blocked].map(v=>v.toLocaleString('en-US'))].join(' | ')+' |';
    assert.ok(readme.includes(row),row);
  }
});
check('page DOM surrogate: presets, trace, blank inputs and rejected seed range',()=>{
  const vm=require('node:vm');
  const page=fs.readFileSync(path.join(__dirname,'index.html'),'utf8'), nodes={};
  for(const match of page.matchAll(/id="([^"]+)"/g)) nodes[match[1]]={value:'',textContent:'',innerHTML:'',className:'',events:{},addEventListener(k,fn){this.events[k]=fn;}};
  for(const [k,v] of Object.entries(R.DEFAULTS)) nodes[k].value=String(v);
  nodes.pairs.value='24';nodes.mode.value='gift';nodes.traceSeed.value='41';nodes.week.value='1';
  const document={getElementById:id=>{assert.ok(nodes[id],id);return nodes[id];}};
  vm.runInNewContext(page.match(/<script>([\s\S]*?)<\/script>/)[1],{RoomModel:R,document,Intl});
  assert.match(nodes.status.textContent,/Rendered 24/);
  assert.equal((nodes.totals.innerHTML.match(/<tr>/g)||[]).length,3);
  assert.equal((nodes.trace.innerHTML.match(/<tr>/g)||[]).length,12);
  const initial=nodes.totals.innerHTML;
  nodes.offer.value='';nodes.run.events.click();assert.equal(nodes.totals.innerHTML,initial);
  nodes.offer.value='0';nodes.run.events.click();assert.notEqual(nodes.totals.innerHTML,initial);
  for(const preset of Object.keys(R.PRESETS)){
    nodes.preset.value=preset;nodes.preset.events.change();assert.match(nodes.status.textContent,/Rendered 24/);
    assert.doesNotMatch(nodes.totals.innerHTML,/NaN|Infinity|undefined/);
  }
  for(const mode of R.MODES){nodes.mode.value=mode;nodes.mode.events.change();assert.equal((nodes.trace.innerHTML.match(/<tr>/g)||[]).length,12);}
  const old=nodes.totals.innerHTML;nodes.seed.value=String(R.MAX_SEED);nodes.run.events.click();
  assert.match(nodes.status.textContent,/Run not applied/);assert.equal(nodes.totals.innerHTML,old);
});
if(process.env.ROOM_ROBUST==='1'){
  check('two disjoint 1000-pair blocks and separate 10000-pair block',()=>{
    for(const [start,n,expected] of [[5001,1000,[10682,8985,43937]],[9001,1000,[10589,8833,44031]],[50001,10000,[104067,88513,440995]]]){
      const r=R.batch({},n,start);assert.deepEqual(R.MODES.map(m=>r.modes[m].hungry),expected);
      assert.ok(r.modes.gift.laid<r.modes.alone.laid);assert.ok(r.modes.gift.hostLaid>r.modes.alone.hostLaid);
    }
  });
  check('500 varied deterministic pairs preserve both accounts',()=>{
    for(let seed=1;seed<=500;seed++) for(const m of R.MODES) audit(m,{seed,every:2+seed%11,offer:(seed%11)/10,accept:(seed%7)/6,wear:(seed%11)/200,hostWear:(seed%9)/160,roomCost:(seed%7)/2,relief:(seed%5)/4});
  });
}
console.log('bench/room: '+checks+' checks passed.');
