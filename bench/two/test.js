'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const M = require('./model.js');
const page = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const prose = page.slice(0, page.indexOf('<script')).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
const says = (t) => assert.ok(prose.includes(t), 'the page should say: ' + t);
const cache = {}, E = (o, n, f) => cache[JSON.stringify([o, n, f])] || (cache[JSON.stringify([o, n, f])] = M.ensemble(o, n, f));
const W = (way, more) => E(Object.assign({ way }, more)), at = (e, k) => (e[k] / e.runs).toFixed(1), two = (e) => [at(e, 'hungry'), at(e, 'laid')];
const none = (e, k) => (e.alone[k] / e.alone.runs).toFixed(1), some = (e, k) => ((e[k] - e.alone[k]) / (e.runs - e.alone.runs)).toFixed(1);
const ways = M.WAYS.map((w) => w.id), robust = !!process.env.TWO_ROBUST, count = (a, f) => a.filter(f).length;
let n = 0;
function test(name, fn) { fn(); n++; console.log('ok ' + n + ' - ' + name); }

test('a run repeats exactly, and bad input is brought into range or refused', () => {
  assert.deepEqual(M.run({ seed: 9 }, true), M.run({ seed: 9 }, true));
  assert.equal(M.normalize({ every: 1 }).every, 2); assert.equal(M.normalize({ wear: 'x' }).wear, M.DEFAULTS.wear); assert.equal(M.normalize({ stop: 0 }).stop, 1); assert.equal(M.normalize({ through: 1 }).through, false);
  assert.throws(() => M.run({ way: 'guess' })); assert.throws(() => M.ensemble({}, 0)); assert.throws(() => M.ensemble({}, 2, M.MAX_SEED));
});

test('every week is accounted for, for all of them', () => {
  for (let seed = 1; seed <= (robust ? 3000 : 400); seed++) for (const way of ways) {
    const r = M.run({ way, seed }, true), L = r.log; assert.equal(L.length, M.WEEKS);
    assert.equal(r.hungry, count(L, (d) => !d.ate)); assert.equal(r.visits, count(L, (d) => d.came === 0)); assert.equal(r.visits3, count(L, (d) => d.came === 1)); assert.equal(r.laid, count(L, (d) => !d.up[0]));
    assert.equal(r.falls, count(L, (d) => d.fell[0])); assert.equal(r.falls3, count(L, (d) => d.fell[1])); assert.equal(r.spare, count(L, (d) => d.extra)); assert.equal(r.sought, count(L, (d) => d.looked));
    L.forEach((d, i) => { if (d.came >= 0) assert.ok(d.up[d.came]); assert.equal(d.ate, d.came >= 0 || (i > 0 && L[i - 1].extra === 1)); if (d.looked) assert.ok(d.up[0] && !d.off); assert.ok(d.tired[0] >= 0 && d.tired[1] >= 0); });
    const gaps = L.map((d) => (d.ate ? 1 : 0)).join('').split('1').map((s) => s.length); assert.equal(r.gap, Math.max(...gaps)); assert.equal(r.long, count(gaps, (g) => g >= 4));
    if (!r.met) assert.equal(r.laid3 + r.visits3, 0);
  }
});

test('the same act costs the same, whoever does it and under whatever rule', () => {
  const p = M.DEFAULTS;
  for (let seed = 1; seed <= 200; seed++) for (const way of ways) { let t = [0, 0]; for (const d of M.run({ way, seed }, true).log) for (const i of [0, 1]) {
    const from = d.fell[i] ? 0 : t[i], work = (d.came === i ? 1 + p.load * d.extra : 0) + (i === 0 && d.looked ? p.seek : 0); assert.equal(d.tired[i], work > 0 ? from + work : Math.max(0, from - p.mend)); if (i === 1) t = d.tired.slice();
  } }
});

test('nobody acts on what they have not been told', () => {
  // Whether there is anybody to find changes nothing until somebody is found.
  for (let seed = 1; seed <= 200; seed++) for (const way of ways) { const a = M.run({ way, seed, none: 0 }, true), b = M.run({ way, seed, none: 1 }, true), k = a.log.findIndex((d) => d.met), to = k < 0 ? M.WEEKS : k; assert.deepEqual(a.log.slice(0, to), b.log.slice(0, to)); }
  // With a third, the other hears in the week a turn is missed and covers from the next.
  let seen = 0; for (let seed = 1; seed <= 400; seed++) { const L = M.run({ way: 'both', seed, none: 0, find: 1 }, true).log; for (let i = 3; i < L.length; i++) { const d = L[i], e = L[i - 1]; if (d.fell[0] && !d.ate) seen++; if (!e.up[0] && e.met && L[i - 2].met && d.up[1] && e.up[1] && !d.up[0]) assert.equal(d.came, 1); } } assert.ok(seen > 50);
});

test('by hand: no illness', () => {
  const o = { ill: 0, wear: 0, none: 1 }, r = (way, more) => M.run(Object.assign({ way }, o, more)); assert.equal(r('every').hungry, 0); assert.equal(r('rest').hungry, 26); assert.equal(r('ahead').hungry, 0); assert.equal(r('ahead').spare, 26); assert.equal(r('ahead', { every: 5 }).spare, 21); assert.equal(r('both').sought, 78); assert.equal(r('both', { stop: 10 }).sought, 10); assert.equal(r('after').sought, 0);
  const t = M.run({ way: 'first', ill: 0, wear: 0, none: 0, find: 1 }); assert.equal(M.run({ way: 'first', ill: 0, wear: 0, none: 0, find: 1 }, true).log[1].came, 1); assert.deepEqual([t.sought, t.visits, t.visits3, t.hungry], [1, 52, 52, 0]);
});

test('coming every week, and resting without leaving bread', () => {
  const e = W('every'); assert.equal(e.hungry, e.laid); assert.deepEqual(two(e), ['28.0', '28.0']); assert.equal(at(e, 'falls'), '4.1'); says('That happens 4.1 times in the two years. You’re laid up for 28.0 weeks, and the other person is without bread for the same 28.0');
  assert.deepEqual(two(W('rest')), ['33.7', '10.4']); says('you’re laid up for 10.4'); says('the other person is without bread for 33.7');
});

test('resting and leaving bread', () => {
  assert.deepEqual(two(W('ahead')), ['10.5', '10.7']); says('10.5 weeks without bread and 10.7 laid up'); assert.equal(M.DEFAULTS.load, 0.5); says('at half a visit'); assert.deepEqual(two(W('ahead', { load: 1 })), ['10.7', '10.9']); says('At a whole visit it’s 10.7 and 10.9');
  let less = 0; for (let seed = 1; seed <= 1000; seed++) less += M.run({ way: 'ahead', seed }).hungry < M.run({ way: 'every', seed }).hungry; assert.equal(less, 994); says('In 994 of the 1,000 pairs');
  assert.equal(at(W('ahead', { load: 2 }), 'hungry'), '18.9'); says('it’s 18.9'); assert.deepEqual([at(W('ahead', { wear: 0 }), 'hungry'), at(W('every', { wear: 0 }), 'hungry')], ['6.9', '7.0']); says('6.9 weeks against 7.0');
});

test('looking for a third, where there is one and where there is not', () => {
  const b = W('both'), q = W('both', { stop: 26 }); assert.deepEqual(['after', 'first', 'both'].map((w) => at(W(w), 'hungry')), ['17.7', '13.4', '9.1']); says('that leaves 17.7 weeks without bread. Looking from the start leaves 13.4'); says('Doing all of it leaves 9.1');
  assert.equal(M.DEFAULTS.none, 0.3); says('For three pairs in ten'); assert.deepEqual([some(b, 'hungry'), none(b, 'hungry'), none(W('ahead'), 'hungry')], ['4.4', '19.9', '10.4']); says('it comes down to 4.4 weeks'); says('it’s 19.9, against 10.4 if they’d never looked');
  assert.equal(none(q, 'hungry'), '15.0'); assert.deepEqual([q.met, b.met], [645, 696]); says('it’s 15.0 for those pairs, and 645 pairs find a third where 696 would have');
  assert.equal(at(W('both', { through: true }), 'hungry'), '13.1'); says('goes back up to 13.1'); assert.equal(at(b, 'laid3'), '5.5'); says('laid up for 5.5 weeks on average'); assert.ok(W('both', { wear: 0 }).laid3 > 0.7 * b.laid3);
});

test('the table in bench/README.md is the one the engine gives', () => {
  const readme = fs.readFileSync(path.join(__dirname, '..', 'README.md'), 'utf8');
  for (const w of M.WAYS) { const e = W(w.id), row = '| ' + [w.name, at(e, 'hungry'), at(e, 'long'), at(e, 'laid'), at(e, 'laid3'), e.met].join(' | ') + ' |'; assert.ok(readme.includes(row), row); }
});

for (const from of robust ? [50001, 90001, 130001, 170001] : [50001]) test('the main results hold on fresh pairs from ' + from, () => {
  const g = (way, more) => E(Object.assign({ way }, more), 1000, from), h = (way) => g(way).hungry; assert.ok(h('rest') > h('every') && h('every') > h('after') && h('after') > h('first') && h('first') > h('ahead') && h('ahead') > h('both'));
  assert.ok(g('rest').laid < 0.5 * g('every').laid && g('ahead').laid < 0.5 * g('every').laid); const b = g('both'), a = g('ahead'), q = g('both', { stop: 26 }); assert.ok(+none(b, 'hungry') > 1.5 * +none(a, 'hungry') && +none(q, 'hungry') < +none(b, 'hungry') && +some(b, 'hungry') < +some(a, 'hungry'));
});
if (robust) test('resting with bread does better than coming every week until rest is rare or the second portion heavy', () => {
  for (const wear of [0.002, 0.004, 0.008]) for (const every of [2, 3, 4, 6, 8]) assert.ok(E({ wear, every }, 2000, 300001).hungry < E({ way: 'every', wear }, 2000, 300001).hungry, wear + ' ' + every);
  for (const load of [0, 1, 3]) assert.ok(E({ load }, 2000, 300001).hungry < E({ way: 'every' }, 2000, 300001).hungry, 'load ' + load);
});

console.log('1..' + n + '\nall ' + n + ' passed');
