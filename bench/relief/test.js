'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const M=require('./model.js'), Well=require('../well/model.js');
let n=0;
function test(name,fn){fn();console.log('ok '+(++n)+' - '+name);}
const totals=(x)=>[x.potential,x.unfed,x.unsaidUnfed,x.waitingUnfed,x.visits,x.ungrantedVisits,x.unservedAppointments,x.reserveSent,x.reserveFed,x.reserveUnneeded,x.reserveDenied];
const expect={
  unbounded:[22005,9652,6535,0,5436,0,0,0,0,0,0],
  named:[22005,10638,6837,1129,4968,0,468,0,0,0,0],
  assigned:[22005,10210,6926,268,5327,549,109,0,0,0,0],
  alternate:[22005,10217,6720,641,5157,0,279,0,0,0,0],
  bridge:[22005,9798,6537,222,5157,0,279,772,419,353,84]
};
function invariants(out){
  const a=out.modes.alternate,b=out.modes.bridge;
  for(const [m,x] of Object.entries(out.modes)){
    assert.equal(x.potential,x.unfed+x.regularBread+x.reserveFed);
    assert.equal(x.unfed,x.waitingUnfed+x.otherUnfed);
    assert.equal(x.reserveStart,x.reserveLeft+x.reserveSent);
    assert.equal(x.reserveSent,x.reserveFed+x.reserveUnneeded);
    assert.equal(x.visits,x.preferredVisits+x.alternateVisits);
    assert.equal(x.visits,x.visitorA+x.visitorB);
    assert.equal(x.potential,a.potential);
    assert.ok(x.reserveLeft>=0);
    if(m!=='assigned')assert.equal(x.ungrantedVisits,0);
    if(m!=='bridge')assert.equal(x.reserveSent,0);
    if(m!=='unbounded')assert.ok(x.visits<=x.availableSlots);
  }
  for(const k of ['visits','preferredVisits','alternateVisits','ungrantedVisits','unservedAppointments','visitWait','reported','regularBread','visitorA','visitorB'])assert.equal(a[k],b[k],k);
  assert.equal(a.unfed-b.unfed,b.reserveFed);
  assert.equal(a.waitingUnfed-b.waitingUnfed,b.reserveFed);
}
const batch=(p={},count=1000,first=1)=>M.runBatch(p,count,first);
test('Well household generation preserved on a disjoint household-seed mapping',()=>{
  const v=M.buildVillage({seed:41});
  v.houses.forEach((h,i)=>{let s=Well.story({seed:41*12+i});assert.deepEqual([h.due,h.until,h.from,h.kind,h.opens],[s.names[0],s.until,s.from,s.kind,s.opens]);});
});
const q=(id,alternate=false,portion=true,preferred=0,due=1)=>({id,due,tie:id/10,preferred,alternate,portion});
test('first fill preferred visits; ungranted substitutions isolated',()=>{
  const queue=[q(0),q(1,true),q(2,false,true,1)];
  const d=M.schedule('assigned',queue,[1,1],3);
  assert.deepEqual(d.visits,[{id:0,visitor:0,granted:true},{id:2,visitor:1,granted:true}]);
  assert.deepEqual(M.schedule('assigned',queue.slice(0,2),[0,2],3).visits,[{id:0,visitor:1,granted:false},{id:1,visitor:1,granted:true}]);
  assert.deepEqual(M.schedule('alternate',queue.slice(0,2),[0,2],3).visits,[{id:1,visitor:1,granted:true}]);
  assert.deepEqual(M.schedule('unbounded',queue,[0,0],0).visits.map(x=>x.visitor),[0,0,1]);
  assert.throws(()=>M.schedule('nonsense',queue,[0,0],0));
});
test('oldest due first and tied order deterministic; portion needs separate grant',()=>{
  const queue=[q(2,false,true,0,2),q(1,false,false),q(0,false,true)];
  const d=M.schedule('bridge',queue,[0,0],1);
  assert.deepEqual(d.portions,[0]);assert.equal(d.reserveDenied,1);
  assert.deepEqual(M.schedule('bridge',queue,[1,0],1).portions,[2]);
});
function village(houses,cap){
  return {houses,capacity:Array.from({length:M.WEEKS},(_,w)=>cap(w))};
}
const h=(id,props={})=>({...q(id,false,true),from:1,until:4,kind:'unsaid',opens:true,...props});
test('visitor rests, alternate refusal and independently granted bread',()=>{
  const v=village([h(0),h(1,{alternate:true})],w=>w===1?[0,1]:[1,1]);
  const a=M.runVillage('alternate',{reserve:1},v,true),b=M.runVillage('bridge',{reserve:1},v,true),x=M.runVillage('assigned',{reserve:1},v,true);
  assert.equal(a.unfed,1);assert.equal(b.unfed,0);assert.equal(b.reserveSent,1);
  assert.deepEqual(b.log[0].portions,[0]);assert.deepEqual(b.log[0].visits,[{id:1,visitor:1,granted:true}]);
  assert.equal(x.ungrantedVisits,1);assert.equal(x.reported,1);
});
test('no hidden need or reply field enters scheduling; matched twin visits and reserve receipts',()=>{
  const v=village([h(0),h(1,{portion:false})],()=>[0,0]);
  const twin=village(v.houses.map(x=>({...x,from:40,kind:'well',opens:false})),()=>[0,0]);
  const a=M.runVillage('bridge',{reserve:4},v,true),b=M.runVillage('bridge',{reserve:4},twin,true);
  for(let i=0;i<a.log.length;i++){
    assert.deepEqual(a.log[i].queue,b.log[i].queue);assert.deepEqual(a.log[i].portions,b.log[i].portions);
    for(const z of a.log[i].queue)assert.deepEqual(Object.keys(z),['id','due','tie','preferred','alternate','portion']);
  }
  assert.equal(a.reserveFed,3);assert.equal(b.reserveUnneeded,3);
  assert.equal(a.unfed,3);assert.equal(b.unfed,0);
});
test('before appointment, after return, and after an unanswered visit, no bridge payment',()=>{
  const v=village([h(0,{due:2,until:5,opens:false}),h(1,{due:3,until:3})],()=>[1,1]);
  const a=M.runVillage('bridge',{reserve:9},v,true);
  assert.equal(a.reserveSent,0);assert.equal(a.visits,1);assert.equal(a.unservedAppointments,0);
  assert.equal(a.reported,0);assert.equal(a.unfed,6);assert.equal(a.log[0].queue.length,0);
});
test('finite capacity and won slots checked every week; reserve never overspent',()=>{
  for(let seed=1;seed<=50;seed++){
    const p={seed,slots:1,reserve:2};const v=M.buildVillage(p);
    for(const mode of M.MODES){const r=M.runVillage(mode,p,v,true);
      for(const w of r.log){const a=w.visits.filter(x=>x.visitor===0).length,b=w.visits.length-a;
        if(mode!=='unbounded'){assert.ok(a<=w.capacity[0]);assert.ok(b<=w.capacity[1]);}
        assert.ok(w.stock>=0);assert.ok(new Set(w.visits.map(x=>x.id)).size===w.visits.length);
        for(const id of w.portions){assert.ok(w.queue.find(x=>x.id===id).portion);assert.ok(!w.visits.some(x=>x.id===id));}
      }
    }
  }
});
let def;
test('exact default totals and conservation for all modes',()=>{def=batch();invariants(def);for(const m of M.MODES)assert.deepEqual(totals(def.modes[m]),expect[m]);});
test('crowded control, stock exhausted in some villages; no need-blind visits changed by bread',()=>{
  const x=batch(M.PRESETS.crowded);invariants(x);
  assert.deepEqual([x.modes.named.unfed,x.modes.alternate.unfed,x.modes.bridge.unfed,x.modes.bridge.reserveSent,x.modes.bridge.reserveFed,x.modes.bridge.reserveUnneeded,x.modes.bridge.reserveDenied],[13218,11768,10688,1929,1080,849,1177]);
});
test('zero store, zero alternate grants, and full capacity controls',()=>{
  let x=batch({reserve:0},100);invariants(x);assert.equal(x.modes.alternate.unfed,x.modes.bridge.unfed);
  x=batch({alternate:0},100);assert.equal(x.modes.named.unfed,x.modes.alternate.unfed);assert.equal(x.modes.alternate.alternateVisits,0);
  x=batch(M.PRESETS.free,100);invariants(x);assert.equal(x.modes.bridge.unfed,x.modes.unbounded.unfed);assert.equal(x.modes.bridge.reserveSent,0);
  x=batch(M.PRESETS.noVisitors,100);invariants(x);assert.equal(x.modes.named.visits,0);assert.equal(x.modes.bridge.visits,0);
});
test('batch partition, blank and zero inputs, seed and mode boundaries',()=>{
  const a=batch({},10,100),b=batch({},4,100),c=batch({},6,104);
  for(const m of M.MODES)for(const f of M.FIELDS)assert.equal(a.modes[m][f],b.modes[m][f]+c.modes[m][f]);
  assert.equal(M.normalize({slots:''}).slots,M.DEFAULTS.slots);assert.equal(M.normalize({slots:0}).slots,0);
  assert.equal(batch({},0).count,0);assert.equal(batch({},1,M.MAX_SEED).count,1);assert.throws(()=>batch({},2,M.MAX_SEED));
  assert.throws(()=>M.runVillage('bad'));assert.throws(()=>batch({},-1));
});
test('README carries every default row',()=>{
  const s=fs.readFileSync(path.join(__dirname,'../README.md'),'utf8');
  for(const m of M.MODES){const x=def.modes[m],row='| '+[M.LABELS[m],x.unfed,x.unsaidUnfed,x.waitingUnfed,x.visits,x.ungrantedVisits,x.unservedAppointments,x.reserveSent,x.reserveFed,x.reserveUnneeded,x.reserveDenied].join(' | ')+' |';assert.ok(s.includes(row),row);}
});
test('page script parses and exposes the physical and permission ledgers',()=>{
  const page=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
  for(const s of page.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(s[1]);
  for(const label of ['Unfed','Ungranted','Reserve sent','Not needed','Waiting unfed','MAX_SEED'])assert.ok(page.includes(label),label);
  const elements=new Map();
  function get(id){if(!elements.has(id))elements.set(id,{_value:id==='count'?'24':id==='week'?'4':'',get value(){return this._value;},set value(v){this._value=String(v);},innerHTML:'',textContent:'',handlers:{},addEventListener(k,f){this.handlers[k]=f;}});return elements.get(id);}
  const context={ReliefModel:M,document:{getElementById:get}};
  for(const script of page.matchAll(/<script>([\s\S]*?)<\/script>/g))vm.runInNewContext(script[1],context);
  assert.match(get('status').textContent,/Rendered 24 villages/);
  assert.match(get('results').innerHTML,/Alternate \+ bread/);
  for(const preset of Object.keys(M.PRESETS)){get('preset').value=preset;get('preset').handlers.change();assert.equal(get('error').textContent,'');assert.ok(!/NaN|undefined/.test(get('results').innerHTML));}
  get('seed').value=String(M.MAX_SEED);get('run').handlers.click();assert.match(get('error').textContent,/invalid village seed range/);assert.match(get('status').textContent,/Rendered 24 villages/);
  get('seed').value='';get('slots').value='0';get('reserve').value='';get('run').handlers.click();assert.equal(get('error').textContent,'');assert.match(get('status').textContent,/seeds 1–24/);
  for(const mode of M.MODES){get('traceMode').value=mode;for(const w of ['1','4','39']){get('week').value=w;get('traceRun').handlers.click();assert.match(get('traceStatus').textContent,/Seed 1, week/);assert.ok(!/NaN|undefined/.test(get('private').innerHTML));}}
});
if(process.env.RELIEF_ROBUST==='1'){
  test('two disjoint 1000-village blocks and a 10000-village block, matched reserve identities',()=>{
    for(const [count,seed] of [[1000,5001],[1000,10001],[10000,20001]]){
      const x=batch({},count,seed);invariants(x);
      assert.ok(x.modes.alternate.unfed<x.modes.named.unfed);
      assert.ok(x.modes.bridge.unfed<x.modes.alternate.unfed);
      assert.ok(x.modes.assigned.ungrantedVisits>0);
    }
  });
  test('500 varied deterministic villages: physical and permission invariants',()=>{
    for(let i=0;i<500;i++){
      const p={seed:50000+i,slots:i%13,preferredA:M.keyed(i,0,1),rest:M.keyed(i,0,2),alternate:M.keyed(i,0,3),portion:M.keyed(i,0,4),reserve:i%20};
      invariants(batch(p,1,p.seed));
    }
  });
}
console.log('bench/relief: '+n+' checks passed.');
