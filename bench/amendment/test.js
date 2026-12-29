'use strict';
const assert = require('node:assert/strict');
const M = require('./model.js');
let passed = 0;
function ok(cond, what) { assert.ok(cond, what); passed++; }
function eq(got, want, what) { assert.deepEqual(got, want, what); passed++; }
const near = (a, b, eps = 1e-10) => Math.abs(a - b) <= eps;
const p = M.normalize(), B = M.threshold(p);
ok(near(B, .524), 'threshold accounts for the post-carry probability');
eq(M.forecast(B, p), 0, 'already at threshold');
eq(M.forecast(.3, {...p, fallow: .45}), Infinity, 'no invented date below reachable target');
eq(M.forecast(.3, {...p, fallowRate: 0}), Infinity, 'no recovery, no date');
for (const q of [0, .2, .35, .523, .524, .7]) {
  const n = M.forecast(q, p);
  const at = (k) => p.fallow + (q - p.fallow) * (1 - p.fallowRate)**k;
  ok(at(n) >= B - 1e-12, 'forecast reaches the threshold');
  if(n) ok(at(n-1) < B, 'forecast is first possible tick');
}
const lease = M.issue(6, .2, p);
eq(lease.owner, 'ground', 'lease owner');
eq(lease.reviewAt, 18, 'invitation waits for landing');
ok(lease.until >= 18, 'even an optimistic date waits for settling');
const finite = { leaseId: 6, tick: 18, until: 18 };
eq(M.consider(lease, finite, 18, false).until, lease.until, 'heard does not mean approved');
eq(M.consider(lease, finite, 18, true).until, 18, 'author can amend');
eq(M.consider(lease, {...finite, leaseId: 5}, 18, true), lease, 'wrong lease cannot amend');
eq(M.consider(lease, finite, 17, true), lease, 'uninvited review cannot amend');
eq(M.consider(lease, {...finite, until: 17}, 18, true), lease, 'no retroactive permission');
const revised = M.consider(lease, finite, 18, true);
eq(M.consider(revised, {...finite, until: 24}, 18, true), revised, 'one review only');
eq(M.run('amend', {}, true), M.run('amend', {}, true), 'deterministic complete trace');
const first = M.keyed(41, 60, 0); M.run('fixed', {bias:.5}); eq(M.keyed(41,60,0),first,'keyed draw unaffected');
ok(M.keyed(41,60,0)!==M.keyed(41,60,3),'witness and rooting draws separate');
let uniform = 0;
for (let i=1;i<=20000;i++) uniform += M.keyed(i,60,3);
ok(near(uniform/20000,.5,.01),'witness keys approximately uniform');

// Protocol checks on traces, including a no which has no finite date.
for (const config of [{bias:-.18},{bias:0},{bias:.18},{bias:.5},{bias:-.18,fallow:.45},
                      {bias:-.18,error:.2},{bias:.18,latency:19,every:4},{bias:-.18,reviewPrice:.08}]) {
  for (const world of M.WORLDS) {
    for (let seed=1;seed<=80;seed++) {
      const r = M.run(world,{...config,seed},true);
      eq(r.taken,r.rooted+r.rotted+r.pending,'cargo count closes');
      eq(r.reviews,r.earlier+r.later+r.unchanged,'review count closes');
      ok(r.paid>=0 && r.paid<=r.nominalPaid+1e-9,'realized debit cannot exceed assessed debit');
      ok(r.series.every(x=>x.q>=0&&x.q<=r.p.max+1e-12),'bounded state');
      let outstanding = null, reviewed = false, unsettled = 0;
      for (const e of r.events) {
        if(e.kind==='settle') {
          unsettled--; ok(unsettled>=0,'settlement has an earlier offering');
        } else if(e.kind==='no'){
          ok(!outstanding,'no issued only after previous lease ended');
          ok(e.until>=e.tick+r.p.latency,'initial date waits for outstanding landing');
          outstanding = e; reviewed = false;
        } else if(e.kind==='witness'){
          ok(outstanding && !reviewed && e.tick===outstanding.reviewAt && e.leaseId===outstanding.leaseId,
            'only invited one-shot review');
          ok(e.lower>=0 && e.lower<=e.sample && e.lower<=e.actualAtReview+1e-12,'witness lower bound independent of the controller');
          reviewed = true;
          // All seeds due on this review tick settled before observation.
          eq(unsettled,0,'all outstanding cargo settled before invited observation');
        } else if(e.kind==='author-reply'||e.kind==='record-only'){
          ok(outstanding && reviewed && e.from==='ground' && e.leaseId===outstanding.leaseId,
            'only author reply changes a live date');
          if(world==='record') eq(e.until,outstanding.until,'record-only keeps date');
          outstanding = {...outstanding,until:e.until};
        } else if(e.kind==='expiry'){
          ok(outstanding && e.tick>=outstanding.until && e.leaseId===outstanding.leaseId,'expiry follows current date');
          outstanding = null;
        } else if(e.kind==='gift'){
          ok(!outstanding,'no offering while a live refusal remains');
          unsettled++;
        }
      }
      eq(unsettled,r.pending,'trace agrees with outstanding work');
      if(world==='fixed') eq(r.reviews,0,'fixed does not contact during refusal');
      // With the stated bound, no disturbance or spending after the review,
      // monotone fallow at/above target, and a settled queue, a return is at
      // or above threshold. This is conditional, not a general guarantee.
      if(world==='amend' && r.p.fallow>=r.B) eq(r.belowReturns,0,'every post-no return meets threshold');
    }
  }
}

// Headline experiments: consecutive seeds 1..1000, no cherry-picked trajectory.
// Preserve denominators/precision in text and in the transfer notes.
const E = (world, options={}) => M.ensemble(world, options);
let fixed = E('fixed'), record = E('record'), self = E('self'), amend = E('amend');
eq([fixed.dead,record.dead,self.dead,amend.dead],[0,0,0,0],'default survival');
eq([fixed.standing,record.standing,self.standing,amend.standing],[842,829,927,884],'default standing');
eq([fixed.rooted,record.rooted,self.rooted,amend.rooted].map(x=>x.toFixed(2)),
  ['18.91','17.36','31.21','45.27'],'default rooted');
eq([fixed.heldReady,amend.heldReady].map(x=>x.toFixed(2)),['42.02','12.19'],'ready but restrained');
eq([amend.earlier,amend.later].map(x=>x.toFixed(2)),['4.05','2.06'],'both directions');
eq([E('fixed',{bias:.18}).belowReturns,E('self',{bias:.18}).belowReturns,E('amend',{bias:.18}).belowReturns]
  .map(x=>x.toFixed(2)),['3.27','2.02','0.00'],'optimistic returns below threshold');
eq(E('amend',{bias:.18}).missedNo.toFixed(2),'5.59','unspoken need not remedied');
eq(E('amend',{reviewPrice:.08}).standing,549,'expensive conversation reduces standing');
const silent = M.WORLDS.map(w=>E(w,{bias:.55}));
ok(silent.every(x=>x.noes===0 && x.reviews===0),'no spoken no means no invitation');
ok(silent.every(x=>x.dead===silent[0].dead && x.rooted===silent[0].rooted),'review cannot correct an unissued no');
for(const s of silent.slice(1))eq(s,silent[0],'all ensemble metrics identical with no invitation');
eq(silent[0].dead,784,'extreme optimism leaves 784 fields dead');
eq(E('amend',{fallow:.45}).once,1000,'no finite estimate may leave one gift forever');
// Browser-global engine and minimal DOM wiring at desktop and mobile widths.
// This is not a browser layout/render test.
{
  const fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
  const html = fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
  const elements = new Map(), buttons = [], listeners = {};
  class Stub {
    constructor(tag) { this.tag=tag; this.children=[]; this.attrs={}; this.listeners={}; this.dataset={};
      this.style={setProperty:()=>{}}; this.value=''; this.textContent=''; }
    append(...xs) { this.children.push(...xs); }
    replaceChildren(...xs) { this.children=xs; }
    setAttribute(k,v) { this.attrs[k]=String(v); }
    getBoundingClientRect() { return {width:this.width||720}; }
    addEventListener(k,cb){ this.listeners[k]=cb; }
  }
  for(const m of html.matchAll(/<[^>]+ id="([^"]+)"[^>]*>/g)) {
    const e=new Stub(m[0]); const val=m[0].match(/ value="([^"]+)"/);
    if(val)e.value=val[1];elements.set(m[1],e);
  }
  for(const m of html.matchAll(/<button data-preset="([^"]+)"/g)) {
    const b=new Stub('button');b.dataset.preset=m[1];buttons.push(b);
  }
  const doc={
    getElementById:id=>elements.get(id),
    createElement:tag=>new Stub(tag),
    createElementNS:(_,tag)=>new Stub(tag),
    createTextNode:t=>t,
    querySelectorAll:s=>s==='[data-preset]'?buttons:[],
    querySelector:s=>buttons.find(b=>s.includes(b.dataset.preset))
  };
  const sandbox={document:doc,window:{addEventListener:(k,cb)=>listeners[k]=cb},clearTimeout:()=>{},setTimeout:fn=>fn()};
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(__dirname,'model.js'),'utf8'),sandbox);
  eq(sandbox.AmendmentModel.FIELDS,M.FIELDS,'browser and Node same ensemble');
  for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))vm.runInContext(m[1],sandbox);
  eq(elements.get('cards').children.length,4,'all four result cards render');
  eq(elements.get('appointments').children.length,4,'all four appointment traces render');
  eq(elements.get('chart').children.filter(x=>x.tag==='polyline').length,4,'all four plotted series');
  elements.get('chart').width=350;listeners.resize();
  ok(elements.get('chart').attrs.viewBox.startsWith('0 0 350 '),'mobile plot recomputes viewBox');
  const noDate=buttons.find(b=>b.dataset.preset==='noDate');noDate.listeners.click();
  eq(Number(elements.get('fallow').value),.45,'preset updates fallow');
  eq(elements.get('cards').children.length,4,'preset refreshes results');
  elements.get('bias').value='.18';elements.get('bias').listeners.input();
  eq(elements.get('biasV').textContent,'0.18','range updates output and redraws');
}
console.log('bench/amendment/test.js: '+passed+' assertions passed.');
