/* Commons bench. Run with Node; no dependencies.
 * Assertions test the arithmetic, the observation contract, fixed paired
 * worlds and the page's live experiment rather than a winning single seed.
 */
"use strict";
const assert = require("node:assert/strict"), fs = require("node:fs"), vm = require("node:vm");
const M = require("./model.js");
let n = 0;
const ok = (name, condition) => { n++; assert.ok(condition, name); };
const near = (a,b,eps=1e-10) => Math.abs(a-b) <= eps;
const eq = (name,a,b) => {n++; assert.deepEqual(a,b,name);};
const sum = xs => xs.reduce((a,b)=>a+b,0);
eq("the documented defaults normalize without change",M.normalize({}),M.DEFAULTS);
eq("normalization keeps allowed cadence",M.normalize({intervalA:7,intervalB:24,phaseB:100,latencyB:50}).intervalA,6);
eq("phase bound follows actual cadence",M.normalize({intervalB:24,phaseB:100}).phaseB,23);
eq("latency is bounded by the common drain",M.normalize({latencyB:50}).latencyB,24);
eq("unparseable initial follows default",M.normalize({initial:"bad"}).initial,M.DEFAULTS.initial);
eq("sow horizon",M.SOW_TICKS,144);
eq("last tick",M.END-1,167);
eq("ensemble size",M.SEEDS,48);
eq("last report window",M.WINDOW,6);
ok("break-even is derived, not a free signed threshold",near(M.BREAK_EVEN,0.5));
const E=(q,m)=>m*((q+M.BREAK_EVEN)*M.GAIN-(1-q-M.BREAK_EVEN)*M.LOSS-M.DRAW);
ok("mass scales negative expected raw change",E(-.1,8)<E(-.1,1)&&E(-.1,1)<0);
ok("mass scales positive expected raw change",E(.1,8)>E(.1,1)&&E(.1,1)>0);
ok("mass cannot shift the raw zero",near(E(0,8),0)&&near(E(0,.25),0));
const d=M.contrast({});
eq("same parameters, same complete trace",M.contrast({}),d);
ok("changing seed changes the run",JSON.stringify(M.run({seed:28}))!==JSON.stringify(d.worlds.ab));
for(const w of M.WORLDS){
 const y=d.worlds[w],s=y.history;
 eq(w+" exact observation horizon",s.length,M.END);
 eq(w+" all gifts settled before endpoint",y.pending,0);
 ok(w+" bounded signed states",s.every(x=>x.state>=-M.BREAK_EVEN-1e-12&&x.state<=M.MAX_TILTH-M.BREAK_EVEN+1e-12));
 const l=y.ledger;
 ok(w+" whole signed ledger closes",near(y.endState,l.initial+l.fallow+l.settlementA+l.settlementB+l.carryA+l.carryB+l.clipping));
 ok(w+" tick-by-tick signed ledger closes",s.every(x=>near(x.rate,x.state-x.before)&&near(x.rate,x.fallow+x.settlementA+x.settlementB+x.carryA+x.carryB+x.clipping)));
 eq(w+" sow and report counts match, including probe",y.sown.length,y.reports.length);
 ok(w+" no duplicate reports",new Set(y.reports.map(x=>x.id)).size===y.reports.length);
 ok(w+" all reports disclose sender, sow time, outcome, not ground or draw",y.reports.every(x=>x.sender&&Number.isInteger(x.sowTick)&&typeof x.rooted==="boolean"&&!Object.hasOwn(x,"readiness")&&!Object.hasOwn(x,"draw")));
 ok(w+" each report matches its own seed exactly",y.reports.every(r=>{const q=y.sown.find(v=>v.id===r.id);return q&&q.sender===r.sender&&q.kind===r.kind&&q.mass===r.mass&&q.due===r.tick&&q.rooted===r.rooted&&q.sowTick===r.sowTick;}));
 for(const who of ["A","B"]){
   const a=y.agents[who],r=y.reports.filter(v=>v.sender===who),cargo=r.filter(v=>v.kind==="cargo");
   eq(w+who+" roots plus rots is delivered report count",a.roots+a.rots,cargo.length);
   ok(w+who+" rooted mass conserved",near(a.rootedMass,sum(cargo.filter(v=>v.rooted).map(v=>v.mass))));
   ok(w+who+" rotted mass conserved",near(a.rottedMass,sum(cargo.filter(v=>!v.rooted).map(v=>v.mass))));
   ok(w+who+" total cargo mass accounted",near(a.sownMass,a.rootedMass+a.rottedMass));
   for(const t of [0,25,75,M.END-1]){
    const last=r.filter(v=>v.tick<=t).slice(-M.WINDOW);
    const expect=last.length===M.WINDOW?sum(last.map(v=>Number(v.rooted)))/M.WINDOW:null;
    eq(w+who+" estimate uses only its own arrived reports at tick "+t,s[t]["estimate"+who],expect);
   }
 }
}
ok("no senders: no reports, no artificial zero estimate",d.worlds.none.reports.length===0&&d.worlds.none.agents.A.estimate===null);
ok("no senders: fallow exactly follows recurrence",d.worlds.none.history.every(x=>near(x.rate,(M.DEFAULTS.fallow-M.BREAK_EVEN-x.before)*M.RECOVERY)));
const ab=d.worlds.ab, a=d.worlds.a, b=d.worlds.b;
for(const [who,single] of [["A",a],["B",b]]){
 const joint=ab.sown.filter(x=>x.sender===who);
 eq(who+" paired world preserves sow times and random draws",joint.map(x=>[x.sowTick,x.draw]),single.sown.map(x=>[x.sowTick,x.draw]));
 ok(who+" common random draw decides rooting",joint.every(x=>x.rooted===(x.draw<x.readiness)));
}
ok("simultaneous seeds see same pre-draw snapshot",ab.sown.every(x=>near(x.readiness,ab.history[x.sowTick].preSowState+M.BREAK_EVEN)));
const reversed=M.run({},"ab",true,["B","A"]);
ok("reversing sender iteration preserves state",reversed.history.every((x,i)=>near(x.state,ab.history[i].state)));
eq("reversing sender iteration preserves tagged reports",reversed.reports,ab.reports);
ok("joint effect on A is a marginal, not a peak difference",near(d.delta.aMass,ab.agents.A.rootedMass-a.agents.A.rootedMass));
ok("interaction subtracts both solo worlds and adds the same fallow baseline",near(d.delta.interaction,ab.endState-a.endState-b.endState+d.worlds.none.endState));
const hard=M.run({initial:0,massA:8,massB:8,intervalA:2,intervalB:2},"ab");
ok("clipping is active under a heavy floor case",hard.history.some(x=>Math.abs(x.clipping)>1e-5));
ok("clipping residual prevents fake conservation",hard.history.every(x=>near(x.rate,x.fallow+x.settlementA+x.settlementB+x.carryA+x.carryB+x.clipping)));
for(const i of M.CADENCES){
 let reference=null;
 for(let phase=0;phase<i;phase++){
  const r=M.run({intervalB:i,phaseB:phase,latencyB:24},"ab");
  const sig=[r.agents.B.sown,r.agents.B.sownMass,r.pending];
  if(phase===0)reference=sig;
  eq("phase alone holds B exposure fixed: period "+i+" phase "+phase,sig,reference);
  ok("phase is an offset rather than a load change",r.sown.filter(x=>x.sender==="B").every(x=>x.sowTick%i===phase));
 }
 eq("each candidate cadence divides the same sow horizon",reference[0],M.SOW_TICKS/i);
}
const probe=M.run({probe:true},"ab");
eq("one and only one optional priced probe",probe.reports.filter(r=>r.kind==="probe").length,1);
const pr=probe.reports.find(r=>r.kind==="probe");
eq("probe tagged and arrives at its declared latency",[pr.sender,pr.sowTick,pr.tick,pr.mass],["A",M.PROBE_AT,M.PROBE_AT+M.PROBE_LATENCY,M.PROBE_MASS]);
ok("probe carrying draw is not free",near(probe.agents.A.probeCost,M.DRAW*M.PROBE_MASS));
eq("probe not counted as cargo",probe.agents.A.sown,ab.agents.A.sown);
ok("quiet tail stops routine new gifts but old work continues",
  ab.history.slice(M.SOW_TICKS).every(x=>x.offeredA===0&&x.offeredB===0)&&ab.history.slice(M.SOW_TICKS).some(x=>x.reports.length>0));
ok("quiet may have nonzero net rate",ab.history.slice(M.SOW_TICKS).some(x=>Math.abs(x.rate)>1e-8));
const s=M.sweep({});
eq("every field is counted in signed cargo effect",[s.aMass.n,s.aMass.missing,s.aMass.plus+s.aMass.minus+s.aMass.zero],[48,0,48]);
eq("default spread, not a single field",[s.aMass.plus,s.aMass.minus,s.aMass.zero],[19,20,9]);
ok("default paired mean cargo effect",near(s.aMass.mean,-23/6));
ok("default paired reading effect is distinct",near(s.aEstimate.mean,-7/36));
ok("default signed state interaction distinct again",near(s.interaction.mean,-0.2008795143399742));
const phase=M.phases({});
eq("phase scan checks every possible offset",phase.map(x=>x.phase),[0,1,2,3,4,5]);
ok("phase changes measured marginal despite same count",phase.some(x=>!near(x.aMass.mean,phase[0].aMass.mean)));
const cad=M.cadences({});
eq("all candidate cadences, fixed horizon",cad.map(x=>x.interval),M.CADENCES);
eq("default throughput optimum does not shift",[M.best(cad,"aAlone"),M.best(cad,"aTogether")],[[2],[2]]);
const thin=M.cadences({initial:.35});
eq("thin preset optimum shifts under the specified objective",[M.best(thin,"aAlone"),M.best(thin,"aTogether")],[[4],[2]]);
const thinDefault=M.sweep({initial:.35});
ok("thin preset can have positive endpoint interaction while B harms A",
  near(thinDefault.interaction.mean,0.040647999587656004)&&near(thinDefault.aMass.mean,-119/12));
ok("thin throughput optimum together is a near tie, not a robust policy",
  near(thin[0].aTogether.mean,17)&&near(thin[1].aTogether.mean,16.875));
const rich=M.sweep({initial:.70});
ok("rich preset reverses the signs of the two contrasts",
  near(rich.aMass.mean,.125)&&near(rich.interaction.mean,-0.18608441637639925));
ok("rich preset has both subsidy and interference",rich.aMass.plus>0&&rich.aMass.minus>0);
eq("missing estimates are reported, not included as zeros",M.stats([null,1,-1]).missing,1);
eq("all missing gives no mean",M.stats([null]).mean,null);
eq("all best ties preserved",M.best([{interval:2,x:{mean:5}},{interval:3,x:{mean:5}},{interval:4,x:{mean:3}}],"x"),[2,3]);
const sandbox={};
vm.runInNewContext(fs.readFileSync(require("node:path").join(__dirname,"model.js"),"utf8"),sandbox);
eq("same browser global and Node engine on one seed",JSON.stringify(sandbox.CommonsModel.contrast({})),JSON.stringify(d));
eq("same browser global and Node engine on ensemble",JSON.stringify(sandbox.CommonsModel.sweep({})),JSON.stringify(s));
// Parse and exercise the page's wiring with a minimal DOM surrogate. This is
// NOT a browser layout test. It catches script, control and render regressions.
const html=fs.readFileSync(require("node:path").join(__dirname,"index.html"),"utf8");
const script=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
const elements=new Map();
function element(id) {return {id, value:"", checked:false, innerHTML:"", textContent:"",
  className:"", clientWidth:320, attributes:{}, listeners:{},
  append(){},setAttribute(k,v){this.attributes[k]=v},getAttribute(k){return this.attributes[k]||""},
  addEventListener(k,fn){this.listeners[k]=fn}}}
for(const hit of html.matchAll(/\bid="([^"]+)"/g))elements.set(hit[1],element(hit[1]));
const button=element("thin");button.dataset={preset:"thin"};
const page={
 CommonsModel:M,
 document:{getElementById:id=>elements.get(id),createElement:()=>element(""),
    querySelectorAll:()=>[button]},window:{addEventListener(){}},
 requestAnimationFrame:fn=>{fn();return 1},cancelAnimationFrame(){}
};
vm.runInNewContext(script,page);
eq("page uses the live default sweep",elements.get("massMetric").textContent,"-3.83");
ok("page emits all default phase rows",elements.get("phaseTable").innerHTML.match(/<tr/g).length===7);
button.listeners.click();
ok("thin preset updates the declared objective",elements.get("cadenceTable").innerHTML.includes("alone <strong>4</strong> · together <strong>2</strong>"));
elements.get("probe").checked=true;elements.get("probe").listeners.input();
elements.get("tick").value=String(M.PROBE_AT+M.PROBE_LATENCY);
elements.get("tick").listeners.input();
ok("priced probe appears in the tagged report table",elements.get("reports").innerHTML.includes("probe"));
console.log("bench/commons/test.js: all "+n+" assertions passed.");
