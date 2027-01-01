'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const M = require('./model.js');
const page = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const prose = page.slice(0, page.indexOf('<script')).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
const says = (t) => assert.ok(prose.includes(t), 'the page should say: ' + t);
const cache = {}, E = (o, n, f) => cache[JSON.stringify([o, n, f])] || (cache[JSON.stringify([o, n, f])] = M.ensemble(o, n, f));
const W = (way, more) => E(Object.assign({ way }, more)), c = (x) => x.toLocaleString('en-US');
const house = (o) => Object.assign({ kind: 'well', names: Array(M.WEEKS).fill(5), from: M.WEEKS, until: 5, road: false, opens: false }, o);
const all = M.WAYS.map((w) => w.id), robust = !!process.env.WELL_ROBUST;
let n = 0;
function test(name, fn) { fn(); n++; console.log('ok ' + n + ' - ' + name); }

test('a run repeats exactly, and bad input is brought into range or refused', () => {
  assert.deepEqual(M.run({ seed: 9 }, true), M.run({ seed: 9 }, true));
  assert.equal(M.normalize({ late: 4 }).late, 1); assert.equal(M.normalize({ opens: 'x' }).opens, M.DEFAULTS.opens); assert.equal(M.normalize({ turned: 0.8, unsaid: 0.9 }).unsaid.toFixed(1), '0.2'); assert.equal(M.normalize({ every: 0 }).every, 1);
  assert.throws(() => M.run({ way: 'guess' })); assert.throws(() => M.ensemble({}, 0)); assert.throws(() => M.ensemble({}, 2, M.MAX_SEED));
});

test('every week, visit and portion is accounted for', () => {
  for (let seed = 1; seed <= (robust ? 5000 : 800); seed++) for (const way of all) {
    const s = M.story({ seed }), r = M.run({ way, seed }, true, s), L = r.log, need = Math.max(0, s.until - Math.max(1, s.from));
    assert.ok(s.until < 20 && L.length === s.until - 1); assert.equal(L.filter((d) => d.need).length, need);
    assert.equal(need, r.hungry + r.brought + r.left - r.extra); assert.equal(r.hungry, L.filter((d) => d.need && !d.fed).length); assert.equal(r.long, +(r.hungry >= 4));
    assert.equal(r.knocks, L.filter((d) => d.did === 'knock').length); assert.equal(r.knocks - r.fine - r.same, L.filter((d) => d.did === 'knock' && d.told === 'trouble').length);
    if (s.kind === 'well') assert.equal(r.hungry + r.brought + r.same + r.found, 0);
  }
});

test('the field acts only on what it has been told', () => {
  // The same answers and the same weeks empty. One household is well, one isn't, one falls ill and can't send word.
  for (const way of all) {
    const o = { way, seed: 1 }, did = (s) => M.run(o, true, s).log.map((d) => d.did);
    const well = house({ until: 11, names: [6, 5].concat(Array(38).fill(5)) }), unsaid = house({ kind: 'unsaid', from: 0, until: 11, names: well.names }); assert.deepEqual(did(well), did(unsaid));
    const turned = house({ kind: 'turned', from: 3, until: 11, names: well.names }), a = did(well), b = did(turned), k = b.indexOf('knock'); assert.deepEqual(b.slice(0, k < 0 ? 10 : k + 1), a.slice(0, k < 0 ? 10 : k + 1));
  }
  assert.equal(M.decide.length, 3); assert.ok(!/need|kind|from|until|opens|road/.test(M.decide.toString()));
});

test('three households by hand', () => {
  const h = (s) => all.map((way) => M.run({ way, seed: 1 }, false, s)), hungry = (s) => h(s).map((r) => r.hungry);
  assert.deepEqual(h(house({ until: 7 })).map((r) => r.knocks), [0, 0, 1, 1, 1, 0]); assert.deepEqual(h(house({ until: 5 })).map((r) => r.knocks), [0, 0, 1, 0, 0, 0]);
  assert.deepEqual(hungry(house({ kind: 'turned', from: 2, until: 10 })), [8, 8, 2, 3, 3, 0]); assert.equal(M.run({ way: 'word' }, false, house({ kind: 'turned', from: 2, until: 10, road: true })).hungry, 1);
  assert.deepEqual(hungry(house({ kind: 'unsaid', from: 0, until: 9 })), [8, 8, 8, 8, 8, 0]); assert.equal(M.run({ way: 'known' }, false, house({ kind: 'unsaid', from: 0, until: 9, opens: true })).hungry, 4); assert.equal(M.run({ way: 'date' }, false, house({ kind: 'unsaid', from: 0, until: 9, opens: true })).hungry, 8);
});

test('built in: asking again never helps those who did not say, and bread every week leaves nobody hungry', () => {
  const k = W('take').kinds; assert.deepEqual([k.well, k.turned, k.unsaid], [709, 141, 150]); says('For 709 of them it’s true'); says('For 141 it’s true today'); says('And 150 weren’t well when they said it');
  for (const way of ['take', 'word', 'again', 'date']) assert.equal(W(way).by.unsaid.hungry, 845); for (const every of [1, 2, 3, 8]) assert.equal(W('again', { every }).by.unsaid.hungry, 845); says('It’s 845 for the first four');
  assert.equal(W('bread').hungry, 0); assert.deepEqual([c(W('bread').left), c(W('bread').extra)], ['4,825', '3,078']); says('It takes 4,825 measures, and 3,078 of them');
  assert.equal(W('bread').extra, W('bread').by.well.extra + W('bread').by.turned.extra);
});

test('taking their word, and asking them to send word', () => {
  assert.equal(c(W('take').hungry), '1,747'); says('there are 1,747 weeks without bread'); assert.equal(c(W('word').hungry), '1,290'); says('it leaves 1,290'); assert.equal(M.DEFAULTS.road, 0.6); says('four in ten have no way to send word');
});

test('asking when to come again, against coming by the calendar', () => {
  const a = W('again'), d = W('date'); assert.deepEqual([c(a.hungry), a.knocks, a.fine, a.long], ['1,134', 750, 467, 111]); says('That leaves 1,134 and takes 750 visits, 467 of them');
  assert.deepEqual([c(d.hungry), d.knocks, d.long], ['1,073', 474, 130]); says('That leaves 1,073, with 474 visits'); says('leaves 111 households that go four weeks or more without bread, and asking when leaves 130');
});

// Without the households whose trouble begins in the very week they named.
const without = (way, from, count) => { const t = { left: 0, hungry: 0, knocks: 0 }; for (let seed = from; seed < from + count; seed++) { const s = M.story({ seed }); if (s.kind === 'turned') assert.ok(s.from <= s.names[0]); if (s.kind === 'turned' && s.from === s.names[0]) { t.left++; if (way === 'date') assert.equal(M.run({ way, seed }, false, s).hungry, 0); continue; } const r = M.run({ way, seed }, false, s); t.hungry += r.hungry; t.knocks += r.knocks; } return t; };
test('the lead in hunger comes from trouble that begins in the week they named, and the saving in visits does not', () => {
  const d = without('date', 1, 1000), a = without('again', 1, 1000); assert.deepEqual([d.left, c(d.hungry), d.knocks, c(a.hungry), a.knocks], [51, '1,073', 423, '1,030', 689]);
  says('For 51 of the 141, trouble begins in the very week they named'); says('asking when leaves 1,073 and the calendar leaves 1,030'); says('423 visits and not 689'); says('begins no later than the week they named');
});

test('asking who should come', () => {
  const e = W('known'); assert.deepEqual([e.hungry, e.by.unsaid.hungry], [765, 537]); says('765 weeks of hunger are left, and 537 of those are theirs'); assert.equal(M.DEFAULTS.opens, 0.7); says('seven in ten would tell');
  assert.equal(W('known', { opens: 0 }).hungry, W('date').hungry); assert.ok(W('known', { opens: 1 }).by.unsaid.hungry > 400);
});

test('the table in bench/README.md is the one the engine gives', () => {
  const readme = fs.readFileSync(path.join(__dirname, '..', 'README.md'), 'utf8');
  for (const w of M.WAYS) { const e = W(w.id), row = '| ' + [w.name].concat([e.hungry, e.by.unsaid.hungry, e.long, e.knocks, e.fine, e.left, e.extra].map(c)).join(' | ') + ' |'; assert.ok(readme.includes(row), row); }
});

test('the empty place bench, when its field knows only what it is told', () => {
  const X = require('../empty/model.js'), run = (o) => (X.ensemble(Object.assign({ overhears: false }, o)).hungry / X.RUNS).toFixed(1);
  const other = fs.readFileSync(path.join(__dirname, '..', 'empty', 'index.html'), 'utf8'); assert.deepEqual([run({ send: false, after: 1 }), run({})], ['8.4', '4.4']); assert.ok(other.includes('8.4 weeks of hunger are left, and a portion followed by a knock leaves 4.4'));
});

for (const from of robust ? [50001, 90001, 130001, 170001] : [50001]) test('the main results hold on 5,000 fresh households from ' + from, () => {
  const g = (way, more) => E(Object.assign({ way }, more), 5000, from), d = g('date'), a = g('again');
  assert.ok(d.hungry < a.hungry && d.knocks < 0.7 * a.knocks && d.long > a.long); assert.ok(g('again', { every: 3 }).hungry < d.hungry);
  assert.ok(g('take').hungry > g('word').hungry && g('word').hungry > a.hungry && g('known').hungry < d.hungry); assert.equal(g('date').by.unsaid.hungry, g('take').by.unsaid.hungry);
  const x = without('date', from, 5000), y = without('again', from, 5000); assert.ok(x.hungry > y.hungry && x.knocks < 0.7 * y.knocks);
});
if (robust) test('with everybody counted, asking when leaves less hunger and takes fewer visits, whether people are on time or late', () => {
  for (const late of [0, 0.3, 0.6, 1]) { const o = { late }, d = E(Object.assign({ way: 'date' }, o), 20000, 300001), a = E(Object.assign({ way: 'again' }, o), 20000, 300001); assert.ok(d.hungry < a.hungry && d.knocks < a.knocks, 'late ' + late); }
});

console.log('1..' + n + '\nall ' + n + ' passed');
