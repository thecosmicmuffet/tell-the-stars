'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const M = require('./model.js');
const page = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const prose = page.slice(0, page.indexOf('<script')).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
const says = (t) => assert.ok(prose.includes(t), 'the page should say: ' + t);
const cache = {}, E = (o, n, f) => cache[JSON.stringify([o, n, f])] || (cache[JSON.stringify([o, n, f])] = M.ensemble(o, n, f));
const avg = (e, k) => (e[k] / e.runs).toFixed(1), short = (o) => avg(E(o), 'short'), sum = (a) => a.reduce((x, y) => x + y, 0), near = (a, b, d) => assert.ok(Math.abs(a - b) < (d || 1e-6), a + ' ' + b);
let n = 0;
function test(name, fn) { fn(); n++; console.log('ok ' + n + ' - ' + name); }

test('a run repeats exactly, and bad input is refused or brought into range', () => {
  assert.deepEqual(M.run({ way: 'store', seed: 64 }, true), M.run({ way: 'store', seed: 64 }, true));
  assert.throws(() => M.run({ way: 'usury' }));
  assert.equal(M.normalize({ part: 9 }).part, 1); assert.equal(M.normalize({ rots: 'x' }).rots, M.DEFAULTS.rots); assert.equal(M.normalize({ poor: 99 }).poor, M.HOMES);
});

test('every measure of corn is accounted for, and the harvests are the same whatever is done with them', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const H = M.harvests(M.normalize({ seed })), total = sum(H.map((y) => sum(y.got)));
    for (const way of M.WAYS) {
      const r = M.run({ way, seed }, true); near(r.harvest, total);
      const eaten = M.HOMES * M.YEARS * M.NEED - r.short; near(r.harvest, eaten + r.rotted + r.left, 1e-3);
      if (way === 'alone') assert.equal(r.laid + r.drawn + r.given, 0);
      near(sum(r.homes.map((h) => h.gave)), r.laid + r.given, 1e-4); near(sum(r.homes.map((h) => h.got)), r.drawn + r.given, 1e-4);
      r.homes.forEach((h) => assert.ok(h.years.every((s) => s >= 0 && s <= M.NEED)));
      r.log.forEach((y) => assert.ok(y.store >= 0 && y.barns >= 0));
    }
  }
});

test('nobody lays up, or gives away, any of the ten they need', () => {
  for (let seed = 1; seed <= 200; seed++) for (const way of ['today', 'store']) {
    const H = M.harvests(M.normalize({ seed })), r = M.run({ way, part: 1, seed });
    r.homes.forEach((h, i) => assert.ok(h.gave <= sum(H.map((y) => Math.max(0, y.got[i] - M.NEED))) + 1e-6));
  }
});

test('whoever is fed from the store is fed worst off first', () => {
  const g = M.level([1, 4, 8], 6); near(sum(g), 6); near(4 - g[1], 8 - g[2]); near(g[0], 0);
  assert.deepEqual(M.level([1, 2], 50), [1, 2]); near(sum(M.level([5, 5], 0)), 0);
});

test('nobody goes short while there is corn in the store', () => {
  for (let seed = 1; seed <= 200; seed++) M.run({ way: 'store', seed }, true).log.forEach((y) => { if (y.store > 1e-6) assert.ok(y.short.every((s) => s === 0)); });
});

test('the three ways, by default', () => {
  assert.deepEqual(M.WAYS.map((way) => short({ way })), ['195.9', '106.0', '88.5']);
  says('the village goes short by 195.9 measures. With a store it’s 88.5');
  const a = E({ way: 'alone' }), s = E({ way: 'store' });
  assert.deepEqual([avg(s, 'shortLean'), avg(a, 'shortLean')], ['87.5', '95.0']); says('87.5 measures, where keeping alone leaves 95.0');
  assert.deepEqual([avg(a, 'worst'), avg(s, 'worst')], ['61.2', '9.9']); says('goes short by 61.2 measures over the forty years. With a store it’s 9.9');
  assert.deepEqual([avg(a, 'halfYears'), avg(s, 'halfYears')], ['13.0', '2.7']); says('fall from 13.0 to 2.7');
});

test('sharing today is enough when one field fails, and a store is what helps in a famine', () => {
  const one = (way) => E({ way, all: 0 }).short / 1000, every = (way) => E({ way, own: 0 }).short / 1000;
  assert.ok(one('alone') > 90 && one('today') < 0.5 && one('store') < 0.5); assert.ok(Math.abs(one('today') - one('store')) < 0.2);
  assert.deepEqual([avg(E({ way: 'alone', own: 0 }), 'shortLean'), avg(E({ way: 'store', own: 0 }), 'shortLean')], ['56.7', '34.5']); says('it would cut the same figure from 56.7 to 34.5');
  assert.ok(every('store') < 0.65 * every('today') && every('today') < every('alone'));
});

test('some who give go short for it, and nearly everybody needs the store sooner or later', () => {
  const s = E({ way: 'store' });
  assert.deepEqual([avg(s, 'homesWorse'), (s.worseBy / s.homesWorse).toFixed(1), avg(s, 'homesBetter'), (s.betterBy / s.homesBetter).toFixed(1)], ['3.7', '3.5', '7.3', '16.5']);
  says('3.7 are worse off with the store than they’d have been alone, by 3.5 measures'); says('The 7.3 who are better off gain 16.5 each');
  assert.equal((s.drewBy[9] / s.runs).toFixed(1), '10.1'); says('By the tenth year, 10.1 of the twelve'); assert.ok(s.drew / s.runs > 11.98); says('ten of its twelve fields would have been sold by the tenth year');
  assert.deepEqual([Math.round(s.poorGave / s.runs / 2), Math.round(s.poorGot / s.runs / 2)], [16, 56]); says('lay up 16 measures each and are given 56');
});

test('a little goes a long way, and what rots had better be shared today', () => {
  const at = (part) => E({ way: 'store', part }).short / 1000;
  near(at(0), E({ way: 'alone' }).short / 1000); assert.ok(at(0) - at(0.05) > 0.8 * (at(0) - at(1))); assert.ok(at(0.2) - at(1) < 0.5);
  assert.deepEqual([short({ way: 'store', rots: 0.5 }), short({ way: 'today', rots: 0.5 })], ['181.1', '181.2']); says('181.1 against 181.2');
  assert.ok(E({ way: 'store', rots: 0 }).short < 0.5 * E({ way: 'today', rots: 0 }).short);
});

test('the table in bench/README.md is the one the engine gives', () => {
  const readme = fs.readFileSync(path.join(__dirname, '..', 'README.md'), 'utf8'), N = { alone: 'Each keeps their own', today: 'Share today', store: 'A store' };
  for (const way of M.WAYS) {
    const e = E({ way }), row = '| ' + [N[way], avg(e, 'short'), avg(e, 'shortLean'), avg(e, 'halfYears'), avg(e, 'worst'), way === 'alone' ? '–' : avg(e, 'homesWorse')].join(' | ') + ' |';
    assert.ok(readme.includes(row), row);
  }
});

test('the main results hold on fresh villages', () => {
  for (const from of [5001, 9001]) {
    const e = M.WAYS.map((way) => E({ way }, 1000, from)), v = (i, k) => e[i][k] / 1000;
    [195.9, 106.0, 88.5].forEach((x, i) => assert.ok(Math.abs(v(i, 'short') - x) < 0.05 * x, M.WAYS[i] + ' ' + v(i, 'short')));
    assert.ok(v(2, 'shortLean') > 0.87 * v(0, 'shortLean') && v(2, 'shortLean') < v(0, 'shortLean')); assert.ok(v(2, 'worst') < 0.2 * v(0, 'worst')); assert.ok(v(2, 'homesWorse') > 3 && v(2, 'homesWorse') < 4.5);
  }
});

console.log('1..' + n + '\nall ' + n + ' passed');
