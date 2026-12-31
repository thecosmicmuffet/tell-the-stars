'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const M=require('./model'), C=require('../copies/model');
let passed=0;
function check(name,f){f();passed++;console.log('  ok '+name);}
function near(a,b,e=1e-8){assert.ok(Math.abs(a-b)<=e,a+' != '+b);}
function sameExcept(a,b,keys){for(const k of M.METRICS)if(!keys.includes(k))near(a[k],b[k]);}
check('shared passage and matched source trajectories at two dates',()=>{
  assert.equal(M.LEN,24);assert.equal(M.SIZE,22);
  for(const seed of [1,41,5001])for(const alike of [false,true]){
    const p={seed,alike,meeting:300,arrival:600};
    const w=M.witnesses(p), c=C.run({...p,rule:'apart'},true);
    assert.deepEqual(w.a,c.series[300][0]);assert.deepEqual(w.b,c.series[300][1]);assert.deepEqual(w.later.letters,c.series[600][2]);
  }
});
check('normalization preserves zero rate, zero slots and identical dates',()=>{
  const p=M.normalize({rate:0,slots:0,meeting:600,arrival:1});
  assert.equal(p.rate,0);assert.equal(p.slots,0);assert.equal(p.arrival,600);
  assert.throws(()=>M.normalize({third:'oracle'}),/Unknown/);
});
check('two differing witnesses: a mark retains uncertainty but no alternate value',()=>{
  const [a,b]=[[2],[3]];
  const mark=M.collate(a,b,'mark',0);assert.deepEqual(mark.records,[{a:2,flag:'differs',b:null}]);
  const r=M.read(mark.records[0],null);assert.deepEqual(r.values,[2]);assert.ok(r.missingDissent);assert.equal(r.corroborated,false);
  const line=M.collate(a,b,'line',0);assert.equal(line.records[0].flag,'unknown');
});
check('margin allows correction only on distinct support; a tie is not proof',()=>{
  const rec={a:2,b:3,flag:'differs'};
  assert.equal(M.read(rec,null).chosen,2);
  assert.equal(M.read(rec,{source:'C',value:3}).chosen,3);
  assert.equal(M.read(rec,{source:'C',value:3}).support,2);
  assert.equal(M.read(rec,{source:'C',value:4}).chosen,2);
  assert.equal(M.read(rec,{source:'C',value:4}).corroborated,false);
  assert.equal(M.read(rec,{source:'B',value:3}).chosen,2);
  assert.equal(M.read(rec,{source:'B',value:3}).support,1);
});
check('agreement marker reconstructs B; hidden conflict is not a vote',()=>{
  const rec={a:2,b:null,flag:'agrees'};
  assert.deepEqual(M.read(rec,{source:'C',value:3}).sources,{A:2,B:2,C:3});
  assert.equal(M.read(rec,{source:'C',value:3}).support,2);
  assert.equal(M.read({a:2,b:null,flag:'differs'},{source:'C',value:3}).support,1);
  assert.throws(()=>M.read(rec,{source:'B',value:3}),/Conflicting/);
});
check('a margin cap records first disputed positions, not the truth',()=>{
  const c=M.collate([1,1,1,1],[1,2,3,4],'margin',2);
  assert.equal(c.used,2);assert.deepEqual(c.records.map(r=>r.b),[null,2,3,null]);
  assert.deepEqual(c.records.map(r=>r.flag),['agrees','differs','differs','differs']);
});
// Deliberate misuse controls: read consumes an attributed, frozen A record.
// A returned choice is not another witness, and writing it into record.a is
// outside the canonical engine. These tests expose that boundary rather than
// require read to infer a version or source identity that it was not given.
check('canonical read preserves the frozen base and second witness',()=>{
  const w=M.witnesses({seed:41});
  const a=w.a.slice(), b=w.b.slice();
  for(const mode of M.MODES){
    const archive=M.collate(w.a,w.b,mode,8);
    const before=structuredClone(archive);
    for(const [i,record] of archive.records.entries()){
      Object.freeze(record);
      const observed=M.read(record,{source:w.later.source,value:w.later.letters[i]});
      assert.equal(record.a,a[i]);
      if(mode==='complete'||mode==='shelf')assert.equal(observed.sources.B,b[i]);
      assert.equal(M.read(record,null).chosen,a[i]);
    }
    assert.deepEqual(archive,before);
  }
  assert.deepEqual(w.a,a);assert.deepEqual(w.b,b);
});
check('overwriting a differing base makes the old difference flag stale',()=>{
  const rec=M.collate([2],[3],'complete',8).records[0];
  const result=M.read(rec,{source:'C',value:3});
  assert.equal(result.chosen,3);
  const overwritten={...rec,a:result.chosen};
  assert.equal(overwritten.flag,'differs');
  assert.equal(overwritten.a,overwritten.b);
  // B's explicit letter still survives, but the historical relation to A
  // has been lost unless its base or independently attributed value survives.
  assert.equal(M.read(overwritten,null).sources.B,3);
  assert.notEqual(overwritten.a,rec.a);
});
check('replacing an agreed base with C manufactures a false B reading',()=>{
  const rec=M.collate([2],[2],'complete',8).records[0];
  const later={source:'C',value:3};
  const original=M.read(rec,later);
  assert.deepEqual(original.sources,{A:2,B:2,C:3});
  assert.equal(original.chosen,2);
  const wrong=M.read({...rec,a:later.value},later);
  assert.deepEqual(wrong.sources,{A:3,B:3,C:3});
  // Rebase the flag and explicitly restore the B letter, but note that
  // calling the displayed C value A still creates a false majority.
  const flagRebased=M.read({...rec,a:3,b:2,flag:'differs'},later);
  assert.deepEqual(flagRebased.sources,{A:3,B:2,C:3});
  assert.equal(flagRebased.chosen,3);
  assert.equal(flagRebased.support,2);
  assert.notEqual(flagRebased.chosen,original.chosen);
});
check('a derived display is not a new independent source',()=>{
  const rec=M.collate([2],[3],'complete',8).records[0];
  const later={source:'C',value:3};
  const selected=M.read(rec,later);
  assert.equal(selected.chosen,3);assert.equal(selected.support,2);
  assert.deepEqual(selected.sources,{A:2,B:3,C:3});
  // The overwritten base now reports a third vote for the value chosen
  // from B and C. Even recomputing the equality flag cannot fix provenance.
  const overwritten=M.read({...rec,a:selected.chosen,b:3,flag:'agrees'},later);
  assert.equal(overwritten.chosen,selected.chosen);
  assert.equal(overwritten.support,3);
  assert.equal(M.read(rec,later).support,2);
});
check('zero drift: no extra stored symbols needed; echo is not independent',()=>{
  for(const third of M.THIRD){
    const r=M.runAll({rate:0,third}).modes;
    for(const m of M.MODES){assert.equal(r[m].chosen,24);assert.equal(r[m].coveredBefore,24);assert.equal(r[m].supportedWrong,0);assert.equal(r[m].conflicts,0);}
    assert.equal(r.complete.slots,0);assert.equal(r.shelf.slots,24);
  }
});
check('conservation of metrics, caps and compressed evidence across configurations',()=>{
  for(let i=0;i<120;i++){
    const cfg={seed:i+1,rate:(i%5)*.001,slots:i%25,meeting:1+(i*31)%600,arrival:600,alike:i%2===0,third:M.THIRD[i%3]};
    const x=M.runAll(cfg,true), r=x.modes;
    for(const m of M.MODES){
      const a=r[m];assert.equal(a.rows.length,24);
      assert.equal(a.chosen,a.primary+a.repaired-a.undone);
      assert.ok(a.coveredBefore>=a.primary && a.coveredAfter>=a.chosen && a.coveredAfter>=a.coveredBefore);
      assert.ok(a.supportedWrong<=24-a.chosen && a.unresolved+a.supportedWrong<=24);
      assert.equal(a.slotTicks,a.slots*(x.config.arrival-x.config.meeting));
      assert.ok(a.lost<=a.conflicts && a.unmarked<=a.conflicts);
      for(const row of a.rows)assert.ok(row.after.values.includes(row.after.chosen));
      if(cfg.third!=='independent'){assert.equal(a.repaired,0);assert.equal(a.undone,0);}
    }
    assert.equal(r.margin.slots,Math.min(cfg.slots,r.margin.conflicts));
    assert.equal(r.complete.slots,r.complete.conflicts);assert.equal(r.shelf.slots,24);
    assert.equal(r.complete.lost,0);
    sameExcept(r.complete,r.shelf,['slots','slotTicks','flags']);
    for(const k of ['chosen','primary','coveredBefore'])assert.equal(r.line[k],r.mark[k]);
    if(cfg.slots===0)sameExcept(r.margin,r.mark,[]);
    if(cfg.slots===24)sameExcept(r.margin,r.complete,[]);
  }
});
const memo={};
function B(p={},n=1000,seed=1){const k=JSON.stringify([p,n,seed]);return memo[k]||(memo[k]=M.batch(p,n,seed).modes);}
check('published default 1000-field results, exact count regressions',()=>{
  const b=B();
  for(const [m,expected] of Object.entries({
    line:[17.866,17.866,21.236,13.964,.125,0,0,0,10.640,10.640],
    mark:[17.866,17.866,21.236,7.916,.202,0,0,0,0,10.640],
    margin:[19.634,21.204,22.733,5.971,.306,1.841,.073,7.827,0,2.813],
    complete:[20.277,22.398,23.264,5.280,.334,2.504,.093,10.640,0,0],
    shelf:[20.277,22.398,23.264,5.280,.334,2.504,.093,24,0,0]
  })) {
    const keys=['chosen','coveredBefore','coveredAfter','unresolved','supportedWrong','repaired','undone','slots','unmarked','lost'];
    keys.forEach((k,i)=>near(b[m][k],expected[i]));
    near(b[m].primary,17.866);near(b[m].conflicts,10.64);
    near(b[m].slotTicks,b[m].slots*300);
    assert.equal(b[m].flags, m==='line'||m==='shelf'?0:24);
  }
  near(5*b.complete.slots+b.complete.flags,77.2);
  near((5*b.complete.slots+b.complete.flags)*300,23160);
  near(5*b.shelf.slots,120);near(5*b.shelf.slotTicks,36000);
});
check('complete-margin changes reconcile without mutating the base',()=>{
  let changes=0,repairs=0,undone=0,wrongToWrong=0,changedFields=0;
  for(let seed=1;seed<=1000;seed++){
    const r=M.runAll({seed},true).modes.complete;
    let n=0;
    for(const row of r.rows){
      const {record,truth,before,after}=row;
      assert.equal(before.chosen,record.a);
      assert.equal(before.sources.A,after.sources.A);
      if(after.chosen===record.a)continue;
      n++;
      // A correction can only choose B where A and B differed, with C
      // supplying the second vote; an agreement flag never changes here.
      assert.equal(record.flag,'differs');
      assert.equal(after.chosen,record.b);
      assert.equal(after.chosen,after.sources.C);
      assert.equal(after.support,2);
      if(after.chosen===truth)repairs++;
      else if(record.a===truth)undone++;
      else wrongToWrong++;
    }
    changes+=n;if(n)changedFields++;
  }
  assert.equal(changes,2636);assert.equal(changedFields,932);
  assert.equal(repairs,2504);assert.equal(undone,93);assert.equal(wrongToWrong,39);
  assert.equal(changes,repairs+undone+wrongToWrong);
  near(M.LEN*300,7200);
  near(B().complete.slotTicks+M.LEN*300,10392);
});
check('published no-third and echoed-B controls',()=>{
  for(const third of ['absent','echo']){
    const b=B({third});for(const m of M.MODES){near(b[m].chosen,17.866);near(b[m].repaired,0);near(b[m].undone,0);}
    near(b.complete.coveredBefore,22.398);near(b.complete.coveredAfter,22.398);near(b.complete.unresolved,10.640);
    if(third==='echo')near(b.line.coveredAfter,22.398);
  }
});
check('published look-alike control: corroboration can be wrong',()=>{
  const a=B({alike:true}).complete;
  near(a.chosen,19.852);near(a.coveredAfter,23.570);near(a.supportedWrong,4.148);
  near(a.unresolved,0);near(a.repaired,2.645);near(a.undone,1.412);
});
check('page uses same engine and names the offering',()=>{
  const h=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
  assert.ok(h.includes('../copies/model.js')&&h.includes('src="model.js"'));
  assert.ok(h.includes('Z_LINE_AS_SETTLEMENT'));
});
if(process.env.MARGIN_ROBUST==='1'){
  for(const seed of [1001,2001,7001,13001,23001,37001,51001,91001])check('fresh 1000-field block '+seed,()=>{
    const b=B({},1000,seed);
    assert.ok(b.complete.chosen>b.margin.chosen && b.margin.chosen>b.line.chosen);
    assert.ok(b.complete.coveredBefore>b.margin.coveredBefore && b.margin.coveredBefore>b.line.coveredBefore);
    assert.ok(b.complete.supportedWrong>b.mark.supportedWrong);
    sameExcept(b.complete,b.shelf,['slots','slotTicks','flags']);
  });
  check('10,000-field default ensemble',()=>{
    const b=B({},10000,1);
    near(b.line.chosen,17.8247);near(b.margin.chosen,19.5966);near(b.complete.chosen,20.2548);
    near(b.complete.coveredBefore,22.4229);near(b.complete.coveredAfter,23.2857);
    near(b.complete.repaired,2.5297);near(b.complete.undone,.0996);near(b.complete.supportedWrong,.3448);
  });
}
console.log('margin bench: '+passed+' checks passed'+(process.env.MARGIN_ROBUST==='1'?' (robust)':''));
