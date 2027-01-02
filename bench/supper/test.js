'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const M = require('./model.js');
const page = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const body = page.slice(0, page.indexOf('<script'));
const prose = body.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
const says = (t) => assert.ok(prose.includes(t), 'the page should say: ' + t);
const f = (n) => n.toLocaleString('en-US');
const cache = {}, C = (o) => cache[JSON.stringify(o || {})] || (cache[JSON.stringify(o || {})] = M.compare(o || {}));
let n = 0;
function test(name, fn) { fn(); n++; console.log('ok ' + n + ' - ' + name); }

// Cooking starts on day 6. A second question goes on day 4, arrives on 5, and its answer is back on 6.
const O = (o) => Object.assign({ drop: false, cannot: false, known: 3, tells: false, answers: true, n: 0.99, shy: false }, o);
const D = (o) => O(Object.assign({ drop: true }, o));
const R = (way, list, p, unsettled) => M.run(Object.assign({ way }, p), true, { unsettled: !!unsettled, list: [].concat(list) });
const what = (way, o, p) => R(way, o, p).log[0].what;

test('runs repeat, and bad input is refused or brought into range', () => {
  assert.deepEqual(M.run({ seed: 9 }, true), M.run({ seed: 9 }, true));
  assert.throws(() => M.run({ way: 'sulk' }));
  assert.throws(() => M.compare({}, 2, M.MAX_SEED)); assert.throws(() => M.compare({}, 0)); assert.throws(() => M.compare({}, 1.5));
  const p = M.normalize({ tells: 4, answers: '', prep: 9, put: -2 });
  assert.deepEqual([p.tells, p.answers, p.prep, p.put], [1, 0.85, 4, 0]);
  let u = 0, drops = 0, all = 0;
  for (let seed = 1; seed <= 500; seed++) {
    const s = M.story({ seed }); assert.equal(s.list.length, 24); if (s.unsettled) u++;
    for (const o of s.list) { assert.ok(o.known >= 1 && o.known <= 8); if (s.unsettled) { all++; if (o.drop) drops++; } }
  }
  assert.ok(u > 160 && u < 240 && Math.abs(drops / all - 0.4) < 0.03);
});

test('the question is sent just in time for its answer', () => {
  assert.deepEqual(M.days(M.normalize({})), { cook: 6, ask: 4, reach: 5, back: 6 });
  for (let prep = 1; prep <= 4; prep++) for (let lag = 0; lag <= 2; lag++) {
    const d = M.days(M.normalize({ prep, lag }));
    assert.equal(d.cook, 8 - prep); assert.equal(d.back, d.cook); assert.equal(d.reach - d.ask, lag);
  }
});

test('word counts if it arrives by cooking day, and not after', () => {
  assert.equal(what('trust', O()), 'shared');
  assert.equal(what('trust', D()), 'wasted');
  assert.equal(what('trust', D({ tells: true, known: 5 })), 'spared');
  assert.equal(what('trust', D({ tells: true, known: 6 })), 'wasted');
  assert.equal(what('trust', D({ tells: true, known: 6 }), { lag: 0 }), 'spared');
  assert.equal(what('trust', D({ tells: true, known: 5 }), { prep: 3 }), 'wasted');
});

test('a guest answers with what they know when the question reaches them', () => {
  for (const w of ['remind', 'confirm']) {
    assert.equal(what(w, D({ known: 5 })), 'spared');
    assert.equal(what(w, D({ known: 6 })), 'wasted');
    assert.equal(R(w, D({ tells: true, known: 3 })).asked, 0);
    assert.equal(R(w, D({ tells: true, known: 4 })).asked, 1);
    assert.equal(what(w, O()), 'shared');
  }
});

test('silence keeps the first yes under one rule and cancels it under the other', () => {
  assert.equal(what('remind', O({ answers: false })), 'shared');
  assert.equal(what('confirm', O({ answers: false })), 'bare');
  assert.equal(what('remind', D({ answers: false })), 'wasted');
  assert.equal(what('confirm', D({ answers: false })), 'spared');
  assert.equal(what('confirm', D({ answers: false, tells: true, known: 5 })), 'spared');
  assert.equal(R('trust', O({ answers: false })).asked, 0);
});

test('a neighbor is offered the place, and later offers are harder', () => {
  const early = (x) => R('onward', D({ tells: true, known: 2, n: x }));
  assert.deepEqual([early(0.6).neighbor, early(0.6).neighborAhead, early(0.6).cooked, early(0.6).offers], [1, 1, 1, 1]);
  assert.deepEqual([early(0.8).spared, early(0.8).cooked, early(0.8).offers], [1, 0, 1]);
  assert.equal(what('onward', D({ tells: true, known: 6, n: 0.4 })), 'neighbor');
  assert.equal(what('onward', D({ tells: true, known: 6, n: 0.6 })), 'wasted');
  assert.equal(what('onward', D({ tells: true, known: 7, n: 0.4 })), 'wasted');
  assert.equal(what('onward', D({ n: 0.2 })), 'neighbor');
  assert.equal(R('onward', D({ n: 0.2 })).neighborAhead, 0);
  assert.equal(R('onward', O({ n: 0 })).offers, 0);
  assert.equal(what('trust', D({ n: 0 })), 'wasted');
  const only = R('onward', D({ tells: true, n: 0 }), { ahead: 0 });
  assert.deepEqual([only.offers, only.spared], [0, 1]);
});

test('the pantry fills, empties and overflows as stated', () => {
  const seq = (w, l, p) => R(w, l, p).log.map((x) => x.what).join(' ');
  assert.equal(seq('trust', [O(), O(), O(), O()]), 'shared short shared shared');
  assert.equal(seq('trust', [O(), O(), O()], { put: 2 }), 'shared short shared');
  assert.equal(seq('trust', [O(), O(), O()], { put: 4 }), 'shared shared shared');
  const idle = Array(9).fill(D({ tells: true }));
  assert.equal(R('trust', idle).left, 3);
  assert.equal(R('trust', [O(), O()], { put: 0 }).left, 0);
  // A supper cooked for a substitute is one the guest doesn't get later.
  assert.equal(seq('onward', [D({ tells: true, n: 0 }), O()]), 'neighbor short');
  assert.equal(seq('trust', [D({ tells: true, n: 0 }), O()]), 'spared shared');
});

test('holding reaches only guests who could come and were not heard in time', () => {
  assert.equal(R('bind', D()).pressed, 1); assert.equal(what('bind', D()), 'shared');
  assert.equal(what('bind', D({ cannot: true })), 'wasted');
  assert.equal(what('bind', D({ tells: true })), 'spared');
  assert.equal(R('bind', O()).pressed, 0);
});

test('a charge refills the pantry and falls on anyone who drops out late', () => {
  const r = R('charge', [D({ cannot: true }), O()]);
  assert.deepEqual([r.charged, r.chargedCannot, r.shared], [1, 1, 1]);
  assert.equal(R('charge', D()).chargedCannot, 0);
  assert.equal(R('charge', D({ tells: true })).charged, 0);
  assert.equal(R('charge', O({ shy: true }), {}, true).shy, 1);
  assert.equal(R('charge', O({ shy: true }), {}, false).shy, 0);
  assert.equal(R('trust', O({ shy: true }), {}, true).shy, 0);
  assert.equal(R('charge', O({ shy: true }), { deterAll: 1 }, false).shy, 1);
  assert.equal(R('charge', O(), { deterAll: 1 }, false).shy, 0);
});

function whole(c, count) {
  for (const w of M.WAYS) {
    const e = c[w];
    assert.equal(e.short + e.shy + e.cooked + e.spared + e.bare, count * 24, w);
    assert.equal(e.shared + e.neighbor + e.wasted, e.cooked, w);
    assert.equal(e.settled.shared + e.unsettled.shared, e.shared);
    if (w !== 'confirm') assert.equal(e.bare, 0);
    if (w !== 'bind') assert.equal(e.pressed, 0);
    if (w !== 'charge') assert.equal(e.charged + e.shy, 0);
    if (w !== 'onward') assert.equal(e.neighbor + e.offers, 0);
    if (w !== 'remind' && w !== 'confirm') assert.equal(e.asked, 0);
  }
  assert.equal(c.bind.shared - c.trust.shared, c.bind.pressed);
  assert.equal(c.charge.charged, c.charge.wasted);
  assert.ok(c.onward.neighborAhead <= c.onward.neighbor && c.onward.neighbor <= c.onward.offers);
}

test('the counts add up, and the built-in limits hold', () => {
  whole(C(), 1000);
  const full = C({ put: 4 });
  whole(full, 1000);
  for (const w of M.WAYS) assert.equal(full[w].short, 0);
  assert.equal(full.remind.shared, full.trust.shared); assert.equal(full.onward.shared, full.trust.shared);
  assert.equal(full.trust.shared - full.confirm.shared, full.confirm.bare);
  const pick = (e) => M.FIELDS.map((k) => e[k]);
  const all = C({ answers: 1 }); assert.deepEqual(pick(all.confirm), pick(all.remind));
  const told = C({ tells: 1 }); assert.equal(told.remind.shared, told.trust.shared); assert.equal(told.remind.wasted, told.trust.wasted);
  const free = C({ put: 4, deter: 0 }); assert.equal(free.charge.shared, free.trust.shared);
  // Whether a guest could have come is invisible to every rule but holding.
  for (const w of M.WAYS) if (w !== 'bind' && w !== 'charge') assert.deepEqual(R(w, D({ cannot: true })), R(w, D()));
});

test('every figure on the page comes from the engine', () => {
  const c = C(), cols = ['shared', 'neighbor', 'wasted', 'short', 'bare', 'pressed', 'charged'];
  const row = (w, xs) => assert.ok(body.includes('<tr><th scope="row">' + M.NAMES[w] + '</th>' + xs.map((x) => '<td>' + f(x) + '</td>').join('') + '</tr>'), w);
  const P = [4, 3, 2, 1].map((put) => C(put === 3 ? {} : { put }));
  for (const w of M.WAYS) { row(w, cols.map((k) => c[w][k])); row(w, P.map((x) => x[w].shared)); assert.ok(body.includes('<dt>' + M.NAMES[w] + '</dt>')); }
  const d = M.DEFAULTS;
  assert.deepEqual([d.put, d.miss, d.missMore, d.cannot, d.tells, d.answers, d.prep, d.lag, d.ahead, d.between, d.after, d.deter, M.CAP], [3, 0.1, 0.4, 0.5, 0.5, 0.85, 2, 1, 0.7, 0.5, 0.25, 0.3, 12]);
  says(c.trust.settled.runs + ' guests have settled'); says(c.trust.unsettled.runs + ' have unsettled');

  const [full, , half] = P;
  says('drop out ' + f(full.trust.wasted + full.trust.spared) + ' times'); says('wastes ' + f(full.trust.wasted));
  says(f(C({ put: 4, tells: 1 }).trust.wasted) + ' would still');
  let late = 0; for (let seed = 1; seed <= 1000; seed++) for (const o of M.story({ seed }).list) if (o.drop && o.known > 6) late++;
  assert.equal(C({ put: 4, tells: 1, lag: 0 }).trust.wasted, late); says(f(late) + ' would be');

  const gain = c.remind.shared - c.trust.shared;
  says('gives ' + f(c.remind.shared) + ' shared suppers instead of ' + f(c.trust.shared));
  says(f(c.remind.asked) + ' questions to gain ' + f(gain) + ' suppers, about ' + Math.round(c.remind.asked / gain));
  says(f(c.confirm.wasted) + ' against ' + f(c.remind.wasted)); says('leaves ' + f(c.confirm.shared)); says(f(c.confirm.bare) + ' times');
  const hi = C({ answers: 0.95 }); assert.ok(hi.confirm.shared > hi.trust.shared); says('would give ' + f(hi.confirm.shared));

  says('gives ' + f(half.confirm.shared) + ' against ' + f(half.trust.shared)); says(f(half.confirm.bare) + ' times');
  assert.ok(half.confirm.shared / half.confirm.cooked > half.trust.shared / half.trust.cooked);
  says('gives ' + f(C({ put: 2, answers: 0.6 }).confirm.shared)); says(f(half.remind.shared) + ' and ' + f(half.confirm.shared));

  says('feeds ' + f(c.onward.neighbor)); says('costs guests ' + f(c.trust.shared - c.onward.shared));
  says(f(c.trust.unsettled.shared - c.onward.unsettled.shared) + ' of them');
  const only = C({ ahead: 0 }); assert.equal(only.onward.shared, only.trust.shared);
  says(f(only.onward.neighbor) + ' neighbors eat'); says('same ' + f(only.onward.shared));

  says('gives ' + f(c.bind.shared)); says('gain of ' + f(c.bind.pressed));
  says('gives ' + f(c.charge.shared) + '.');
  says('from ' + f(c.trust.settled.shared) + ' to ' + f(c.charge.settled.shared));
  says('from ' + f(c.trust.unsettled.shared) + ' to ' + f(c.charge.unsettled.shared));
  says('the ' + f(c.charge.charged) + ' suppers repaid, ' + f(c.charge.chargedCannot));
  const z = C({ deter: 0 }), both = C({ deterAll: 1 });
  says('settled guests gain ' + f(z.charge.settled.shared - z.trust.settled.shared) + ' and unsettled guests gain ' + f(z.charge.unsettled.shared - z.trust.unsettled.shared));
  says('settled guests lose ' + f(both.trust.settled.shared - both.charge.settled.shared) + ' and unsettled guests lose ' + f(both.trust.unsettled.shared - both.charge.unsettled.shared));
  assert.ok(!prose.includes('shifts suppers'));
  says('would give ' + f(C({ deter: 0 }).charge.shared)); says('gives ' + f(C({ deter: 0.2 }).charge.shared));
  says('gives ' + f(half.charge.shared) + ' against ' + f(half.trust.shared));
  const four = C({ put: 2, deter: 0.4 }), six = C({ put: 2, deter: 0.6 });
  assert.ok(four.charge.shared > four.trust.shared && six.charge.shared < six.trust.shared);
  says('at ' + f(four.charge.shared)); says('at ' + f(six.charge.shared));
  const slow = C({ prep: 4, lag: 2 }); says(f(slow.charge.shared) + ' against ' + f(slow.trust.shared));
});

function order(from, count) {
  const K = (o) => (from === 1 && count === 1000 ? C(o) : M.compare(o, count, from));
  const c = K({}), h = K({ put: 2 }), full = K({ put: 4 });
  whole(c, count); whole(h, count);
  for (const x of [c, h]) {
    assert.ok(x.remind.shared > x.trust.shared && x.remind.wasted < x.trust.wasted);
    assert.ok(x.confirm.wasted < x.remind.wasted);
    assert.ok(x.onward.shared < x.trust.shared && x.onward.neighbor > x.trust.shared - x.onward.shared);
  }
  assert.ok(full.remind.wasted < 0.75 * full.trust.wasted && full.confirm.shared < full.trust.shared);
  assert.ok(c.confirm.shared < c.trust.shared && c.confirm.shared < c.remind.shared);
  assert.ok(h.confirm.shared > h.trust.shared && h.charge.shared > h.trust.shared);
  assert.ok(Math.abs(h.confirm.shared - h.remind.shared) < 0.02 * h.remind.shared);
  assert.ok(c.charge.settled.shared > c.trust.settled.shared && c.charge.unsettled.shared < c.trust.unsettled.shared);
  const z = K({ deter: 0 }); assert.ok(z.charge.shared > z.trust.shared);
  const both = K({ deterAll: 1 });
  for (const g of ['settled', 'unsettled']) assert.ok(z.charge[g].shared > z.trust[g].shared && both.charge[g].shared < both.trust[g].shared);
}
test('the order of things on the first thousand', () => order(1, 1000));

if (process.env.SUPPER_ROBUST) {
  test('the same order on guests not used for the page', () => { order(5001, 1000); order(9001, 1000); order(60001, 3000); });
  test('the findings survive shifts in the timetable', () => {
    for (const o of [{ prep: 1, lag: 0 }, { prep: 1 }, { lag: 2 }, { prep: 4, lag: 0 }, { prep: 4, lag: 2 }]) {
      const c = M.compare(o, 1500, 70001), h = M.compare(Object.assign({ put: 2 }, o), 1500, 70001);
      assert.ok(c.remind.shared > c.trust.shared && c.confirm.shared < c.trust.shared && c.onward.shared < c.trust.shared);
      assert.ok(h.confirm.shared > h.trust.shared && h.charge.shared > h.trust.shared);
    }
  });
  test('more notice never means more waste when food is plentiful', () => {
    let last = Infinity;
    for (const tells of [0, 0.25, 0.5, 0.75, 1]) { const v = M.compare({ put: 4, tells }, 800, 80001).trust.wasted; assert.ok(v < last); last = v; }
  });
  test('the ends of every dial keep the counts whole', () => {
    for (const o of [{ put: 0 }, { put: 1, miss: 1, missMore: 1 }, { miss: 0, missMore: 0 }, { answers: 0 }, { tells: 0, cannot: 1 }, { deter: 1, unsettled: 1 }, { ahead: 1, between: 1, after: 1 }, { cannot: 0, prep: 4, lag: 2 }]) whole(M.compare(o, 300, 90001), 300);
  });
}
console.log('all ' + n + ' passed');
