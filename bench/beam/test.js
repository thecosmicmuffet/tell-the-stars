'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const M = require('./model.js');
const page = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const prose = page.slice(0, page.indexOf('<script')).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
const says = (t) => assert.ok(prose.includes(t), 'the page should say: ' + t);
const cache = {}, E = (o, n, f) => cache[JSON.stringify([o, n, f])] || (cache[JSON.stringify([o, n, f])] = M.ensemble(o, n, f));
const W = (way, more) => E(Object.assign({ way }, more)), at = (e, k, d = 2) => (e[k] / e.runs).toFixed(d), near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' is not ' + b);
const ways = M.WAYS.map((w) => w.id), robust = !!process.env.BEAM_ROBUST, sum = (a) => a.reduce((x, y) => x + y, 0), count = (a, f) => a.filter(f).length;
let n = 0;
function test(name, fn) { fn(); n++; console.log('ok ' + n + ' - ' + name); }

test('a run repeats exactly, and bad input is brought into range or refused', () => {
  assert.deepEqual(M.run({ seed: 9 }, true), M.run({ seed: 9 }, true));
  assert.equal(M.normalize({ take: 3 }).take, 1); assert.equal(M.normalize({ regret: 'x' }).regret, M.DEFAULTS.regret); assert.equal(M.normalize({ means: -1 }).means, 0); assert.equal(M.normalize({ extra: '' }).extra, undefined); assert.equal(M.normalize({ extra: 4 }).extra, 1); assert.equal(M.normalize({ extra: 0 }).extra, 0);
  assert.throws(() => M.run({ way: 'guess' })); assert.throws(() => M.ensemble({}, 0)); assert.throws(() => M.ensemble({}, 2, M.MAX_SEED));
});

test('every thing, every payment and every week is accounted for', () => {
  for (let seed = 1; seed <= (robust ? 3000 : 400); seed++) for (const way of ways) {
    const r = M.run({ way, seed }, true), w = M.WAYS.find((x) => x.id === way), L = r.log, T = L.filter((t) => t.took);
    assert.equal(L.length, M.THINGS); assert.equal(r.gone, r.honest + r.taken); assert.equal(r.honest, count(L, (t) => t.lost)); assert.equal(r.taken, T.length); assert.equal(r.right, r.came + r.caught + r.searched); assert.equal(r.taken, r.right + r.out);
    assert.equal(r.short, count(T, (t) => t.state === 'short')); assert.equal(r.barred, count(T, (t) => t.state === 'kept' && t.wanted.length > 0)); assert.equal(r.houses, w.search ? r.honest : 0); if (!w.search) assert.equal(r.searched, 0);
    assert.equal(r.weeks, sum(T.map((t) => (t.state === 'right' ? t.ended : M.WEEKS) - t.asked))); near(r.paid, sum(T.map((t) => t.got || 0)));
    for (const t of L) {
      assert.ok(t.asked >= 1 && t.asked <= M.ASKING); assert.ok(!(t.lost && t.took)); if (!t.took) { assert.ok(t.state === 'had' || t.state === 'lost'); continue; }
      const gone = t.spent ? 1 : 0; if (t.spent) assert.ok(t.spent > t.asked && (!t.ended || t.spent <= t.ended));
      if (t.by === 'came') { near(t.got, 1 + w.extra); assert.ok(t.means >= gone + w.extra && (w.worth || !gone)); } else if (t.by) { near(t.got, 1 - gone + Math.min(t.means, gone + 1)); assert.equal(t.state, t.got >= 1 ? 'right' : 'short'); }
      // Everybody who wanted to and stayed quiet really couldn't.
      for (const v of t.wanted) { const g = t.spent && t.spent <= v ? 1 : 0; assert.ok((g && !w.worth) || t.means < g + w.extra); }
    }
  }
});

test('by hand: one thing, one neighbor', () => {
  // Asked for in week 1. The neighbor wishes they hadn't every week, is never found out, and the thing is never used up unless it says so.
  const o = { regret: 1, found: 0, spend: 0, spot: 1 }, r = (way, means, more) => { const x = M.run(Object.assign({ way }, o, more), true, [{ asked: 1, took: true, means }]); return Object.assign(x, { t: x.log[0] }); };
  let x = r('same', 1); assert.deepEqual([x.came, x.weeks, x.paid, x.t.ended], [1, 1, 2, 2]); x = r('same', 0.9); assert.deepEqual([x.came, x.out, x.barred, x.weeks, x.t.wanted.length], [0, 1, 1, 103, 103]);
  x = r('fifth', 0.2); assert.deepEqual([x.came, x.paid], [1, 1.2]); x = r('fifth', 0.1); assert.equal(x.barred, 1); x = r('plain', 0); assert.deepEqual([x.came, x.paid, x.handed], [1, 1, 1]);
  // Used up in the first week.
  x = r('thing', 2, { spend: 1 }); assert.deepEqual([x.came, x.barred], [0, 1]); x = r('fifth', 1.3, { spend: 1 }); assert.deepEqual([x.came, x.handed, x.paid], [1, 0, 1.2]); x = r('fifth', 1.1, { spend: 1 }); assert.deepEqual([x.came, x.barred], [0, 1]); x = r('same', 1.9, { spend: 1 }); assert.equal(x.barred, 1);
  // Found out before they've had second thoughts.
  x = r('plain', 0.4, { found: 1 }); assert.deepEqual([x.caught, x.paid], [1, 1.4]); x = r('plain', 0.4, { found: 1, spend: 1 }); assert.deepEqual([x.caught, x.short, x.out, x.paid, x.weeks], [0, 1, 1, 0.4, 103]);
  x = r('search', 0.5); assert.deepEqual([x.searched, x.weeks, x.paid], [1, 0, 1.5]); x = M.run({ way: 'search' }, true, [{ asked: 5, lost: true, took: true, means: 1 }]); assert.deepEqual([x.honest, x.taken, x.houses], [1, 0, 1]);
});

test('the same neighbors are tempted, sorry and found out under every rule', () => {
  for (let seed = 1; seed <= 400; seed++) { const r = ways.map((way) => M.run({ way, seed, lure: 0 }, true)); for (const x of r) { assert.equal(x.taken, r[0].taken); assert.equal(x.honest, r[0].honest); } const [same, , thing, fifth, plain] = r; assert.ok(plain.right >= fifth.right && fifth.right >= thing.right && fifth.right >= same.right); }
  for (const way of ['same', 'search']) assert.equal(W(way).tempted, 0); says('That it’s easier to pay less is built in');
});

test('what it costs to come forward', () => {
  assert.deepEqual(ways.map((w) => at(W(w), 'out')), ['3.68', '1.87', '2.92', '2.52', '2.15']); const s = W('same'), f = W('fifth'); assert.deepEqual([at(s, 'taken'), at(s, 'barred'), at(f, 'tempted')], ['6.89', '2.28', '1.36']);
  says('In each village 6.89 things are kept, and 3.68 of them are never put right. There are 2.28 neighbors who wanted to give it back and couldn’t pay what it cost'); says('2.52 are never put right, although more things were kept to begin with'); says('there are 1.36 more');
  const h = s.honest / s.gone; assert.ok(h > 0.45 && h < 0.5); says('Nearly half the time that’s true');
});

test('the thing itself, or its worth', () => {
  const g = (way) => at(W(way, { spend: 0.05 }), 'out'); assert.deepEqual([g('thing'), g('same'), g('fifth')], ['5.04', '4.92', '3.92']); says('insisting on the very thing leaves 5.04 never put right'); says('which leaves 4.92. Taking its worth and a fifth leaves 3.92'); assert.equal(W('thing', { spend: 0 }).out, W('fifth', { spend: 0 }).out);
});

test('when it’s too easy', () => {
  const s = W('same'), g = (lure) => W('fifth', { lure }); assert.deepEqual([at(W('fifth'), 'weeks', 0), at(s, 'weeks', 0)], ['335', '367']); says('335 weeks against 367');
  assert.equal(at(g(0.08), 'tempted'), '2.19'); assert.ok(g(0.08).weeks > s.weeks && g(0.07).weeks < s.weeks && g(0.08).out < s.out); says('If it tempts 2.19 more neighbors in each village and not 1.36, the owners have lost more weeks than they’ve saved'); assert.equal(at(g(0.19), 'tempted'), '5.11'); assert.ok(g(0.19).out > s.out && g(0.18).out < s.out); says('If it tempts 5.11 more, more things are never put right as well');
});

test('searching the houses', () => {
  const s = W('search'); assert.ok(ways.every((w) => w === 'search' || W(w).out > s.out)); says('even at double only 1.87 are never put right'); assert.equal(at(W('search', { extra: 0.2 }), 'out'), '1.30'); says('take a fifth as well, and it’s 1.30'); assert.equal(at(s, 'houses'), '6.00'); says('six houses in every village where the neighbor was telling the truth');
});

test('the table in bench/README.md is the one the engine gives', () => {
  const readme = fs.readFileSync(path.join(__dirname, '..', 'README.md'), 'utf8');
  for (const w of M.WAYS) { const e = W(w.id), row = '| ' + [w.name].concat(['gone', 'taken', 'out', 'barred', 'came', 'caught', 'searched'].map((k) => at(e, k)), at(e, 'weeks', 0), at(e, 'houses')).join(' | ') + ' |'; assert.ok(readme.includes(row), row); }
});

for (const from of robust ? [50001, 90001, 130001, 170001] : [50001]) test('the main results hold in fresh villages from ' + from, () => {
  const g = (way, more) => E(Object.assign({ way }, more), 1000, from), o = (way, more) => g(way, more).out; assert.ok(o('same') > o('thing') && o('thing') > o('fifth') && o('fifth') > o('plain') && o('plain') > o('search')); assert.ok(g('same').barred > 2 * g('fifth').barred); assert.ok(g('fifth').weeks < g('same').weeks);
  assert.ok(o('thing', { spend: 0.05 }) > o('same', { spend: 0.05 })); assert.ok(g('fifth', { lure: 0.1 }).weeks > g('same').weeks && o('fifth', { lure: 0.25 }) > o('same'));
});
if (robust) test('over other settings, if nobody is tempted the easier way back always puts more right', () => {
  for (const regret of [0.005, 0.05]) for (const spend of [0, 0.05]) for (const found of [0, 0.02]) for (const means of [1, 4]) { const o = { regret, spend, found, means, lure: 0 }, g = (way) => E(Object.assign({ way }, o), 500, 300001).out; assert.ok(g('fifth') < g('same') && g('fifth') <= g('thing'), JSON.stringify(o)); }
});

console.log('1..' + n + '\nall ' + n + ' passed');
