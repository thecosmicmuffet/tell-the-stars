'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const M = require('./model.js');
const page = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const prose = page.slice(0, page.indexOf('<script')).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
const says = (t) => assert.ok(prose.includes(t), 'the page should say: ' + t);
const cache = {}, E = (o, n, f) => cache[JSON.stringify([o, n, f])] || (cache[JSON.stringify([o, n, f])] = M.ensemble(o, n, f));
const W = (way, more) => E(Object.assign({ way }, more)), two = (x) => x.toFixed(2), at = (e, k) => two(e[k] / e.runs), gap = (a, b, k) => two((a[k] - b[k]) / a.runs);
const ways = M.WAYS.map((w) => w.id), robust = !!process.env.BARN_ROBUST, near = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-9, (m || '') + ' ' + a + ' ' + b), sum = (a) => a.reduce((x, y) => x + y, 0);
const fixed = (n, f) => Array.from({ length: n }, (_, y) => Object.assign({ lean: false, ask: 0 }, f ? f(y) : {}));
let n = 0;
function test(name, fn) { fn(); n++; console.log('ok ' + n + ' - ' + name); }

test('a run repeats exactly, and bad input is brought into range or refused', () => {
  assert.deepEqual(M.run({ seed: 9 }, true), M.run({ seed: 9 }, true));
  assert.equal(M.normalize({ cap: 0 }).cap, 1); assert.equal(M.normalize({ learn: 'x' }).learn, M.DEFAULTS.learn); assert.equal(M.normalize({ low: 3, high: 2 }).high, 3); assert.equal(M.normalize({ burn: 99 }).burn, M.YEARS);
  assert.throws(() => M.run({ way: 'guess' })); assert.throws(() => M.ensemble({}, 0)); assert.throws(() => M.ensemble({}, 2, M.MAX_SEED));
});

test('every measure of grain is accounted for, every year', () => {
  for (let seed = 1; seed <= (robust ? 3000 : 400); seed++) for (const way of ways) for (const burn of [0, 30]) {
    const r = M.run({ way, seed, burn }, true); let barn = M.DEFAULTS.cap / 2;
    for (const d of r.log) { near(barn + d.got, d.ate + d.gift + d.spilt + d.rotted + d.barn + (d.year === burn ? r.burnt : 0)); assert.ok(d.barn >= 0 && d.barn <= M.DEFAULTS.cap + 1e-9 && d.gift <= d.ask + 1e-9 && d.work >= 0 && d.work <= 1); if (d.spilt > 1e-9 && way === 'over') near(d.gift, d.ask); barn = d.barn; }
    near(r.grown, sum(r.log.map((d) => d.ate)) + r.given + r.spilt + r.rotted + r.burnt + r.left); near(r.hungry, sum(r.log.map((d) => 1 - d.ate))); near(r.asked, r.given + r.lacked); near(r.work, sum(r.log.map((d) => d.work)));
  }
});

test('the same work costs and teaches the same under every rule, and nobody plans on what they cannot know', () => {
  const p = M.DEFAULTS;
  for (let seed = 1; seed <= 150; seed++) for (const way of ways) { const L = M.run({ way, seed }, true).log; for (let i = 1; i < L.length; i++) {
    const a = L[i - 1]; near(L[i].strength, a.strength + p.learn * (p.low + (p.high - p.low) * a.work - a.strength)); near(L[i].got, L[i].strength * L[i].work * (L[i].lean ? p.lean : 1));
    near(L[i].work, /^stop/.test(way) ? Math.min(1, Math.max(0, (p.cap + 1 - a.barn) / L[i].strength)) : 1);
  } }
  // Change only the last year's weather and asking. Nothing before it moves, nor the work done that year.
  for (const way of ways) { const a = M.years({ seed: 4 }), b = a.slice(0, -1).concat([{ lean: !a[59].lean, ask: 1 - a[59].ask }]), x = M.run({ way, seed: 4 }, true, a).log, y = M.run({ way, seed: 4 }, true, b).log; assert.deepEqual(x.slice(0, 59), y.slice(0, 59)); assert.equal(x[59].work, y[59].work); }
});

test('by hand: three good years, and a neighbor short by half in the second', () => {
  const o = { low: 2, high: 2, rot: 0, cap: 3 }, ys = fixed(3, (y) => ({ ask: y === 1 ? 0.5 : 0 })), r = (way) => M.run(Object.assign({ way }, o), true, ys);
  assert.deepEqual(r('stop').log.map((d) => d.barn), [2.5, 3, 3]); assert.deepEqual(r('stop').log.map((d) => d.work), [1, 0.75, 0.5]); assert.deepEqual(r('stopgive').log.map((d) => [d.gift, d.barn, d.work]), [[0, 2.5, 1], [0.5, 2.5, 0.75], [0, 3, 0.75]]);
  assert.deepEqual(r('spill').log.map((d) => d.spilt), [0, 0.5, 1]); assert.deepEqual(r('over').log.map((d) => [d.gift, d.spilt]), [[0, 0], [0.5, 0], [0, 1]]); assert.deepEqual(r('ongive').log.map((d) => [d.gift, d.spilt, d.barn]), [[0, 0, 2.5], [0.5, 0, 3], [0, 1, 3]]);
  const lean = M.run({ way: 'ongive', low: 2, high: 2, rot: 0, lean: 0 }, true, fixed(3, () => ({ lean: true, ask: 1 }))); assert.deepEqual(lean.log.map((d) => [d.ate, d.gift, d.barn]), [[1, 0, 0.5], [0.5, 0, 0], [0, 0, 0]]);
});

test('stopping when it is full, and working on', () => {
  const s = W('stop'), w = W('spill'); assert.deepEqual([at(s, 'hungry'), at(s, 'strength'), at(s, 'lacked'), at(s, 'given')], ['0.28', '1.77', '13.76', '0.00']); says('You go short by 0.28 of a measure in sixty years. Your strength averages 1.77 over the sixty years, and the neighbors lack the whole 13.76');
  assert.deepEqual([(+gap(w, s, 'grown')).toFixed(1), (+at(w, 'spilt')).toFixed(1), at(w, 'strength'), at(w, 'hungry')], ['25.7', '24.8', '1.97', '0.16']); says('you bring in 25.7 measures more, and 24.8 of them are lost'); says('It averages 1.97, and it has reached 2.00 by the end, against 1.77 for someone who stops. You go short by 0.16 and not 0.28');
  const f = { low: 1.77, high: 1.77 }; assert.deepEqual([at(W('spill', f), 'hungry'), at(W('stop', f), 'hungry')], ['0.34', '0.38']); says('0.34 against 0.38'); assert.equal(((w.work - s.work) / 1000).toFixed(1), '9.4'); says('It’s 9.4 more years of work in sixty, for an eighth of a measure'); assert.ok(Math.abs((s.hungry - w.hungry) / 1000 - 0.125) < 0.01);
});

test('the strength reported is an average over the years, and the strength at the end is not the same', () => {
  const p = M.DEFAULTS, end = (way) => { let e = 0, m = 0; for (let seed = 1; seed <= 1000; seed++) { const r = M.run({ way, seed }, true), d = r.log[M.YEARS - 1]; e += d.strength + p.learn * (p.low + (p.high - p.low) * d.work - d.strength); m += r.strength; near(r.strength, sum(r.log.map((x) => x.strength)) / M.YEARS); } assert.equal(two(m / 1000), at(W(way), 'strength')); return two(e / 1000); };
  assert.deepEqual(ways.map(end), ['1.77', '1.84', '2.00', '2.00', '2.00']); const readme = fs.readFileSync(path.join(__dirname, '..', 'README.md'), 'utf8'); assert.ok(readme.includes('After year 60 it stands at 1.77 for the grower who stops, 1.84 for the one who stops and gives, and 2.00 under each of the three ways that work on'));
});

test('where a gift comes from', () => {
  const g = W('stopgive'), s = W('stop'); assert.deepEqual(['given', 'grown', 'rotted', 'hungry', 'left', 'spilt'].map((k) => gap(g, s, k)), ['10.42', '7.80', '-2.08', '0.22', '-0.32', '0.00']); says('You give 10.42 measures'); says('7.80 of what you gave is grain you’d never have grown. Another 2.08 would have rotted. Only 0.22 comes off your own table');
  for (const [a, b] of [['stopgive', 'stop'], ['over', 'spill'], ['ongive', 'spill']]) { const d = (k) => W(a)[k] - W(b)[k]; assert.ok(Math.abs(d('given') - (d('grown') - d('spilt') - d('rotted') - d('left') + d('hungry'))) < 1e-6); }
  assert.deepEqual([at(g, 'hungry'), (g.bare / 1000).toFixed(1), (s.bare / 1000).toFixed(1), at(g, 'strength')], ['0.50', '2.0', '1.0', '1.83']); says('You go short by 0.50 and not 0.28, and it happens in 2.0 years of the sixty and not 1.0'); says('1.83 against 1.77 on average');
  const o = W('ongive'), v = W('over'); assert.deepEqual([at(o, 'hungry'), at(o, 'lacked'), at(v, 'lacked')], ['0.33', '2.73', '7.68']); says('you go short by 0.33'); says('falls from 13.76 to 2.73'); says('leaves them 7.68'); assert.equal(v.hungry, W('spill').hungry);
});

const fire = (way, from) => { let h = 0; for (let i = 0; i < 1000; i++) h += sum(M.run({ way, seed: from + i, burn: 30 }, true).log.slice(30, 40).map((d) => 1 - d.ate)); return h / 1000; };
test('if the barn burns', () => { assert.deepEqual(['stop', 'stopgive', 'ongive'].map((w) => two(fire(w, 1))), ['0.24', '0.24', '0.20']); says('go short by 0.24, and so do those who stopped and gave. Those who worked on and gave go short by 0.20'); });

test('who still goes without', () => {
  let lack = 0, ask = 0; for (let seed = 1; seed <= 1000; seed++) for (const d of M.run({ seed }, true).log) if (d.lean) { lack += d.ask - d.gift; ask += d.ask; }
  assert.equal(two(lack / 1000), '2.49'); says('Of the 2.73 the neighbors still lack, 2.49 is in lean years'); assert.ok(Math.abs(lack / ask - 0.5) < 0.01); const z = W('ongive', { keep: 0 }); assert.deepEqual([at(z, 'lacked'), at(z, 'hungry')], ['1.35', '0.75']); says('the neighbors lack 1.35, and the grower goes short by 0.75');
});

test('the table in bench/README.md is the one the engine gives', () => {
  const readme = fs.readFileSync(path.join(__dirname, '..', 'README.md'), 'utf8');
  for (const w of M.WAYS) { const e = W(w.id), row = '| ' + [w.name, at(e, 'hungry'), at(e, 'lacked'), at(e, 'given'), at(e, 'spilt'), (e.work / e.runs).toFixed(1), at(e, 'strength')].join(' | ') + ' |'; assert.ok(readme.includes(row), row); }
});

for (const from of robust ? [50001, 90001, 130001, 170001] : [50001]) test('the main results hold on fresh growers from ' + from, () => {
  const g = (way) => E({ way }, 1000, from), h = (way) => g(way).hungry, d = (k) => (g('stopgive')[k] - g('stop')[k]) / 1000; assert.ok(h('stopgive') > h('ongive') && h('ongive') > h('stop') && h('stop') > h('spill'));
  assert.ok(d('grown') > 0.65 * d('given') && d('hungry') > 0 && d('hungry') < 0.05 * d('given') && g('stopgive').strength > g('stop').strength); assert.ok(g('ongive').lacked < 0.3 * g('stop').lacked); assert.ok(Math.abs(fire('stop', from) - fire('stopgive', from)) < 0.03 && fire('ongive', from) < fire('stop', from));
});
if (robust) test('giving from the barn never pays the giver back in bread, at any setting tried', () => {
  for (const learn of [0, 0.1, 0.4, 0.8]) for (const high of [1.4, 2, 2.5]) for (const cap of [2, 3, 6]) { const o = { learn, high, cap }, a = (way) => E(Object.assign({ way }, o), 1000, 300001).hungry; assert.ok(a('stopgive') >= a('stop') - 1e-6 && a('ongive') >= a('spill') - 1e-6, JSON.stringify(o)); }
});

console.log('1..' + n + '\nall ' + n + ' passed');
