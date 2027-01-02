'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const M = require('./model.js');
const cache = {}, C = (o) => { const k = JSON.stringify(o || {}); return cache[k] || (cache[k] = M.compare(o || {})); };
const avg = (e, k) => (e[k] / e.runs).toFixed(1);
const whole0 = (e, k) => String(Math.round(e[k] / e.runs));
const pc = (a, b) => (b ? Math.round(100 * a / b) + '%' : '–');
const cells = (e) => [whole0(e, 'without'), whole0(e, 'late'), avg(e, 'helped'), avg(e, 'never'), whole0(e, 'extra'), whole0(e, 'toShed'), whole0(e, 'owed'), whole0(e, 'short')];
const row = (w, e) => '<tr><th scope="row">' + M.NAMES[w] + '</th>' + cells(e).map((x) => '<td>' + x + '</td>').join('') + '</tr>';

const SETS = { apart: { apart: 1 }, one: { spares: 1 }, eight: { spares: 8 }, c1: { cold: 0.1 }, c3: { cold: 0.3 }, e4: { ease: 0.4 },
  o7: { offer: 0.7 }, o9: { offer: 0.9 }, p0: { poor: 0 }, most: { order: 1 }, w26: { watch: 26 }, w104: { watch: 104 }, low0: { low: 0 } };
const SMALL = ['cases', 'poor', 'helped', 'never', 'neverPoor', 'own', 'bought', 'left', 'out', 'outPoor'];
function figures() {
  const F = {};
  const put = (pre, c) => { for (const w of M.WAYS) { const e = c[w];
    for (const k of M.FIELDS) F[pre + w + '.' + k] = SMALL.includes(k) ? avg(e, k) : whole0(e, k);
    F[pre + w + '.each'] = (e.without / e.cases).toFixed(0); } };
  put('', C());
  for (const k in SETS) put(k + '.', C(SETS[k]));
  const c = C();
  F.stuck = pc(c.borrow.outPoor, c.borrow.out); F.neverPoor = pc(c.borrow.neverPoor, c.borrow.never);
  F.gap = String(Math.round((c.borrow.without - c.take.without) / c.take.runs));
  let done = 0, weeks = 0, rich = 0, poorDone = 0, poor = 0;
  for (let seed = 1; seed <= 1000; seed++) for (const x of M.run({ seed, way: 'wait' }, true).log) {
    if (x.c.poor) { poor++; if (x.own) poorDone++; } else { rich++; if (x.own) { done++; weeks += x.done - x.c.at; } }
  }
  F.richDone = pc(done, rich); F.poorDone = pc(poorDone, poor); F.richWeeks = String(Math.round(weeks / done));
  return F;
}

const page = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const body = page.slice(0, page.indexOf('<script'));
const prose = body.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
const says = (t) => assert.ok(prose.includes(t), 'the page should say: ' + t);
let n = 0;
function test(name, fn) { fn(); n++; console.log('ok ' + n + ' - ' + name); }

/* Hand-made villages. Each case is [week it begins, steady weekly income, extras]. Need is 4 and 10 is kept, so income 14 pays 10 a week from week 2. */
function S(list, watch = 20) {
  return { watch, cases: list.map(([at, inc, o]) => Object.assign({ at, poor: false, need: 4, inc: Array.from({ length: watch }, (_, i) => (Array.isArray(inc) ? inc[i] || 0 : inc)), ease: 0.5, cold: 0.5, offer: 0.5 }, o)) };
}
const R = (way, s, p) => M.run(Object.assign({ spares: 1 }, p, { way }), true, s);
const pick = (r, ...k) => k.map((f) => r[f]);

test('runs repeat, and bad input is refused or brought into range', () => {
  assert.deepEqual(M.run({ seed: 9 }, true), M.run({ seed: 9 }, true));
  assert.throws(() => M.run({ way: 'x' })); assert.throws(() => M.compare({}, 0)); assert.throws(() => M.compare({}, 5, M.MAX_SEED)); assert.throws(() => M.compare({}, 2.5));
  const p = M.normalize({ poor: 3, spares: -2, cold: 'x', rate: '', watch: 1, low: 50 });
  assert.deepEqual([p.poor, p.spares, p.cold, p.rate, p.watch, p.low], [1, 0, 0, 0.2, 4, 10]);
});

test('cases are drawn as described', () => {
  let cases = 0, poor = 0, hi = [0, 0], sum = [0, 0], cnt = [0, 0];
  for (let seed = 1; seed <= 300; seed++) for (const c of M.story({ seed }).cases) {
    cases++; if (c.poor) poor++;
    assert.ok(c.at >= 1 && c.at <= 104 && c.inc.length === 52 && c.need === 4);
    const j = c.poor ? 1 : 0; for (const v of c.inc) { hi[j] = Math.max(hi[j], v); sum[j] += v; cnt[j]++; }
  }
  assert.deepEqual(hi, [13, 9]);
  assert.ok(Math.abs(cases / 300 - 20.8) < 0.8 && Math.abs(poor / cases - 0.3) < 0.02);
  assert.ok(Math.abs(sum[0] / cnt[0] - 6.5) < 0.05 && Math.abs(sum[1] / cnt[1] - 4.5) < 0.05);
});

test('waiting, giving and ending the debt', () => {
  const s = S([[1, 14]]); // pays 10 in weeks 2 to 7
  let r = R('wait', s); assert.deepEqual(pick(r, 'without', 'early', 'late', 'spent', 'own', 'helped', 'left'), [6, 6, 0, 60, 1, 0, 0]); assert.equal(r.log[0].done, 7);
  r = R('give', s); assert.deepEqual(pick(r, 'without', 'extra', 'spent', 'paid', 'helped'), [0, 60, 0, 60, 1]);
  r = R('close', s); assert.deepEqual(pick(r, 'without', 'ended', 'paid', 'owed', 'own'), [0, 60, 0, 0, 1]);
  r = R('wait', S([[60, 6, { poor: true }]])); // pays 2 a week from week 6: 30 in all
  assert.deepEqual(pick(r, 'without', 'withoutPoor', 'late', 'idle', 'owed', 'never', 'neverPoor', 'poor'), [20, 20, 20, 30, 30, 1, 1, 1]);
  r = R('wait', S([[1, [0, 2, 9]]])); assert.equal(r.short, 4 + 2 + 15 * 4 + 3);
});

test('taking over, pooling and pressing', () => {
  let r = R('take', S([[1, 14]])); assert.deepEqual(pick(r, 'toShed', 'bought', 'left', 'purse', 'extra'), [60, 1, 1, 0, 0]);
  const two = S([[1, 6], [2, 6]]); // 30 each
  r = R('take', two, { spares: 2 }); assert.deepEqual(pick(r, 'bought', 'purse', 'toShed'), [1, 0, 60]);
  r = R('take', two, { spares: 2, apart: 1 }); assert.deepEqual(pick(r, 'bought', 'purse', 'toShed'), [0, 60, 60]);
  r = R('take', S([[1, 14]]), { apart: 1 }); assert.deepEqual(pick(r, 'bought', 'purse'), [1, 0]);
  // The second case has saved 50 by the time a spare is free in week 7, and hands it over.
  r = R('take', S([[1, 14], [2, 14]])); assert.deepEqual([r.log[1].got, r.toShed, r.bought, r.spent], [7, 120, 2, 0]);
  r = R('close', S([[1, 14], [2, 14]])); assert.deepEqual(pick(r, 'helped', 'ended', 'spent'), [1, 60, 60]);
  r = R('press', S([[1, 14]])); assert.equal(r.log[0].done, 7); assert.equal(R('press', S([[1, 14]]), { low: 0 }).log[0].done, 6);
  assert.equal(R('press', S([[1, [14, 14, 0, 0, 0]]]), { low: 0 }).short, 18 * 4);
  assert.equal(R('take', S([[1, [14, 14, 0, 0, 0]]])).short, 18 * 4 - 10);
});

test('lending, passing on, and payers who stop', () => {
  let r = R('borrow', S([[1, 14], [3, 14]])); assert.deepEqual([r.log[1].got, r.log[1].lost, r.spent, r.left, r.out], [7, 4, 120, 1, 0]);
  r = R('borrow', S([[1, 6, { poor: true }]])); assert.deepEqual(pick(r, 'out', 'outPoor', 'idle', 'own', 'left'), [1, 1, 30, 0, 0]);
  r = R('offer', S([[1, 14], [2, 14, { offer: 0.2 }]]), { spares: 2 }); assert.deepEqual(pick(r, 'extra', 'toShed'), [60, 60]);
  assert.equal(R('take', S([[1, 14]]), { cold: 0.6 }).paid, 0); assert.equal(R('borrow', S([[1, 14]]), { cold: 0.6 }).paid, 60);
  assert.equal(R('offer', S([[1, 14]]), { cold: 0.6, offer: 1 }).paid, 60);
  assert.equal(R('give', S([[1, 14]]), { ease: 0.6 }).paid, 0); assert.equal(R('wait', S([[1, 14]]), { ease: 0.6 }).paid, 60);
  // Order: the first case frees a spare in week 7. Of the two waiting, the later one has been paid more.
  const q = S([[1, 14], [2, 5], [3, 12]]);
  assert.deepEqual(R('borrow', q).log.map((x) => x.got), [1, 7, 0]);
  assert.deepEqual(R('borrow', q, { order: 1 }).log.map((x) => x.got), [1, 11, 7]);
});

function whole(c, p) {
  const spares = M.normalize(p).spares;
  for (const w of M.WAYS) {
    const e = c[w];
    assert.equal(e.paid + e.ended + e.owed, e.cases * 60, w);
    assert.equal(e.spent + e.extra + e.idle + e.toShed, e.paid, w);
    assert.equal(e.bought * 60 + e.purse, e.toShed, w);
    assert.equal(e.early + e.late, e.without, w);
    const stock = w === 'wait' ? 0 : spares * e.runs;
    if (w === 'borrow') assert.equal(e.left + e.out, stock); else { assert.equal(e.left + e.helped, stock + e.bought, w); assert.equal(e.own, e.helped + e.spent / 60, w); }
    assert.ok(e.without <= c.wait.without && e.neverPoor <= e.never && e.never <= e.cases);
  }
  assert.equal(c.wait.helped + c.give.ended + c.take.extra + c.borrow.toShed, 0);
  assert.equal(c.give.without, c.close.without);
  assert.equal(c.close.ended, c.close.helped * 60); assert.equal(c.close.extra, 0);
}
test('the counts agree, and what is built in holds', () => {
  whole(C(), {});
  const c = C();
  for (const w of ['give', 'take', 'offer', 'borrow']) for (const k of ['paid', 'owed', 'short']) assert.equal(c[w][k], c.wait[k]);
  const none = M.compare({ spares: 0 }, 100); for (const w of M.WAYS) assert.deepEqual(none[w], none.wait);
  const all = M.compare({ offer: 1 }, 200); assert.deepEqual(all.offer, all.take);
  assert.deepEqual(M.compare({ offer: 0 }, 200).offer, M.compare({}, 200).give);
  assert.deepEqual(M.compare({ low: 10 }, 200).press, all.take);
  assert.equal(C(SETS.apart).take.without, c.borrow.without); assert.equal(C(SETS.one).take.without, C(SETS.one).borrow.without);
  for (let seed = 1; seed <= 1000; seed++) {
    const s = M.story({ seed }), a = M.run({ way: 'take' }, true, s).log, b = M.run({ way: 'borrow' }, true, s).log;
    a.forEach((x, i) => assert.ok(x.lost <= b[i].lost));
  }
});

const CLAIMS = [["it. That comes to ", "wait.cases", " cases. Each c"], ["res, owners spend ", "wait.without", " weeks without"], ["out a tool, about ", "wait.each", " each. Of the "], ["rs who earn more, ", "richDone", " finish within"], ["n the year, after ", "richWeeks", " weeks on aver"], ["he poorer payers, ", "poorDone", " do. At the en"], ["till waiting hold ", "wait.idle", " between them,"], ["s without down to ", "give.without", ". Nearly all o"], [" second year lose ", "give.late", " weeks, the sa"], [" helped also keep ", "give.extra", " in payments. "], [" a tool. It moves ", "give.extra", " from those fo"], [", and strikes off ", "close.ended", " in all. The s"], ["lent spares serve ", "borrow.helped", " owners and br"], [" weeks without to ", "borrow.without", ". The debt sta"], ["r seldom returns. ", "borrow.out", " of the four e"], ["d up staying out, ", "stuck", " of them in su"], ["em in such cases. ", "borrow.never", " owners never "], [" tool at all, and ", "neverPoor", " of those are "], ["debt, it collects ", "take.toShed", ", buys 13.0 mo"], ["ollects 814, buys ", "take.bought", " more tools an"], [" weeks without to ", "take.without", ". I had expect"], ["weeks without are ", "apart.take.without", ", exactly as w"], ["ules tie again at ", "one.take.without", ". No owner wai"], ["without rise from ", "take.early", " in the first "], ["the first year to ", "take.late", " in the second"], ["aking over leaves ", "p0.take.without", " weeks without"], ["thout and lending ", "p0.borrow.without", ". What a hold "], [" weeks without to ", "press.without", " and raises pa"], ["’ unmet need from ", "take.short", " to 147. Leavi"], ["t need from 85 to ", "press.short", ". Leaving them"], ["ng (low: 0) gives ", "low0.press.without", " weeks without"], ["weeks without and ", "low0.press.short", " unmet. I chos"], ["ter than lending, ", "c1.take.without", " against 407. "], ["ding, 336 against ", "c1.borrow.without", ". If 3 in 10 s"], ["it does worse, at ", "c3.take.without", ". Leaving it t"], ["weeks without are ", "offer.without", ". Seven in 10 "], ["ing them on gives ", "o7.offer.without", ", still behind"], [" Nine in 10 gives ", "o9.offer.without", ". When every o"], ["taking over gives ", "e4.take.without", " weeks without"], ["thout and lending ", "e4.borrow.without", ". Each case st"], ["or 26 weeks gives ", "w26.take.without", " for taking ov"], ["r taking over and ", "w26.borrow.without", " for lending. "], ["r 104 weeks gives ", "w104.take.without", " and 410. Serv"], ["eks gives 192 and ", "w104.borrow.without", ". Serving whoe"], ["er taking over to ", "most.take.without", ", and raises t"], ["oorer payers from ", "take.withoutPoor", " to 103. The s"], ["payers from 92 to ", "most.take.withoutPoor", ". The size of "], ["aking over leaves ", "eight.take.without", " weeks without"], ["thout and lending ", "eight.borrow.without", ". I borrowed t"]];

test('every figure on the page comes from the engine', () => {
  const d = M.DEFAULTS;
  assert.deepEqual([M.PRICE, M.ARRIVE, M.NEED, M.KEEP, d.spares, d.rate, d.poor, d.ease, d.cold, d.offer, d.watch, d.low, d.apart, d.order], [60, 104, 4, 10, 4, 0.2, 0.3, 0, 0, 0.5, 52, 5, 0, 0]);
  for (const w of M.WAYS) { assert.ok(body.includes(row(w, C()[w])), w); assert.ok(body.includes('<dt>' + M.NAMES[w] + '</dt>'), w); }
  const F = figures();
  assert.equal(F['give.late'], F['wait.late']);
  for (const [a, k, b] of CLAIMS) says((a + F[k] + b).trim());
});

function main(c, tag) {
  const W = (w) => c[w].without;
  assert.ok(W('press') < W('take') && W('take') < W('borrow') && W('borrow') < W('offer') && W('offer') < W('give') && W('give') < W('wait'), tag);
  assert.ok(c.press.short > c.take.short && c.press.paid > c.take.paid, tag);
  assert.ok(c.take.late > c.take.early && c.borrow.late > c.borrow.early, tag);
  assert.ok(c.wait.late - c.give.late < 0.05 * c.wait.late, tag);
  assert.ok(c.borrow.outPoor > 0.8 * c.borrow.out && c.borrow.neverPoor > 0.8 * c.borrow.never, tag);
}
function order(from, count) {
  const K = (o) => (from === 1 && count === 1000 ? C(o) : M.compare(o, count, from));
  const c = K({}); whole(c, {}); main(c, 'from ' + from);
  assert.ok(K(SETS.c1).take.without < c.borrow.without); assert.ok(K(SETS.c3).take.without > c.borrow.without);
  assert.ok(K(SETS.o7).offer.without > c.borrow.without); assert.ok(K(SETS.o9).offer.without < c.borrow.without);
  const m = K(SETS.most); assert.ok(m.take.without < c.take.without && m.take.withoutPoor > c.take.withoutPoor);
  for (const k of ['e4', 'p0', 'w26', 'w104', 'eight']) { const e = K(SETS[k]); whole(e, SETS[k]); assert.ok(e.take.without < e.borrow.without, k); }
}
test('the order of things on the first thousand', () => order(1, 1000));

if (process.env.SPARE_ROBUST) {
  test('the same order on villages not used for the page', () => { order(50001, 1000); order(200001, 1000); });
  test('the main findings survive moderate changes', () => {
    for (const o of [{ spares: 3 }, { spares: 5 }, { spares: 6 }, { rate: 0.15 }, { rate: 0.25 }, { rate: 0.3 }, { poor: 0.2 }, { poor: 0.4 }, { watch: 40 }, { watch: 78 }, { low: 3 }, { low: 7 }]) {
      const c = M.compare(o, 300, 70001); whole(c, o); main(c, JSON.stringify(o));
    }
  });
  test('the ends of every dial keep the counts whole', () => {
    const ends = [{ spares: 60 }, { rate: 1 }, { rate: 0 }, { poor: 1 }, { ease: 1 }, { cold: 1 }, { offer: 1, apart: 1 }, { watch: 4 }, { watch: 156 }, { low: 0 }, { order: 1 }, { order: 1, apart: 1, cold: 0.5 }];
    for (const o of ends) whole(M.compare(o, 60, 1), o);
  });
}
console.log('all ' + n + ' passed');
