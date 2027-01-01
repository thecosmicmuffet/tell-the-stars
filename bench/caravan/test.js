'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const M = require('./model.js'), D = M.Dissent;
const page = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const prose = page.slice(0, page.indexOf('<script')).replace(/<style>[\s\S]*?<\/style>/, '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
const says = (t) => assert.ok(prose.includes(t), 'the page should say: ' + t);
const pc = (x) => Math.round(100 * x) + '%';
const cache = {};
const B = (o = {}, n = 4000, from = 1, modes) => { const k = JSON.stringify([o, n, from, modes]); return cache[k] || (cache[k] = M.batch(o, n, from, modes)); };
const share = (o, n = 20000, from = 10001) => { const r = B(o, n, from, ['borrow', 'caravan']).modes; return r.caravan.gained / r.borrow.gained; };
let n = 0;
function test(name, fn) { fn(); n++; console.log('ok ' + n + ' - ' + name); }

test('runs repeat, and bad input is refused or brought into range', () => {
  assert.deepEqual(M.batch({}, 200), M.batch({}, 200));
  assert.throws(() => M.normalize({ shape: 'sideways' })); assert.throws(() => M.normalize({ tie: 'knot' }));
  assert.throws(() => M.travel('steal', M.caravan(1, 3, {}), {}));
  assert.equal(M.normalize({ size: 0 }).size, 1); assert.equal(M.normalize({ insight: 'x' }).insight, M.DEFAULTS.insight);
});

test('Guard and Borrow are Sol’s Guard and Borrow, story by story', () => {
  for (const o of [{}, { deadline: 2 }, { deadline: 3 }, { maxLag: 12 }, { maxLag: 5 }, { replyProb: 0.3 }]) {
    for (let seed = 1; seed <= 400; seed++) {
      const g = M.caravan(seed, 1, o);
      for (const m of ['guard', 'borrow']) {
        const a = M.travel(m, g, o), b = D.simulate(m, Object.assign({ seed }, o));
        assert.deepEqual([a.right, a.wrong, a.expired, a.staked, a.unused, a.late], [b.right, b.wrong, b.expired, b.careMissed, b.remaining, b.late], m + ' ' + seed + JSON.stringify(o));
      }
    }
  }
});

test('every outcome and every unit is accounted for', () => {
  const settings = [{}, { shape: 'early', size: 7 }, { shape: 'late', pledge: 1 }, { tie: 'predecessor' }, { tie: 'road', size: 4 }, { tie: 'fate' }, { deadline: 2 }, { pledge: 0 }, { maxLag: 4 }];
  for (const o of settings) {
    const p = M.normalize(o);
    for (let i = 0; i < 60; i++) {
      const g = M.caravan(1 + i * p.size, p.size, p);
      for (const m of M.MODES) {
        const r = M.travel(m, g, p, true);
        assert.equal(r.right + r.wrong + r.expired, p.size);
        let asked = 0, held = 0;
        for (const t of r.travellers) {
          asked += t.dis ? 1 : 0; held += t.held;
          assert.equal(t.paid.length, t.held); assert.ok(t.held <= 4 && t.deadline <= M.H);
          assert.ok(t.staked <= (t.limit || 0));
          if (t.gave) assert.ok(t.gave <= p.pledge && t.drew === 0 && t.staked === 0);
          if (t.won) assert.ok(t.arr <= t.deadline);
          // Own spare goes first, then the caravan, then care.
          const rank = t.paid.map(x => ['own', 'store', 'care'].indexOf(x));
          assert.deepEqual(rank, rank.slice().sort());
        }
        assert.equal(r.unused + asked + held - r.staked, p.size * 2);
        assert.equal(r.pledged - r.drawn, r.store);
        if (m === 'guard' || m === 'caravan') assert.equal(r.staked, 0);
        if (m === 'grant' || m === 'both') assert.equal(r.unwanted + r.forgone, 0);
        if (m !== 'caravan' && m !== 'both') assert.equal(r.drawn + r.pledged, 0);
      }
    }
  }
});

test('the odds people are told match what happens', () => {
  for (const shape of Object.keys(M.SHAPES)) {
    const T = M.terms(M.hazards({ shape })), W = M.wager({ shape }, 20000, 50001);
    W.forEach((w, k) => { assert.ok(Math.abs(w.won / w.attempts - T[k].win) < 0.025, shape); assert.ok(Math.abs(w.spent / w.attempts - T[k].cost) < 0.05, shape); });
  }
  assert.equal(M.choose(1000, [0.1, 0.1, 0]), 2); assert.equal(M.choose(5, [0.1, 0.1]), 0); assert.equal(M.choose(10, [0.1]), 0);
});

test('the wager on Sol’s road', () => {
  const b = B().modes.borrow, W = M.wager({}), T = M.terms(M.hazards({}));
  assert.deepEqual([b.attempts, b.gained, b.failed, b.failedDays, b.staked], [869, 325, 544, 1632, 2309]);
  assert.equal(b.failedDays, 3 * b.failed);
  assert.deepEqual([W[2].attempts, W[2].won, W[2].spent, W[2].lost], [869, 325, 2309, 1632]);
  says('For 869 of them'); says('reaches into the reserve 869 times. A reply comes in time for 325. The other 544 each lose all three days');
  says('a ' + pc(T[2].win) + ' chance of hearing back, at about ' + T[2].price.toFixed(1) + ' days');
});

test('all or nothing when replies are even, limits in between when they come early', () => {
  const g = B().grants, h = M.hazards({}).map(pc);
  assert.deepEqual(g, [1493, 0, 0, 2507]); says('1,493 allow none and 2,507 allow three');
  says(h[0] + ', then ' + h[1] + ', then ' + h[2]);
  const hz = M.hazards({}); let shy = 0;
  for (let i = 0; i < 400; i++) for (const m of M.caravan(1 + i * 10, 10, {}).people) if (M.choose(m.worth, hz) === 3 && M.choose(m.worth, [hz[0]]) === 0) shy++;
  assert.equal(shy, 321); says('321 of those who allow three');
  const e = B({ shape: 'early' }).grants, eh = M.hazards({ shape: 'early' }).map(pc);
  assert.equal(e[1] + e[2], 889); says('from ' + eh[0] + ' to ' + eh[2] + '. Then 889 people');
  for (const typical of [4, 7, 12, 20]) for (const replyProb of [0.4, 0.65, 0.9]) { const x = M.batch({ typical, replyProb }, 500, 1, []).grants; assert.equal(x[1] + x[2], 0); }
});

test('a guess follows the crowd', () => {
  const r = B().modes, lo = B({ typical: 6 }).modes;
  assert.deepEqual([r.guess.unwanted, r.guess.overruled, r.guess.forgone], [460, 174, 0]); says('spends 460 care days that 174 people would have kept');
  assert.deepEqual([lo.guess.unwanted, lo.guess.forgone], [0, 79]); says('forgoes 79 right decisions');
  assert.equal(r.guard.forgone, 224); assert.equal(r.guard.forgone, r.grant.gained); says('224 right decisions go by');
  assert.deepEqual(B({ insight: 1 }, 1000).modes.guess, B({ insight: 1 }, 1000).modes.grant);
  assert.equal(r.grant.faced, 869); says('so that 869 answers get used');
});

test('the idle units outnumber the missing care', () => {
  const d = D.batch({}).modes, r = B().modes;
  assert.equal(d.guard.spent, 42505); assert.equal(d.borrow.spent, 42505); says('42,505 units');
  assert.equal(r.guard.unused, 5495); assert.equal(r.borrow.unused, 5495); says('both leave 5,495 unspent');
  assert.equal(4000 - d.guard.disagreements, 2461); says('the 2,461 people'); assert.ok(2 * 2461 > 5495 / 2 && 2309 < 5495 / 2);
  assert.equal(r.caravan.gained, 297); says('people get 297 of Borrow’s 325');
  const at = (size) => B({ size }, 4000, 1, ['caravan']).modes.caravan.gained;
  says('In pairs they get ' + at(2) + ', in fives ' + at(5) + ', in twenties ' + at(20));
  says('tens get ' + B({ pledge: 1 }, 4000, 1, ['caravan']).modes.caravan.gained + '.');
  says('reaches ' + r.both.gained + ' for ' + r.both.staked + ' days of care');
  assert.equal(r.guard.wrong, 275); for (const m of M.MODES) assert.equal(r[m].wrong, 275); says('The 275 wrong decisions');
});

test('spare is known before anyone is short, and a caravan of one is Guard', () => {
  for (let i = 0; i < 400; i++) for (const t of M.travel('caravan', M.caravan(1 + i * 10, 10, {}), {}, true).travellers) {
    if (t.dis && t.gave) assert.ok((t.won ? t.arr : t.deadline) <= 4);
    if (t.drew) assert.equal(t.paid[0], 'own');
  }
  const one = B({ size: 1 }, 500).modes; assert.deepEqual(Object.assign({}, one.caravan, { pledged: 0, short: 0 }), one.guard);
  assert.deepEqual(Object.assign({}, one.both, { pledged: 0, short: 0 }), one.grant);
});

test('shared trouble', () => {
  for (const tie of ['predecessor', 'road', 'fate']) {
    const g = M.caravan(77, 10, { tie }).people.map(m => m.w), L = g[0];
    for (const w of g) {
      if (tie !== 'road') assert.equal(w.inherited === w.need, L.inherited === L.need);
      if (tie !== 'predecessor') assert.deepEqual([w.replyAvailable, w.lag], [L.replyAvailable, L.lag]);
      if (tie === 'fate') assert.deepEqual([w.inherited === w.local, w.protectable], [L.inherited === L.local, L.protectable]);
      if (w.copied) assert.equal(w.local, w.inherited);
    }
  }
  says('tens recover ' + pc(share({})) + '.');
  says('they recover ' + pc(share({ tie: 'predecessor' })) + ', and fifties only ' + pc(share({ tie: 'predecessor', size: 50 })));
  says('tens recover ' + pc(share({ tie: 'road' })) + ' and fifties ' + pc(share({ tie: 'road', size: 50 })));
  assert.equal(share({ tie: 'fate' }, 4000, 1), 0);
  // Under one mistaken predecessor the caravan needs more than it has.
  let need = 0, have = 0; const o = { tie: 'predecessor', size: 50 };
  for (let i = 0; i < 200; i++) { const g = M.caravan(10001 + i * 50, 50, o), w = g.people[0].w; if (w.inherited !== w.need) { need += M.travel('borrow', g, o).staked; have += M.travel('caravan', g, o).pledged; } }
  assert.ok(need > have && have > 0);
});

test('who is left out', () => {
  const r = B().modes;
  says('In ' + r.caravan.short + ' of the ' + B().caravans + ' caravans'); says('and ' + (r.borrow.gained - r.caravan.gained) + ' of the right decisions');
});

test('figures quoted in the README and the Gemara', () => {
  const r = B().modes, K = ['right', 'gained', 'staked', 'unwanted', 'forgone', 'drawn'];
  assert.deepEqual(M.MODES.map(m => K.map(k => r[m][k])), [[2649, 0, 0, 0, 224, 0], [2974, 325, 2309, 841, 0, 0], [2924, 275, 1928, 460, 0, 0],
    [2873, 224, 1468, 0, 0, 0], [2946, 297, 0, 0, 25, 2173], [2971, 322, 99, 0, 0, 2173]]);
  assert.deepEqual([r.caravan.gained, r.both.gained, r.both.staked], [297, 322, 99]);
  // Late replies under Guard rebuild Borrow's table.
  let late = 0; const won = [0, 0, 0];
  for (let i = 0; i < 400; i++) for (const s of M.travel('guard', M.caravan(1 + i * 10, 10, {}), {}, true).travellers) {
    if (s.limit === null || s.arr > M.H) continue;
    late++; for (let k = 1; k <= 3; k++) if (s.arr <= 5 + k) won[k - 1]++;
  }
  assert.equal(late, 429); assert.deepEqual(won, M.wager({}).map(w => w.won));
});

function fresh(from, count) {
  const r = B({}, count, from).modes;
  assert.ok(r.caravan.gained > 0.85 * r.borrow.gained && r.both.staked < 0.1 * r.borrow.staked);
  assert.ok(r.guess.unwanted > 0 && r.guard.forgone > 0 && r.borrow.failed > r.borrow.gained);
  assert.ok(r.guard.unused > 2 * r.borrow.staked);
}
test('the pattern holds on fresh travellers', () => { fresh(4001, 4000); fresh(8001, 4000); });
if (process.env.CARAVAN_ROBUST) {
  test('and on a larger block, with other timetables', () => {
    fresh(30001, 10000);
    for (const o of [{ deadline: 3 }, { maxLag: 10 }, { replyProb: 0.5 }, { replyProb: 0.8 }, { shape: 'early' }, { shape: 'late' }]) assert.ok(share(o, 8000, 30001) > 0.75, JSON.stringify(o));
    assert.ok(share({ tie: 'predecessor', size: 50 }, 20000, 40001) < 0.9 && share({ tie: 'road', size: 50 }, 20000, 40001) > 0.9);
  });
}
console.log(n + ' checks passed');
