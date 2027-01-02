'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const M = require('./model.js');
const page = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const prose = page.slice(0, page.indexOf('<script')).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
const says = (t) => assert.ok(prose.includes(t), 'the page should say: ' + t);
const cache = {}, E = (o, n, f) => cache[JSON.stringify([o, n, f])] || (cache[JSON.stringify([o, n, f])] = M.ensemble(o, n, f));
const W = (way, more) => E(Object.assign({ way }, more)), at = (e, k) => (e[k] / e.runs).toFixed(2), sum = (a) => a.reduce((x, y) => x + y, 0);
const ways = M.WAYS.map((w) => w.id), robust = !!process.env.SABBATH_ROBUST, near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, a + ' ' + b), count = (a, f) => a.filter(f).length;
let n = 0;
function test(name, fn) { fn(); n++; console.log('ok ' + n + ' - ' + name); }

test('a run repeats exactly, and bad input is brought into range or refused', () => {
  assert.deepEqual(M.run({ seed: 9 }, true), M.run({ seed: 9 }, true));
  assert.equal(M.normalize({ alone: 0 }).alone, 0.5); assert.equal(M.normalize({ wear: 'x' }).wear, M.DEFAULTS.wear); assert.equal(M.normalize({ worn: 3, best: 2 }).best, 3); assert.equal(M.normalize({ open: 9 }).open, M.DEFAULTS.best); assert.equal(M.normalize({ at: 7 }).at, undefined);
  assert.throws(() => M.run({ way: 'guess' })); assert.throws(() => M.ensemble({}, 0)); assert.throws(() => M.ensemble({}, 2, M.MAX_SEED));
});

test('every measure of bread and every year of each person is accounted for', () => {
  for (let seed = 1; seed <= (robust ? 3000 : 400); seed++) for (const way of ways) {
    const r = M.run({ way, seed }, true), L = r.log; let barn = 2;
    for (const d of L) { near(barn + d.got + d.wage, d.ate + d.spilt + d.rotted + d.barn); assert.ok(d.barn >= 0 && d.barn <= 6 + 1e-9 && d.ate <= 2); barn = d.barn; }
    near(r.short, sum(L.map((d) => 2 - d.ate))); near(r.grown + r.hired, sum(L.map((d) => d.ate)) + r.spilt + r.rotted + r.left); assert.equal(r.bare, count(L, (d) => 2 - d.ate > 1e-9));
    for (const i of [0, 1]) { assert.equal(r['laid' + i], count(L, (d) => d.did[i] === 'ill')); assert.equal(r['off' + i], count(L, (d) => d.did[i] === 'rest')); assert.equal(r['laid' + i] + r['work' + i] + r['off' + i], M.YEARS); }
    assert.equal(r.fallow, count(L, (d) => d.did[0] !== 'work' && d.did[1] !== 'work')); near(r.ground, sum(L.map((d) => d.ground)) / M.YEARS);
  }
});

test('the same work tires, and the same rest mends, whoever it is and under every rule', () => {
  const p = M.DEFAULTS;
  for (let seed = 1; seed <= 200; seed++) for (const way of ways) { const L = M.run({ way, seed }, true).log; for (let j = 1; j < L.length; j++) { const a = L[j - 1], b = L[j];
    for (const i of [0, 1]) near(b.tired[i], a.did[i] === 'ill' ? 0 : a.did[i] === 'rest' ? Math.max(0, a.tired[i] - p.mend) : a.tired[i] + 1);
    const hands = count(a.did, (x) => x === 'work'); near(b.ground, hands ? a.ground + p.tire * (p.worn - a.ground) : a.ground + p.heal * (p.best - a.ground)); near(a.got, 2 * a.ground * [0, p.alone, 1][hands] * (a.lean ? p.lean : 1)); near(a.wage, p.hire * count(a.did, (x) => x === 'hire'));
  } }
});

test('nobody can tell the grower from the hand except by who is given the year off', () => {
  const sw = (x) => [x.laid1, x.laid0]; const a = E({ at: [7, 0, 0] }), b = E({ at: [0, 7, 0] }); assert.ok(Math.abs(a.laid0 - b.laid1) < 0.06 * a.laid0 && Math.abs(a.short - b.short) < 0.05 * a.short); assert.equal(sw(W('none')).length, 2);
  // What one of them does changes nothing about when the other falls ill, if the other's own years are the same.
  for (let seed = 1; seed <= 300; seed++) { const x = M.run({ way: 'none', seed }, true).log, y = M.run({ way: 'grower', seed }, true).log; assert.deepEqual(x.map((d) => d.did[1]), y.map((d) => d.did[1])); }
});

test('by hand: no illness, no lean years, no rot', () => {
  const o = { ill: 0, wear: 0, often: 0, rot: 0, tire: 0, heal: 0, open: 1.5, worn: 1, best: 2, cap: 20 }, r = (way, more) => M.run(Object.assign({ way }, o, more), true);
  assert.deepEqual(r('none').log.slice(0, 3).map((d) => d.barn), [3, 4, 5]); near(r('grower').log[6].got, 1.8); near(r('field').log[6].wage, 1); near(r('field').log[6].got, 0); near(r('together').log[6].barn, 6); near(r('together').log[6].wage, 0);
  assert.deepEqual(r('apart').log.slice(0, 7).map((d) => d.did.join()), ['work,work', 'rest,work', 'work,work', 'work,rest', 'work,work', 'work,work', 'hire,hire']); assert.deepEqual([r('together').off0, r('together').off1, r('together').fallow], [8, 8, 8]);
  const g = r('field', { tire: 0.5, heal: 0.5 }).log; near(g[1].ground, 1.25); near(g[7].ground, g[6].ground + 0.5 * (2 - g[6].ground));
});

test('who rests', () => {
  const v = (way) => ['short', 'laid0', 'laid1'].map((k) => at(W(way), k)); assert.deepEqual(v('none'), ['5.61', '6.70', '6.58']); says('the two of them go short by 5.61 measures, and each is laid up for nearly seven years');
  assert.deepEqual(v('grower'), ['7.50', '5.22', '6.58']); says('The grower is laid up less, 5.22 years and not 6.70. The hand is laid up for 6.58, exactly as before'); assert.equal(W('grower').laid1, W('none').laid1); says('they go short by 7.50');
  assert.deepEqual(v('field'), ['1.31', '6.70', '6.58']); says('the best rule here, 1.31'); says('laid up for 6.70 and 6.58'); assert.equal(W('field').laid0, W('none').laid0);
  assert.deepEqual(v('together'), ['3.39', '5.22', '5.12']); says('5.22 and 5.12, and go short by 3.39'); const f = W('field'), t = W('together'); assert.equal(((t.short - f.short) / 1000).toFixed(2), '2.08'); assert.equal(((f.laid0 + f.laid1 - t.laid0 - t.laid1) / 1000).toFixed(2), '2.94'); says('it’s 2.08 measures more hunger, and 2.94 fewer years');
});

test('the same rest, in different years', () => {
  const a = W('apart'), t = W('together'); assert.equal(at(a, 'short'), '5.77'); says('go short by 5.77 and not 3.39'); for (const k of ['off0', 'off1']) assert.ok(Math.abs(a[k] - t[k]) < 0.02 * t[k]); assert.ok(a.hired > 0 && t.hired === 0);
  const all = []; for (let g = 1; g <= 7; g++) for (let h = 1; h <= 7; h++) all.push([E({ at: [g, h, 7] }).short / 1000, g, h]); all.sort((x, y) => x[0] - y[0]); assert.equal(all.length, 49); assert.deepEqual(all[0].slice(1), [7, 7]); assert.equal(all[1][0].toFixed(2), '4.24'); says('I tried all forty-nine ways'); says('The next best leaves 4.24');
  assert.deepEqual([at(W('apart', { hire: 0.8 }), 'short'), at(W('together', { hire: 0.8 }), 'short')], ['3.33', '3.39']); says('3.33 against 3.39'); assert.ok(W('apart', { hire: 1 }).short < t.short); assert.ok(W('apart', { alone: 0.8 }).short < W('together', { alone: 0.8 }).short);
});

test('if one person alone wore the field half as much', () => {
  const b = (way) => at(W(way, { byhand: true }), 'short'); assert.deepEqual(ways.map(b), ['5.14', '6.67', '1.03', '4.41', '2.98']); says('resting apart, 2.98 against 4.41'); assert.equal(M.normalize({ byhand: 1 }).byhand, false);
  const L = M.run({ way: 'grower', byhand: true, seed: 3 }, true).log, p = M.DEFAULTS; for (let j = 1; j < L.length; j++) { const h = count(L[j - 1].did, (x) => x === 'work'), g = L[j - 1].ground; near(L[j].ground, h ? g + p.tire * h / 2 * (p.worn - g) : g + p.heal * (p.best - g)); }
});

test('when nobody needs to rest', () => {
  assert.deepEqual([at(W('none', { worn: 1.2 }), 'short'), at(W('together', { worn: 1.2 }), 'short')], ['2.21', '2.21']); says('never resting does as well for bread as resting together, 2.21 each'); for (const worn of [1.3, 1.5]) { assert.ok(W('none', { worn }).short < W('together', { worn }).short); assert.equal(W('none', { worn }).laid0, W('none').laid0); }
});

test('the table in bench/README.md is the one the engine gives', () => {
  const readme = fs.readFileSync(path.join(__dirname, '..', 'README.md'), 'utf8');
  for (const w of M.WAYS) { const e = W(w.id), row = '| ' + [w.name].concat(['short', 'laid0', 'laid1', 'off0', 'off1', 'hired'].map((k) => at(e, k))).join(' | ') + ' |'; assert.ok(readme.includes(row), row); }
});

for (const from of robust ? [50001, 90001, 130001, 170001] : [50001]) test('the main results hold on fresh farms from ' + from, () => {
  const g = (way) => E({ way }, 1000, from), s = (way) => g(way).short; assert.ok(s('grower') > s('none') && s('none') > s('together') && s('apart') > s('together') && s('together') > s('field'));
  assert.equal(g('grower').laid1, g('none').laid1); assert.equal(g('field').laid1, g('none').laid1); for (const k of ['laid0', 'laid1']) assert.ok(g('together')[k] < 0.85 * g('none')[k]);
});
if (robust) test('over other settings, a rest worked through never helps the hand, and resting in the same year beats resting apart while work elsewhere pays little', () => {
  for (const worn of [0.9, 1.1, 1.3]) for (const wear of [0.01, 0.02, 0.05]) for (const hire of [0, 0.5]) { const o = { worn, wear, hire }, g = (way) => E(Object.assign({ way }, o), 1000, 300001); assert.equal(g('grower').laid1, g('none').laid1); assert.ok(g('together').laid1 < g('none').laid1 && g('together').short < g('apart').short, JSON.stringify(o)); }
});

console.log('1..' + n + '\nall ' + n + ' passed');
