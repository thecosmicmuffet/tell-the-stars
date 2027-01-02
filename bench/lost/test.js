'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const M = require('./model.js');
const page = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const prose = page.slice(0, page.indexOf('<script')).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
const says = (t) => assert.ok(prose.includes(t), 'the page should say: ' + t);
const cache = {}, E = (o, n, f) => cache[JSON.stringify([o, n, f])] || (cache[JSON.stringify([o, n, f])] = M.ensemble(o, n, f));
const W = (way, more) => E(Object.assign({ way }, more)), at = (e, k, d = 2) => (e[k] / e.runs).toFixed(d).replace(/\B(?=(\d{3})+$)/, ',');
const ways = M.WAYS.map((w) => w.id), robust = !!process.env.LOST_ROBUST, sum = (a) => a.reduce((x, y) => x + y, 0), count = (a, f) => a.filter(f).length;
let n = 0;
function test(name, fn) { fn(); n++; console.log('ok ' + n + ' - ' + name); }

test('a run repeats exactly, and bad input is brought into range or refused', () => {
  assert.deepEqual(M.run({ seed: 9 }, true), M.run({ seed: 9 }, true));
  assert.equal(M.normalize({ tries: 0 }).tries, 1); assert.equal(M.normalize({ gone: 'x' }).gone, M.DEFAULTS.gone); assert.equal(M.normalize({ own: 3 }).own, 1); assert.equal(M.normalize({ hands: 2.4 }).hands, 2); assert.equal(M.normalize({ keep: 1 }).keep, undefined); assert.equal(M.normalize({ keep: false }).keep, false);
  assert.throws(() => M.run({ way: 'guess' })); assert.throws(() => M.ensemble({}, 0)); assert.throws(() => M.ensemble({}, 2, M.MAX_SEED));
});

test('every lost thing, every search and every week of looking is accounted for', () => {
  for (let seed = 1; seed <= (robust ? 2000 : 300); seed++) for (const way of ways) {
    const r = M.run({ way, seed }, true), L = r.log, p = M.DEFAULTS;
    assert.equal(r.lost, L.length); assert.equal(r.lostGone, count(L, (t) => t.gone)); assert.equal(r.back, r.keeper + r.owner + r.turned); assert.equal(r.back + r.out, r.lost - r.lostGone); assert.ok(r.nameless <= r.out);
    assert.equal(r.searches, sum(L.map((t) => t.n))); assert.equal(r.vain, sum(L.map((t) => (t.gone ? t.n : 0)))); assert.ok(r.searches + r.visits <= p.hands * M.WEEKS);
    assert.equal(r.looked, sum(L.map((t) => Math.max(0, t.mine)))); assert.equal(r.lookedVain, sum(L.map((t) => (t.gone ? Math.max(0, t.mine) : 0))));
    for (const t of L) {
      assert.equal(t.seen.length, t.n); assert.ok(!(t.gone && (t.state === 'back' || t.state === 'nameless'))); assert.ok(t.mine <= p.patience); for (const w of t.seen) assert.ok(w >= t.id && (!t.ended || w <= t.ended) && (!t.shut || w <= t.shut));
      assert.ok(way === 'never' || t.n <= (way === 'ask' && t.hunch ? 2 : 1) * p.tries); if (t.mine > 0) assert.ok(t.hunch && t.shut && (way === 'stopped' || way === 'ask')); if (t.by === 'owner') assert.equal(t.ended, t.shut + t.mine);
    }
    if (way === 'quiet') assert.equal(r.unaware, sum(L.map((t) => (!t.shut ? 0 : t.state === 'back' ? t.ended - t.shut : M.WEEKS - t.shut + 1)))); else assert.equal(r.unaware, 0);
    if (way === 'gone') { assert.equal(r.told, count(L, (t) => t.shut)); assert.equal(r.wrong, count(L, (t) => t.shut && !t.gone)); assert.equal(r.visits, r.told); } else assert.equal(r.told, 0);
  }
});

test('by hand: what each rule does with one thing', () => {
  // One thing lost in week 1. The keeper makes one search or visit a week, stops after two, and never finds it. It can be found by its owner.
  const one = (gone, right) => { const g = []; g[1] = { gone, right }; return g; }, o = { hands: 1, tries: 2, find: 0, own: 1, turn: 0, patience: 5 }, r = (way, g, more) => { const x = M.run(Object.assign({ way }, o, more), true, g); return Object.assign(x, { t: x.log[0] }); };
  let x = r('stopped', one(false, true)); assert.deepEqual([x.searches, x.visits, x.t.shut, x.t.ended, x.owner], [2, 1, 3, 4, 1]);
  x = r('stopped', one(false, false)); assert.deepEqual([x.owner, x.looked, x.out], [0, 0, 1]);
  x = r('stopped', one(true, false)); assert.deepEqual([x.looked, x.lookedVain, x.out], [5, 5, 0]);
  x = r('gone', one(false, true)); assert.deepEqual([x.visits, x.told, x.wrong, x.looked, x.out, x.t.name], [1, 1, 1, 0, 1, false]);
  x = r('quiet', one(false, true)); assert.deepEqual([x.visits, x.t.shut, x.unaware], [0, 2, M.WEEKS - 1]);
  x = r('ask', one(false, true)); assert.deepEqual([x.searches, x.visits, x.t.shut, x.t.ended], [4, 2, 6, 7]);
  x = r('ask', one(true, true)); assert.deepEqual([x.searches, x.visits, x.looked, x.t.shut], [2, 1, 0, 3]);
  x = r('never', one(true, true)); assert.deepEqual([x.searches, x.vain, x.visits], [M.WEEKS, M.WEEKS, 0]);
  x = r('never', one(false, true), { find: 1 }); assert.deepEqual([x.keeper, x.t.ended], [1, 1]); x = r('gone', one(false, true), { turn: 1 }); assert.deepEqual([x.turned, x.searches], [1, 0]);
  // Two things. The one looked for least goes first, and a visit goes before either.
  const two = []; two[1] = { gone: true, right: true }; two[2] = { gone: true, right: true }; x = r('gone', two); assert.deepEqual(x.log.map((t) => t.seen), [[1, 3], [2, 5]]); assert.deepEqual(x.log.map((t) => t.shut), [4, 6]);
});

test('what the keeper says changes nothing about what the keeper does', () => {
  for (let seed = 1; seed <= 400; seed++) for (const hands of [1, 2]) {
    const g = M.run({ way: 'gone', seed, hands }), s = M.run({ way: 'stopped', seed, hands }), k = M.run({ way: 'gone', seed, hands, keep: true });
    for (const f of ['searches', 'visits', 'vain', 'keeper']) { assert.equal(g[f], s[f]); assert.equal(g[f], k[f]); } assert.ok(s.back >= k.back && k.back >= g.back); assert.equal(k.back, g.back + g.nameless);
  }
  says('I built in that people believe what they’re told, so the first rule was never going to win on this count'); says('The keeper hasn’t made one more search');
});

test('what gets said', () => {
  assert.deepEqual(ways.map((w) => at(W(w), 'back')), ['15.34', '11.54', '9.25', '14.20', '14.73']); assert.equal(at(W('gone'), 'lost', 0), '31'); assert.equal(((W('gone').lost - W('gone').lostGone) / 1000).toFixed(2), '18.47'); says('About 31 things are lost in each village, and 18.47 of them could be found');
  says('9.25 things get back to the people who lost them'); says('It’s 14.20.');
});

test('two halves of it', () => {
  const f = (way, keep) => at(W(way, { keep }), 'back'); assert.deepEqual([f('gone', false), f('gone', true), f('stopped', false), f('stopped', true)], ['9.25', '11.54', '12.63', '14.20']); assert.equal(at(W('gone'), 'nameless'), '2.29'); says('2.29 things in each village turn up by themselves later on');
  const s = W('stopped'); assert.deepEqual([at(s, 'looked', 0), at(s, 'lookedVain', 0), (s.looked / s.owner).toFixed(0)], ['161', '75', '48']); says('spend 161 weeks looking between them, and 75 of those go on something that was gone all along. It’s about 48 weeks of looking for each thing they find');
  assert.equal(at(W('quiet'), 'unaware', 0), '1,249'); assert.equal(W('quiet').visits, 0); says('spend 1,249 weeks between them thinking somebody is still looking');
});

test('how often it isn’t gone', () => {
  const p = (tries, f) => { const e = E({ way: 'gone', tries, hands: 10 }, 1000, f); return 100 * e.wrong / e.told; }; assert.deepEqual([4, 20, 21].map((t) => p(t).toFixed(1)), ['43.6', '5.1', '4.3']); for (const f of [1, 50001]) assert.ok(p(20, f) > 5 && p(21, f) < 5); says('wrongly to 44 people in a hundred. It takes 21 searches to get that under five');
  const readme = fs.readFileSync(path.join(__dirname, '..', 'README.md'), 'utf8'), d = W('gone'); assert.equal((100 * d.wrong / d.told).toFixed(1), '42.6'); assert.ok(readme.includes('For a keeper with time for ten searches a week, so that every search gets made, saying it\'s gone after four searches is wrong 44 times in a hundred, and it takes 21 searches to bring that under five. At the table\'s two a week it\'s 43 in a hundred after four.'));
  // The same by arithmetic, for a thing that never turns up by itself: 0.6 * 0.85^k against 0.4.
  for (const k of [1, 4, 21]) { const q = 0.6 * Math.pow(0.85, k), e = E({ way: 'gone', tries: k, hands: 10, turn: 0 }, 2000); assert.ok(Math.abs(e.wrong / e.told - q / (q + 0.4)) < 0.012); }
});

test('asking first', () => {
  const g = (w, hands) => at(W(w, { hands }), 'back'); assert.deepEqual([g('stopped', 1), g('ask', 1), g('never', 1), g('never', 2), g('never', 3), g('stopped', 3), g('ask', 3)], ['11.49', '10.93', '11.36', '15.34', '17.27', '14.21', '15.22']); says('14.73 and not 14.20'); says('10.93 against 11.49'); says('there’s time for it: 15.34, for nearly twice the searches');
  const a = W('ask'), s = W('stopped'); assert.equal(((a.searches - s.searches) / 1000).toFixed(0), '33'); assert.equal(((a.visits - s.visits) / 1000).toFixed(0), '6'); says('33 more searches and 6 more visits'); const x = W('never').searches / s.searches; assert.ok(x > 1.8 && x < 2);
});

test('when most of it is gone, and when hunches are worth nothing', () => {
  const e = W('stopped', { gone: 0.8 }); assert.equal(at(e, 'owner'), '1.12'); assert.equal((e.looked / e.owner).toFixed(0), '156'); says('the owners still find 1.12 themselves, and it costs them 156 weeks of looking for each one');
  assert.equal(at(W('stopped', { sense: 0.5 }), 'back'), '13.45'); says('still gives back 13.45');
});

test('the table in bench/README.md is the one the engine gives', () => {
  const readme = fs.readFileSync(path.join(__dirname, '..', 'README.md'), 'utf8');
  for (const w of M.WAYS) { const e = W(w.id), row = '| ' + [w.name, at(e, 'back'), at(e, 'out'), at(e, 'searches', 0), at(e, 'visits', 0), at(e, 'looked', 0), at(e, 'lookedVain', 0), at(e, 'unaware', 0)].join(' | ') + ' |'; assert.ok(readme.includes(row), row); }
});

for (const from of robust ? [50001, 90001, 130001, 170001] : [50001]) test('the main results hold in fresh villages from ' + from, () => {
  const b = (way, more) => E(Object.assign({ way }, more), 1000, from).back; assert.ok(b('never') > b('ask') && b('ask') > b('stopped') && b('stopped') > 1.4 * b('gone') && b('stopped') > b('quiet') && b('quiet') > b('gone')); assert.ok(b('ask', { hands: 1 }) < b('stopped', { hands: 1 }));
});
if (robust) test('over other settings, saying you’ve stopped gives back more than saying it’s gone', () => {
  for (const gone of [0.2, 0.6]) for (const tries of [2, 8]) for (const sense of [0.5, 0.9]) for (const turn of [0, 0.01]) { const o = { gone, tries, sense, turn }, b = (way) => E(Object.assign({ way }, o), 500, 300001).back; assert.ok(b('stopped') > b('gone'), JSON.stringify(o)); }
});

console.log('1..' + n + '\nall ' + n + ' passed');
