'use strict';
const assert = require('node:assert/strict');
const M = require('./model.js');
let checks = 0;
function eq(a, b, why) { assert.deepEqual(a, b, why); checks++; }
function ok(a, why) { assert.ok(a, why); checks++; }
eq(M.HOME.length, 382, 'Samuel word count');
const v = M.verse45();
eq(v.q.home, 2, 'verse hand trace: departure at word 3');
eq(v.actual, 6, 'the original anchor is at word 7');
eq(v.line.map(x => x.word), v.base.slice(4).concat(v.base.slice(0,4)).map(x => x.word));
eq(v.out.slot.other, 1);
eq(v.out.word.returned, 1);
eq(v.out.near.company, 1);
eq(v.out.tag.occurrence, 1);
eq(v.out.company.address, 0);

const text = line => line.map(w => w.word);
const checkField = f => {
  const w = f.worlds, q = f.q;
  eq(text(w.move.line), text(w.replace.line), 'one text, two histories');
  eq(text(w.copy.line), text(w.fork.line), 'one text, two histories');
  eq(w.replace.actual, -1);
  ok(w.copy.actual !== w.fork.actual);
  for (const world of M.WORLDS) {
    const line = w[world].line;
    eq(new Set(line.map(x => x.id)).size, line.length, 'unique tokens in generated world');
    for (const way of M.WAYS) {
      const t = w[world].out[way];
      eq(t.delivered + t.returned, 1);
      eq(t.occurrence + t.other, t.delivered);
      ok(t.company <= t.occurrence && t.expression <= t.delivered && t.address <= t.delivered);
    }
  }
  for (const way of ['slot','word','near','nearest']) {
    eq(w.move.out[way].at, w.replace.out[way].at);
    eq(w.copy.out[way].at, w.fork.out[way].at);
    ok(w.copy.out[way].occurrence + w.fork.out[way].occurrence <= 1);
  }
  eq(w.move.out.tag.occurrence, 1);
  eq(w.replace.out.tag.returned, 1);
  eq(w.copy.out.company.company, 1);
  eq(w.fork.out.company.company, 1);
  eq(w.split.out.tag.occurrence, 1);
  eq(w.split.out.tag.company, 0);
  eq(w.split.out.company.returned, 1);
  eq(w.alter.out.tag.occurrence, 1);
  eq(w.alter.out.company.company, 1);
  eq(w.alter.out.company.expression, 0);
  eq(w.still.line[q.home].id, q.id, 'no edit to the frozen source');
};
for (const width of [2,3,4,5,6]) {
  for (const seed of [0,41,42,2041,0xffffffff]) checkField(M.field({width,seed},true));
}
const f = M.field({seed:41},true), q = f.q;
const dupAnchor = [...f.worlds.move.line, f.worlds.move.line[f.worlds.move.actual]];
eq(M.evaluate(dupAnchor,q).out.tag.returned, 1, 'duplicate anchor must not masquerade as unique');
eq(M.evaluate(dupAnchor,q).out.company.returned, 1);
const dupCompanion = [...f.worlds.move.line, f.worlds.move.line.find(x => x.id === q.ids[0])];
eq(M.evaluate(dupCompanion,q).out.tag.occurrence, 1);
eq(M.evaluate(dupCompanion,q).out.company.returned, 1, 'duplicate companion spoils company certificate');
eq(M.resolve('nearest',['x','z','x'],{home:1,offset:0},[0,2]), -1, 'nearest tie returns');

// Council controls: copied tags collide; broadcasting reaches more than one
// occurrence. Neither changes the canonical single-destination worlds.
const copiedTagReturns = {copy: {tag:0, company:0}, fork: {tag:0, company:0}};
const broadcast = {copy: {original:0, copy:0}, fork: {original:0, copy:0}};
for (let seed=M.DEFAULTS.seed; seed<M.DEFAULTS.seed+M.DEFAULTS.fields; seed++) {
  const f=M.field({seed},true), q=f.q;
  for (const world of ['copy','fork']) {
    const w=f.worlds[world], line=w.line;
    const copiedTags=line.map(x=>x.id>=M.HOME.length
      ? {...x,id:q.ids[x.id-M.HOME.length]} : x);
    const result=M.evaluate(copiedTags,q).out;
    for (const way of ['tag','company']) copiedTagReturns[world][way]+=result[way].returned;
    const recipients=w.hits.map(start=>line[start+q.offset].id);
    broadcast[world].original+=+recipients.includes(q.id);
    broadcast[world].copy+=+recipients.includes(M.HOME.length+q.offset);
  }
}
eq(copiedTagReturns, {copy:{tag:1000,company:1000},fork:{tag:1000,company:1000}});
eq(broadcast, {copy:{original:1000,copy:1000},fork:{original:1000,copy:1000}});
eq(M.normalize({seed:-1,width:99,fields:0}),{seed:0,width:6,fields:1});
eq(M.normalize({seed:'not a number'}),M.DEFAULTS);
const a = M.ensemble(), t = a.totals;
eq(a.fields,1000);
eq(t.move.near.occurrence,1000);
eq(t.replace.near.other,1000);
eq(t.replace.nearest.other,1000);
eq(t.replace.tag.returned,1000);
eq(t.replace.company.returned,1000);
for(const [way,metric,expected] of [
  ['near','expression',[1000,1000,0,0]],
  ['near','occurrence',[1000,0,0,0]],
  ['nearest','occurrence',[1000,0,988,8]],
  ['tag','occurrence',[1000,0,1000,1000]]
]) eq(['move','replace','copy','fork'].map(w=>t[w][way][metric]),expected);
eq(t.copy.nearest.occurrence,988);
eq(t.fork.nearest.occurrence,8);
eq(t.copy.nearest.returned,4);
eq(t.fork.nearest.returned,4);
eq(t.split.tag.occurrence,1000);
eq(t.split.tag.company,0);
eq(t.alter.company.company,1000);
eq(t.alter.company.expression,0);
for(const w of M.WORLDS) for(const k of M.WAYS) {
  eq(t[w][k].delivered+t[w][k].returned,a.fields);
  eq(t[w][k].occurrence+t[w][k].other,t[w][k].delivered);
}
// Fresh field blocks: displacement heuristic asymmetry persists, but its
// exact rate is a property of this corpus, selector and edit distribution.
{
  for (const seed of [41,1041,2041,3041,4041,5041,10001,50001]) {
    const s=M.ensemble({seed}).totals;
    eq(s.move.near.occurrence,1000);
    eq(s.replace.near.other,1000);
    ok(s.copy.nearest.occurrence>=982 && s.copy.nearest.occurrence<=992);
    ok(s.fork.nearest.occurrence>=7 && s.fork.nearest.occurrence<=16);
    eq(s.copy.nearest.occurrence+s.fork.nearest.occurrence+s.copy.nearest.returned,1000);
  }
  const s=M.ensemble({fields:10000}).totals;
  eq(s.move.near.occurrence,10000);
  eq(s.replace.near.other,10000);
  eq(s.copy.nearest.occurrence,9882);
  eq(s.fork.nearest.occurrence,85);
  eq(s.copy.nearest.returned,33);
  eq(s.fork.nearest.returned,33);
  const short=M.ensemble({width:2,fields:10000}).totals;
  eq(short.still.near.returned,261);
  eq(short.move.near.occurrence,9739);
  eq(short.replace.near.other,9739);
}
console.log('company bench: '+checks+' checks passed');
