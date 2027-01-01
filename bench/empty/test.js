'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const M = require('./model.js');
const page = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const prose = page.slice(0, page.indexOf('<script')).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
const says = (t) => assert.ok(prose.includes(t), 'the page should say: ' + t);
const cache = {}, E = (o, n, f) => cache[JSON.stringify([o, n, f])] || (cache[JSON.stringify([o, n, f])] = M.ensemble(o, n, f));
const W = {}; M.WAYS.forEach((w) => { W[w.id] = { send: w.send, after: w.after }; });
const avg = (e, k) => (e[k] / e.runs).toFixed(1), at = (id, k) => avg(E(W[id]), k), sum = (a) => a.reduce((x, y) => x + y, 0);
const year = (f) => M.HOMES.map((home, h) => Array.from({ length: M.WEEKS }, (_, w) => f(h, w, home)));
let n = 0;
function test(name, fn) { fn(); n++; console.log('ok ' + n + ' - ' + name); }

test('a run repeats exactly, and bad input is brought into range', () => {
  assert.deepEqual(M.run({ seed: 67 }, true), M.run({ seed: 67 }, true));
  assert.equal(M.normalize({ ill: 9 }).ill, 0.2); assert.equal(M.normalize({ astray: 'x' }).astray, M.DEFAULTS.astray); assert.equal(M.normalize({ after: 0 }).after, 1); assert.equal(M.normalize({}).send, true);
});

test('every portion and every hungry week is accounted for', () => {
  for (let seed = 1; seed <= 200; seed++) for (const w of M.WAYS) for (const usual of [true, false]) {
    const r = M.run({ send: w.send, after: w.after, usual, seed }, true), cells = r.homes.flat();
    assert.equal(r.hungry, sum(cells.map((c) => c.short))); assert.equal(r.knocks, cells.filter((c) => c.did === 'knock').length); assert.equal(r.empty, cells.filter((c) => c.why !== 'here').length);
    let need = 0; r.homes.forEach((log, h) => log.forEach((c) => { need += c.why === 'ill' ? 1 + M.HOMES[h] : c.why === 'lost' ? M.HOMES[h] : 0; }));
    assert.equal(need, r.hungry + r.brought + (r.sent - r.unneeded - r.astray));
    if (!w.send) assert.equal(r.sent, 0); if (w.after === M.NEVER) assert.equal(r.knocks + r.brought, 0);
  }
});

test('the field acts only on the empty place until somebody has been to the door', () => {
  // The same places are empty in the same weeks, for opposite reasons.
  const shape = (why) => year((h, w) => (w >= 5 && w < 9 && h > 7 ? why : 'here'));
  for (const w of M.WAYS) {
    const o = { send: w.send, after: w.after, seed: 3 }, a = M.run(o, true, shape('ill')), b = M.run(o, true, shape('away'));
    a.homes.forEach((log, h) => { const first = log.findIndex((c) => c.did === 'knock'), end = first < 0 ? M.WEEKS : first + 1; assert.deepEqual(log.slice(0, end).map((c) => c.did), b.homes[h].slice(0, end).map((c) => c.did)); });
    assert.equal(a.sent, b.sent); assert.equal(a.knocks, b.knocks);
  }
});

test('one house by hand: ill for four weeks, with three at home', () => {
  const why = year((h, w) => (h === 11 && w >= 10 && w < 14 ? 'ill' : 'here')), hungry = (o) => M.run(Object.assign({ astray: 0, seed: 1 }, o), false, why);
  assert.deepEqual(M.WAYS.map((w) => hungry(W[w.id]).hungry), [16, 0, 4, 0, 0]);
  assert.equal(hungry({ send: false, after: 3 }).hungry, 8); assert.equal(hungry({ usual: false }).hungry, 6); assert.equal(hungry(W.both).sent, 8); assert.equal(hungry(W.both).brought, 8); assert.equal(hungry({ astray: 1 }).hungry, 8);
});

test('when the one who came has died, only a knock brings somebody in their place', () => {
  const why = year((h, w) => (h === 10 && w >= 20 ? 'lost' : 'here')), r = (id) => M.run(Object.assign({ astray: 0, seed: 1 }, W[id]), true, why);
  assert.equal(r('nobody').hungry, 96); assert.equal(r('send').empty, 32); assert.equal(r('send').sent, 128); assert.equal(r('send').unneeded, 32);
  assert.equal(r('both').empty, 3); assert.equal(r('both').knocks, 1); assert.equal(r('second').hungry, 3);
});

test('somebody who is fine is left alone after one knock, and a new trouble is not hidden by the old answer', () => {
  const alone = year((h, w) => (h === 5 && w >= 10 && w < 20 ? 'away' : 'here')); assert.equal(M.run(W.once, false, alone).knocks, 1); assert.equal(M.run(W.once, false, alone).unwelcome, 1);
  const turns = year((h, w) => (h === 11 && w >= 10 && w < 12 ? 'away' : h === 11 && w >= 12 && w < 16 ? 'ill' : 'here')), r = M.run(W.once, false, turns); assert.equal(r.knocks, 2); assert.equal(r.hungry, 0);
});

test('nobody asks, and knocking the first week', () => {
  assert.equal(at('nobody', 'hungry'), '97.1'); assert.equal(at('nobody', 'long'), '7.4'); says('go without bread for 97.1 weeks between them, and 7.4 times a year');
  const e = E(W.once); assert.equal(e.hungry, 0); assert.equal(((e.needless + e.unwelcome) / e.runs).toFixed(1), '44.3'); assert.equal(avg(e, 'unwelcome'), '4.8'); assert.ok(Math.abs((e.needless + e.unwelcome) / e.knocks - 0.8) < 0.005);
  says('four knocks out of five come to a door where all was well. That’s 44.3 a year, and 4.8 of them'); assert.equal(at('second', 'hungry'), '19.5'); says('19.5 weeks of hunger go by');
  says('no bread goes where it isn’t needed'); assert.equal(e.unneeded, 0);
});

test('sending a portion first lets the knock wait', () => {
  assert.equal(at('both', 'hungry'), '3.7'); assert.equal(avg(E({ send: false, after: 3 }), 'hungry'), '37.0'); says('That leaves 3.7 weeks of hunger, where three weeks’ waiting with nothing sent leaves 37.0');
  assert.deepEqual([at('both', 'knocks'), at('once', 'knocks')], ['12.1', '55.3']); says('it knocks 12.1 times a year and not 55.3');
  assert.deepEqual([at('both', 'sent'), at('both', 'unneeded')], ['138.6', '91.6']); says('Of the 138.6 measures sent, 91.6 go to houses that didn’t need them');
  assert.equal(at('send', 'sent'), '287.6'); says('It takes 287.6 measures'); assert.ok(E(W.send).hungry > E(W.both).hungry);
});

test('waiting makes a knock surer and the house hungrier', () => {
  const r = [1, 2, 3].map((after) => E({ send: false, after })); for (let i = 1; i < 3; i++) { assert.ok(r[i].hungry > r[i - 1].hungry); assert.ok((r[i].needless + r[i].unwelcome) / r[i].knocks < (r[i - 1].needless + r[i - 1].unwelcome) / r[i - 1].knocks); }
});

test('the field has to remember the size of the basket', () => {
  assert.equal(avg(E({ usual: false }), 'hungry'), '19.6'); says('leave one measure at every door, 19.6 weeks of hunger are left'); assert.ok(E({ usual: false }).hungry >= E(W.second).hungry);
});

test('the correction: what is left when the field knows only what it is told', () => {
  const told = (o) => E(Object.assign({ overhears: false }, o)); assert.deepEqual([avg(told(W.once), 'hungry'), avg(told(W.both), 'hungry')], ['8.4', '4.4']);
  says('8.4 weeks of hunger are left, and a portion followed by a knock leaves 4.4'); assert.equal(told(W.send).hungry, E(W.send).hungry); assert.equal(told(W.nobody).hungry, E(W.nobody).hungry);
  // The same house by hand: away for two weeks, then ill for four, without coming back in between.
  const turns = year((h, w) => (h === 11 && w >= 10 && w < 12 ? 'away' : h === 11 && w >= 12 && w < 16 ? 'ill' : 'here')), r = M.run(Object.assign({ overhears: false }, W.once), false, turns); assert.equal(r.knocks, 1); assert.equal(r.hungry, 16);
});

test('the table in bench/README.md is the one the engine gives', () => {
  const readme = fs.readFileSync(path.join(__dirname, '..', 'README.md'), 'utf8');
  for (const w of M.WAYS) { const e = E(W[w.id]), row = '| ' + [w.name, avg(e, 'hungry'), avg(e, 'knocks'), e.knocks ? (100 * (e.needless + e.unwelcome) / e.knocks).toFixed(1) + '%' : '–', avg(e, 'sent'), avg(e, 'unneeded')].join(' | ') + ' |'; assert.ok(readme.includes(row), row); }
});

for (const from of process.env.EMPTY_ROBUST ? [50001, 90001, 130001, 170001] : [50001]) test('the main results hold on fresh years from ' + from, () => {
  const g = (o, k) => E(o, 2000, from)[k] / 2000, close = (a, b) => assert.ok(Math.abs(a - b) < 0.06 * b + 0.3, a + ' ' + b);
  close(g(W.nobody, 'hungry'), 97.1); close(g(W.second, 'hungry'), 19.5); close(g(W.both, 'hungry'), 3.7); close(g(W.both, 'knocks'), 12.1); close(g(W.once, 'knocks'), 55.3); close(g(W.both, 'unneeded'), 91.6); assert.equal(g(W.once, 'hungry'), 0);
});

console.log('1..' + n + '\nall ' + n + ' passed');
