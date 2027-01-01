'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const M = require('./model.js'), S = require('../storehouse/model.js');
const page = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const body = page.slice(0, page.indexOf('<script'));
const prose = body.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
const says = (t) => assert.ok(prose.includes(t), 'the page should say: ' + t);
const sum = (a) => a.reduce((x, y) => x + y, 0), near = (a, b, d) => assert.ok(Math.abs(a - b) < (d || 1e-6), a + ' != ' + b);
const cache = {}, memo = (k, f) => cache[k] || (cache[k] = f());
const C = (o) => memo('c' + JSON.stringify(o || {}), () => M.compare(o || {}));
const E = (o) => memo('e' + JSON.stringify(o), () => M.ensemble(o));
const avg = (e, k) => (e[k] / e.runs).toFixed(1), pc = (e, k) => Math.round(100 * e['met' + k] / e['asked' + k]) + '%';
const NONE = { always: 0 };
let n = 0;
function test(name, fn) { fn(); n++; console.log('ok ' + n + ' - ' + name); }

// A hand-made village: every household grows `g` each year.
const flat = (g) => Array.from({ length: 40 }, (_, y) => ({ lean: false, got: Array(12).fill(typeof g === 'function' ? g(y) : g) }));
const asker = (kind, f, shy) => ({ kind, ask: Array.from({ length: 40 }, (_, y) => f(y)), shy: !!shy });

test('runs repeat, and bad input is refused or brought into range', () => {
  assert.deepEqual(M.run({ seed: 9 }, true), M.run({ seed: 9 }, true));
  assert.throws(() => M.run({ way: 'grab' }));
  assert.throws(() => M.ensemble({}, 2, M.MAX_SEED)); assert.throws(() => M.compare({}, 0));
  assert.equal(M.normalize({ corner: 4 }).corner, 1); assert.equal(M.normalize({ shy: '' }).shy, 0.4); assert.equal(M.normalize({ always: 1.4 }).always, 1);
});

test('bread only is the storehouse store, village by village', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const a = M.run({ way: 'kept', seed }), b = S.run({ way: 'store', seed });
    near(a.short, b.short); near(a.shortLean, b.shortLean); near(a.laid, b.laid); near(a.fed, b.drawn);
    near(a.worst, Math.max(...b.homes.map((h) => h.short)));
  }
  const c = M.run({ way: 'corner', corner: 0, seed: 5 }), k = M.run({ way: 'kept', seed: 5 });
  near(c.short, k.short); near(c.rotted, k.rotted);
});

test('every measure in the store is accounted for', () => {
  for (let seed = 1; seed <= 40; seed++) for (const way of M.WAYS) {
    const r = M.run({ way, seed, always: seed % 3, corner: (seed % 10) / 9 }, true);
    near(r.laid, r.fed + r.met + r.taken + r.rotted + r.left, 1e-5);
    near(r.met, r.metNow + r.metLong + r.metOnce); near(r.asked, r.askedNow + r.askedLong + r.askedOnce);
    near(sum(r.had), r.met + r.taken);
    r.log.forEach((l) => { assert.ok(l.fed + l.met + l.taken <= l.stock + 1e-6); near(l.short, l.lack - l.fed, 1e-4); assert.ok(l.met <= l.asked + 1e-9); });
  }
  const c = M.compare({}, 5, 3), e = M.ensemble({ way: 'turns' }, 5, 3);
  M.FIELDS.forEach((f) => near(c.turns[f], e[f]));
});

test('the askers come as described', () => {
  let shy = 0, now = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const w = M.comers(M.normalize({ seed }));
    assert.equal(w.length, 10); assert.equal(w[9].kind, 'always');
    w.slice(0, 9).forEach((a) => {
      if (a.shy) shy++;
      const on = a.ask.filter((x) => x > 0);
      if (a.kind === 'long') { assert.equal(on.length, 12); assert.equal(sum(on), 30); assert.equal(a.ask.lastIndexOf(2.5) - a.ask.indexOf(2.5), 11); }
      if (a.kind === 'once') assert.deepEqual(on, [12]);
      if (a.kind === 'now') { now += on.length; on.forEach((x) => assert.ok(x >= 1 && x < 6)); }
    });
  }
  near(shy / 2700, 0.4, 0.04); near(now / 60000, 0.2, 0.01);
});

test('even shares and turns, by hand', () => {
  assert.deepEqual(M.even([1, 5, 9], 9), [1, 4, 4]);
  assert.deepEqual(M.even([1, 2], 9), [1, 2]); assert.deepEqual(M.even([1, 2], 0), [0, 0]);
  const t = M.turns([5, 5, 5], [0, 2, 10], 6); near(t[0], 4); near(t[1], 2); near(t[2], 0);
  const u = M.turns([1, 8], [0, 0], 5); near(u[0], 1); near(u[1], 4);
  assert.deepEqual(M.turns([1, 2], [9, 0], 5), [1, 2]);
});

test('each way, by hand', () => {
  // Year one: 12 x 3 = 36 laid up and the barns stay empty. Year two: each household is 1 short.
  const harvests = flat((y) => (y === 0 ? 13 : y === 1 ? 9 : 10));
  const go = (o, comers) => M.run(Object.assign({ rots: 0, part: 1 }, o), true, { harvests, comers }).log;
  const big = asker('once', (y) => (y === 1 ? 30 : 0)), small = asker('now', (y) => (y === 1 ? 4 : 0)), all = { kind: 'always', ask: null };
  let l = go({ way: 'corner', corner: 0.5 }, [big])[1]; near(l.fed, 12); near(l.met, 12); near(l.store, 12);
  l = go({ way: 'told' }, [big])[1]; near(l.fed, 12); near(l.met, 24);
  l = go({ way: 'told' }, [asker('now', () => 4, true), all])[1]; near(l.met + l.taken, 0);
  l = go({ way: 'even' }, [big])[1]; near(l.fed, 12); near(l.met, 24);
  l = go({ way: 'even' }, [all, all, all])[0]; near(l.taken, 36);
  const lean = flat((y) => (y === 0 ? 13 : 5)); // 60 short in year two
  l = M.run({ way: 'even', rots: 0, part: 1 }, true, { harvests: lean, comers: Array(6).fill(big) }).log[1]; near(l.fed, 24); near(l.met, 12);
  l = M.run({ way: 'corner', rots: 0, part: 1 }, true, { harvests: lean, comers: [big] }).log[1]; near(l.fed, 36); near(l.taken, 0);
  l = go({ way: 'first' }, [all])[0]; near(l.taken, 36); near(l.store, 0);
  l = go({ way: 'first' }, [small])[1]; near(l.fed + l.met, 16);
  // Turns remember: whoever had the first year's corner waits in the second.
  const a = asker('now', (y) => (y < 2 ? 100 : 0)), b = asker('long', (y) => (y === 1 ? 100 : 0));
  const r = M.run({ way: 'turns', corner: 0.5, rots: 0, part: 1 }, true, { harvests: flat((y) => (y === 0 ? 13 : 10)), comers: [a, b] });
  near(r.had[0], 18); near(r.had[1], 9);
  assert.equal(M.run({ way: 'told' }, false, { harvests, comers: [asker('once', (y) => (y === 1 ? 12 : 0))] }).whole, 1);
});

test('first come favours no fixed place in line', () => {
  const comers = [asker('now', () => 1e6), asker('long', () => 1e6)];
  let a = 0, b = 0;
  for (let seed = 1; seed <= 20; seed++) { const r = M.run({ way: 'first', seed }, false, { harvests: flat(15), comers }); a += r.metNow; b += r.metLong; }
  near(a / (a + b), 0.5, 0.08);
});

test('the tables on the page', () => {
  const rows = [...body.matchAll(/<tr><th scope="row">(.*?)<\/tr>/g)].map((m) => m[0].replace(/<\/t[hd]>/g, '|').replace(/<[^>]+>/g, ''));
  const row = (w, e, boundless) => [M.NAMES[w], avg(e, 'short'), avg(e, 'met'), pc(e, 'Now'), pc(e, 'Long'), pc(e, 'Once')].concat(boundless ? [avg(e, 'taken')] : [], [avg(e, 'rotted')]).join('|') + '|';
  const want = M.WAYS.map((w) => row(w, C(NONE)[w], false)).concat(M.WAYS.map((w) => row(w, C()[w], true)));
  [[0.02, '2%'], [0.05, '5%'], [0.1, '10%'], [0.2, '20%'], [0.5, '50%'], [1, 'All']].forEach(([corner, label]) => {
    const x = E({ corner, always: 0 }), y = E({ corner });
    want.push([label, avg(x, 'short'), avg(x, 'met'), avg(y, 'short'), avg(y, 'met'), avg(y, 'taken')].join('|') + '|');
  });
  assert.deepEqual(rows, want);
  const readme = fs.readFileSync(path.join(__dirname, '../README.md'), 'utf8');
  want.slice(6, 12).forEach((r) => assert.ok(readme.includes('| ' + r.slice(0, -1).split('|').join(' | ') + ' |'), 'README row ' + r));
});

test('the figures in the prose', () => {
  const k = C(), z = C(NONE), d = (a, b, f) => ((a[f] - b[f]) / 1000).toFixed(1);
  says('ask for ' + avg(k.kept, 'asked') + ' measures');
  says('Of the ' + avg(k.kept, 'laid') + ' measures laid up for bread alone, ' + avg(k.kept, 'rotted') + ' rot');
  says('meets ' + avg(z.corner, 'met') + ' measures of requests and leaves the village ' + d(z.corner, z.kept, 'short') + ' measures shorter');
  const ratio = z.corner.met / (z.corner.short - z.kept.short); assert.ok(ratio > 6.5 && ratio < 7);
  says(d(z.corner, z.kept, 'shortLean') + ' of the ' + d(z.corner, z.kept, 'short'));
  const calm = E({ all: 0 });
  says('lets ' + ((calm.met + calm.taken) / 1000).toFixed(1) + ' measures go'); says('from ' + avg(E({ all: 0, way: 'kept' }), 'short') + ' to ' + avg(calm, 'short'));
  says('First come meets ' + avg(z.first, 'met'));
  const alone = S.ensemble({ way: 'alone' });
  says('which was ' + avg(alone, 'short')); assert.ok(k.even.short > alone.short);
  says('still leave the village at ' + avg(k.even, 'short'));
  const three = E({ always: 3 }); near(three.short, k.corner.short, 1e-4);
  says('holds hunger at ' + avg(k.corner, 'short')); says('meet ' + avg(three, 'met') + ' measures of requests and taking turns meets ' + avg(E({ always: 3, way: 'turns' }), 'met'));
  const open = E({ corner: 1, always: 0 });
  says('meets ' + avg(open, 'met') + ' measures for ' + avg(open, 'short') + ' short'); says('gives ' + avg(E({ corner: 1 }), 'short') + ' short');
  says('meets ' + pc(k.corner, 'Once') + ' of what they ask, or ' + pc(z.corner, 'Once')); assert.equal(k.corner.whole + z.corner.whole, 0);
  says('from ' + pc(z.corner, 'Long') + ' to ' + pc(z.turns, 'Long'));
  near(E({ way: 'told', shy: 0 }).met, open.met, 1e-4);
  near(k.corner.short, k.turns.short, 1e-3); near(k.corner.met + k.corner.taken, k.turns.met + k.turns.taken, 1e-3);
});

if (process.env.CORNER_ROBUST) test('the same order of things on villages not looked at before', () => {
  for (const from of [20001, 30001]) {
    const k = M.compare({}, 1000, from), z = M.compare(NONE, 1000, from);
    const extra = z.corner.short - z.kept.short, ratio = z.corner.met / extra;
    assert.ok(ratio > 5.5 && ratio < 8); assert.ok((z.corner.shortLean - z.kept.shortLean) / extra > 0.95);
    assert.ok(k.even.met > 1.5 * k.first.met && k.even.short < k.first.short && k.even.short > 1.5 * k.corner.short);
    assert.ok(k.turns.met > k.corner.met && z.turns.metLong < z.corner.metLong && z.turns.metOnce > z.corner.metOnce);
    assert.ok(z.corner.metOnce / z.corner.askedOnce < 0.3 && z.first.metOnce / z.first.askedOnce > 0.85);
  }
});
console.log('all ' + n + ' passed');
