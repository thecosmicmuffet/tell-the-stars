'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const M = require('./model.js');
const page = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const body = page.slice(0, page.indexOf('<script'));
const prose = body.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
const says = (t) => assert.ok(prose.includes(t), 'the page should say: ' + t);
const cache = {}, C = (o) => { const k = JSON.stringify(o || {}); return cache[k] || (cache[k] = M.compare(o || {})); };
const avg = (e, k, d = 2) => (e[k] / e.runs).toFixed(d);
const near = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-7, (m || '') + ' ' + a + ' != ' + b);
let n = 0;
function test(name, fn) { fn(); n++; console.log('ok ' + n + ' - ' + name); }

// A hand-made person. Learning costs half a measure a year and nothing rots unless a test says so.
const BASE = { early: 0.5, rot: 0, purse: 2, until: 10, lean: 0.5 };
const S = (o, years = 8) => Object.assign({ lean: Array(years).fill(false), field: 1, craft: 1.5, wish: true, learn: 4, start: 0, accepts: false }, o);
const R = (way, s, p) => M.run(Object.assign({}, BASE, p, { way }), true, s);
const path_ = (r) => r.log.map((l) => l.work[0]).join('');

test('runs repeat, and bad input is refused or brought into range', () => {
  assert.deepEqual(M.run({ seed: 9 }, true), M.run({ seed: 9 }, true));
  assert.throws(() => M.run({ way: 'lend' }));
  assert.throws(() => M.compare({}, 2, M.MAX_SEED)); assert.throws(() => M.compare({}, 0)); assert.throws(() => M.compare({}, 1.5));
  const p = M.normalize({ wish: 4, purse: '', until: 99, low: 2, high: 1 });
  assert.deepEqual([p.wish, p.purse, p.until, p.high], [1, 3, 40, 2]);
  let w = 0, lean = 0;
  for (let seed = 1; seed <= 1000; seed++) {
    const s = M.story({ seed }); if (s.wish) w++; lean += s.lean.filter(Boolean).length;
    assert.ok(s.learn >= 2 && s.learn <= 6 && s.field >= 1 && s.field <= 1.5 && s.craft >= 0.9 && s.craft <= 1.7 && s.start < 1);
    const h = M.story({ seed, heed: 1 }); assert.equal(h.wish, s.wish && s.craft >= s.field);
  }
  assert.ok(w > 550 && w < 650 && Math.abs(lean / 40000 - 0.12 / 0.52) < 0.03);
});

test('a person begins only with the cost of learning in view', () => {
  near(M.cost(4, M.normalize(BASE)), 2); near(M.cost(4, M.normalize(Object.assign({ margin: 1 }, BASE))), 3);
  assert.equal(path_(R('none', S({ start: 2 }))), 'llllcccc');
  assert.equal(path_(R('none', S({ start: 1.9 }))), 'ffffffff');
  assert.equal(path_(R('none', S({ start: 2 }), { margin: 0.5 })), 'ffffffff');
  assert.equal(path_(R('none', S({ start: 5, wish: false }))), 'ffffffff');
  assert.equal(path_(R('none', S({ start: 1.5, field: 1.5 }))), 'fllllccc');
});

test('help nobody promised arrives, and changes nobody’s start', () => {
  const s = S({ lean: [true, false, false, false] });
  const r = R('unsaid', s); near(r.given, 0.5); near(r.short, 0); assert.equal(r.began, 0);
  const t = S({ start: 2, lean: [true, false, false, false, false] });
  const u = R('unsaid', t); near(u.given, 0.25); near(u.short, 0);
  near(R('none', t).short, 0.25);
});

test('a promise for field years only pays nothing while learning or in the craft', () => {
  const t = S({ start: 2, learn: 2, craft: 0.5, lean: [true, true, false, false] }, 4);
  const r = R('field', t, { bear: 1 }); assert.equal(path_(r), 'llcc'); near(r.given, 0);
  near(R('field', S({ wish: false, lean: [true] })).given, 0.5);
  assert.equal(R('field', S()).began, 0);
});

test('an open promise is counted on up to its size and its last year', () => {
  const r = R('promise', S()); assert.equal(path_(r), 'llllcccc'); near(r.given, 2); near(r.unused, 0); near(r.short, 0);
  assert.equal(R('promise', S(), { purse: 1.9 }).began, 0);
  assert.equal(R('promise', S(), { until: 4 }).began, 1);
  assert.equal(R('promise', S(), { until: 3 }).began, 0);
  assert.equal(R('promise', S({ start: 0.5 }), { until: 3 }).began, 1);
  assert.equal(R('promise', S(), { purse: 3, margin: 0.5 }).began, 0);
  const late = R('promise', S({ wish: false, lean: [false, true, true] }), { until: 2 });
  near(late.given, 0.5); near(late.late, 0.5); near(late.unused, 1.5);
  const part = R('promise', S({ wish: false, lean: [true, true] }), { until: 1, purse: 0.25 }); near(part.short, 0.75); near(part.late, 0.5);
});

test('grain handed over at the start goes to everyone', () => {
  assert.equal(path_(R('ahead', S())), 'llllcccc');
  const r = R('ahead', S({ wish: false })); near(r.given, 2); near(r.log[0].gift, 2); near(r.left, 2); assert.equal(r.chosen, 8);
});

test('tied grain goes only to those who begin', () => {
  near(R('tied', S({ wish: false })).given, 0);
  const r = R('tied', S({ wish: false, accepts: true })); near(r.given, 2); assert.deepEqual([r.pressed, r.chosen, r.learned], [1, 0, 1]);
  assert.equal(R('ahead', S({ wish: false, accepts: true })).began, 0);
  const w = R('tied', S({ accepts: true })); assert.deepEqual([w.pressed, w.chosen], [0, 8]);
  near(R('tied', S({ learn: 6 })).given, 0);
  const l = R('tied', S({ learn: 6, field: 1.5 })); near(l.log[2].gift, 2); near(l.log[0].gift, 0);
  assert.equal(R('tied', S({ wish: false, accepts: true, start: 3 }), { purse: 0 }).began, 0);
});

test('hunger stops a learner, and can end a craft', () => {
  const v = S({ lean: [false, true, false, false, false, false] }); // the purse runs a quarter short in year 4
  const r = R('promise', v); assert.equal(r.learned, 1); near(r.short, 0.25);
  const w = S({ learn: 5, lean: [true, true, true, false, false, false, false, false, false, false] });
  assert.equal(R('promise', w, { purse: 2.5 }).stopped, 0); // a quarter short is borne
  const x = R('promise', w, { purse: 2.5, bear: 0.2 }); assert.equal(path_(x), 'llllffffff'); assert.deepEqual([x.stopped, x.dropped, x.learned], [1, 4, 0]);
  const again = R('promise', Object.assign({}, w, { field: 2.5, lean: w.lean.concat([false, false]) }), { purse: 2.5, bear: 0.2 });
  assert.equal(path_(again), 'llllfflllllc');
  const t = R('tied', Object.assign({}, w, { field: 2.5, lean: w.lean.concat([false, false]) }), { purse: 2.5, bear: 0.2 }); assert.equal(t.stopped, 1); near(t.given, 2.5);
  const c = S({ start: 2, learn: 2, craft: 0.5 }, 10);
  const b = R('none', c, { back: 2 }); assert.equal(path_(b), 'llccccffff'); assert.deepEqual([b.returned, b.stayed], [1, 0]);
  const k = R('none', c, { back: 0 }); assert.deepEqual([k.returned, k.stayed], [0, 1]);
  const g = S({ start: 2, learn: 2, field: 0.4, craft: 0.5 }, 10); // the craft pays better, so they stay
  assert.deepEqual([R('none', g, { back: 2 }).returned, R('none', g, { back: 2, anyBack: 1 }).returned], [0, 1]);
  assert.equal(R('promise', w, { purse: 2.5, bear: 0.2 }).learned, 0); assert.equal(R('promise', Object.assign({}, w, { learn: 4 }), { purse: 2.5, bear: 0.2 }).learned, 1);
});

test('grain is kept, capped and rots the same in both places', () => {
  const r = R('none', S({ wish: false, start: 2, lean: [false] }), { rot: 0.5 }); near(r.left, 1); near(r.lost, 1);
  const c = R('none', S({ wish: false, field: 3, lean: [false] }), { cap: 1 }); near(c.left, 1); near(c.lost, 1);
  const p = R('unsaid', S({ wish: false, field: 0.5, lean: [false, false] }), { rot: 0.5, purse: 1 }); near(p.given, 0.75);
});

function whole(c, count, purse = 3) {
  for (const w of M.WAYS) {
    const e = c[w];
    assert.equal(e.runs, count); assert.equal(e.wished.runs + e.content.runs, count);
    near(e.eaten + e.short, count * 40, w);
    assert.ok(e.given <= count * purse + 1e-6 && e.late <= e.short + 1e-6);
    if (w !== 'none') near(e.given + e.unused, count * purse);
    assert.equal(e.stayed + e.returned, e.learned); assert.ok(e.learned <= e.began);
    if (w !== 'tied') assert.equal(e.pressed + e.content.began, 0);
  }
  assert.equal(c.none.given, 0); near(c.ahead.given, count * purse);
  for (const k of ['began', 'learned', 'stayed', 'chosen', 'grown']) assert.equal(c.field[k], c.none[k]);
  assert.equal(c.field.worse, 0);
}
test('the books balance and the built-in limits hold', () => {
  whole(C(), 1000);
  for (let seed = 1; seed <= 200; seed++) for (const way of M.WAYS) {
    const s = M.story({ seed }), r = M.run({ seed, way }, false, s);
    near(s.start + r.grown + r.given, r.eaten + r.lost + r.left, way);
  }
  const z = C({ purse: 0 }); for (const w of M.WAYS) for (const k of M.FIELDS) near(z[w][k], z.none[k]);
});

function figures() {
  const c = C(), F = {};
  const put = (k, e) => { F[k + 'L'] = e.learned; F[k + 'S'] = e.stayed; F[k + 'H'] = avg(e, 'short'); F[k + 'G'] = avg(e, 'given'); F[k + 'W'] = e.worse; F[k + 'B'] = e.better; };
  for (const w of M.WAYS) put(w, c[w]);
  F.wished = c.none.wished.runs; F.content = c.none.content.runs;
  F.noneC = avg(c.none.wished, 'chosen', 1); F.promiseC = avg(c.promise.wished, 'chosen', 1);
  F.stayH0 = avg(c.none.content, 'short'); F.stayH1 = avg(c.promise.content, 'short'); F.stayH2 = avg(c.ahead.content, 'short'); F.stayG = avg(c.promise.content, 'given');
  F.tiedC = avg(c.tied, 'chosen', 1); F.aheadC = avg(c.ahead, 'chosen', 1);
  F.pressed = c.tied.pressed; F.returned = c.promise.returned;
  F.tiedNone = c.tied.runs - c.tied.began;
  F.matched = C({ purse: 1.18 }).ahead.learned;
  F.brief = C({ until: 3 }).promise.learned;
  const all = C({ until: 40 }); put('all', all.promise);
  near(all.promise.short, all.ahead.short); assert.equal(all.promise.chosen, all.ahead.chosen); assert.equal(all.promise.learned, all.ahead.learned);
  const m = C({ margin: 1 }); F.mP = m.promise.learned; F.mA = m.ahead.learned;
  const h = C({ heed: 1 }); put('heed', h.promise); F.heedU = avg(h.unsaid, 'short');
  const poor = C({ low: 0.6, high: 1.2 }); put('poor', poor.promise); F.poorN = avg(poor.none, 'short');
  const good = C({ low: 1.4, high: 2 }); put('good', good.promise);
  F.never = avg(C({ back: 0 }).promise, 'short');
  F.four = C({ purse: 4 }).promise.learned;
  let low = 0, quick = [0, 0], slow = [0, 0];
  for (let seed = 1; seed <= 1000; seed++) {
    const s = M.story({ seed }); if (!s.wish) continue;
    const a = M.run({ way: 'none' }, false, s), b = M.run({ way: 'promise' }, false, s);
    if (b.short > a.short + 1e-9 && s.craft < s.field) low++;
    const g = s.learn <= 4 ? quick : s.learn === 6 ? slow : null; if (g) { g[0]++; g[1] += b.learned; }
  }
  let each = 0, last = 0, extra = 0, hurt = 0;
  for (let seed = 1; seed <= 1000; seed++) {
    const s = M.story({ seed }), b = M.run({ way: 'promise' }, true, s);
    each += M.run({ way: 'ahead', purse: b.given }, false, s).learned;
    const l = b.log.filter((x) => x.work === 'learn'); if (b.learned && l[l.length - 1].lack > 0.25 + 1e-9) last++;
    if (!b.returned) { const o = M.run({ way: 'promise', anyBack: 1 }, false, s); if (o.returned) { extra++; if (o.short > b.short + 1e-9) hurt++; } }
  }
  F.each = each; F.last = last; F.extra = extra; F.hurt = hurt; F.old = C({ anyBack: 1 }).promise.returned;
  assert.equal(quick[0], quick[1]);
  F.low = low; F.quick = quick[0]; F.slow = slow[0]; F.slowL = slow[1];
  return F;
}
function row(w, e) {
  return '<tr><th scope="row">' + M.NAMES[w] + '</th>' + [e.learned, e.stayed, avg(e, 'chosen', 1), avg(e, 'given'), avg(e, 'short'), e.worse].map((x) => '<td>' + x + '</td>').join('') + '</tr>';
}

const CLAIMS = [["in advance, ", "each", " learn"], ["That gave ", "old", " returns"], ["and ", "hurt", " of the"], ["of the ", "extra", " extra"], ["Under the promise, ", "last", " of the"], ["of the ", "promiseL", " finish"], ["", "wished", " of them"], ["The other ", "content", " are content"], ["nothing given, ", "noneL", " of the"], ["of the ", "wished", " who want"], ["shortage from ", "noneH", " measures to"], ["measures to ", "unsaidH", " and leaves"], ["learn at ", "unsaidL", ". A promise"], ["work and ", "promiseL", " learn the"], ["it spend ", "promiseC", " years in"], ["up from ", "noneC", ". The grain,"], ["start gets ", "aheadL", ". The promise"], ["paying out ", "promiseG", " measures a"], ["1.18 each, ", "matched", " learn."], ["years lets ", "brief", " learn. One"], ["the same ", "allL", " learn and"], ["short, for ", "allG", " measures each."], ["missing. Then ", "mP", " learn under"], ["promise and ", "mA", " with grain"], ["hunger overall, ", "aheadH", " against "], [" against ", "promiseH", ". For those"], ["promise pays ", "stayG", " measures and"], ["shortage from ", "stayH0", " to "], [" to ", "stayH1", ". Grain in"], ["it to ", "stayH2", "."], ["the promise ", "promiseB", " people go"], ["given, and ", "promiseW", " go more"], ["short. For ", "low", " of those"], ["of those ", "promiseW", ", the craft"], ["field did. ", "returned", " of the"], ["of the ", "promiseL", " who learned"], ["less, only ", "heedW", " go hungrier"], ["falls to ", "heedH", ". If every"], ["and 2, ", "goodW", " go hungrier."], ["rises to ", "poorH", ", above the"], ["above the ", "poorN", " with nothing"], ["and only ", "poorS", " are still"], ["settings is ", "never", "."], ["All ", "quick", " whose craft"], ["Of the ", "slow", " who need"], ["six years, ", "slowL", " do. Six"], ["total to ", "four", "."], ["most learners, ", "tiedL", ". "], [". ", "pressed", " of those"], ["fall from ", "aheadC", " to "], [" to ", "tiedC", ", and "], [", and ", "tiedNone", " people receive"]];

test('every figure on the page comes from the engine', () => {
  const d = M.DEFAULTS;
  assert.deepEqual([M.YEARS, d.purse, d.until, d.field, d.learn, d.early, d.low, d.high, d.heed, d.lean, d.rot, d.cap, d.bear, d.back, d.accept, d.margin],
    [40, 3, 12, 1.25, 4, 0.3, 0.9, 1.7, 0, 0.4, 0.08, 6, 0.25, 4, 0.5, 0]);
  for (const w of M.WAYS) { assert.ok(body.includes(row(w, C()[w])), w); assert.ok(body.includes('<dt>' + M.NAMES[w] + '</dt>'), w); }
  const F = figures();
  for (const [a, k, b] of CLAIMS) says((a + F[k] + b).trim());
  assert.equal(F.promiseG, '1.18'); assert.equal(F.unsaidL, F.noneL);
  assert.ok(Number(F.poorH) > Number(F.poorN) && Number(F.aheadH) < Number(F.promiseH));
});

function order(from, count) {
  const K = (o) => (from === 1 && count === 1000 ? C(o) : M.compare(o, count, from));
  const c = K({}); whole(c, count);
  assert.ok(Math.abs(c.unsaid.learned - c.none.learned) <= count * 0.01);
  assert.ok(c.unsaid.short < c.none.short && c.promise.short < c.none.short);
  assert.ok(c.promise.learned > 1.5 * c.none.learned);
  assert.ok(c.ahead.learned - c.promise.learned < count * 0.03 && c.promise.learned <= c.ahead.learned + count * 0.01);
  assert.ok(c.promise.given < 0.5 * c.ahead.given);
  assert.ok(c.promise.worse > count * 0.05 && c.promise.better > c.promise.worse);
  assert.ok(c.promise.returned > 0.2 * c.promise.learned);
  assert.ok(c.tied.learned > c.ahead.learned && c.tied.chosen < c.ahead.chosen);
  const m = K({ margin: 1 }); assert.ok(m.ahead.learned > m.promise.learned + count * 0.05);
  const h = K({ heed: 1 }); assert.ok(h.promise.worse < c.promise.worse / 2);
  const b = K({ until: 3 }); assert.ok(b.promise.learned < c.promise.learned - count * 0.05);
  const e = K({ purse: 1.2 }); assert.ok(e.ahead.learned < c.promise.learned - count * 0.1);
}
test('the order of things on the first thousand', () => order(1, 1000));

if (process.env.CRAFT_ROBUST) {
  test('the same order on people not used for the page', () => { order(5001, 1000); order(9001, 1000); order(60001, 3000); });
  test('the findings survive moderate changes', () => {
    for (const o of [{ purse: 2.5 }, { purse: 4 }, { until: 8 }, { until: 16 }, { learn: 3 }, { learn: 5 }, { early: 0.2 }, { early: 0.4 }, { rot: 0.05 }, { rot: 0.12 }, { lean: 0.3 }, { lean: 0.5 }, { bear: 0.1 }, { bear: 0.4 }, { back: 2 }, { back: 8 }, { field: 1.15 }, { field: 1.35 }]) {
      const c = M.compare(o, 800, 70001), tag = JSON.stringify(o);
      assert.ok(c.promise.learned > c.unsaid.learned + 60, tag);
      assert.ok(Math.abs(c.ahead.learned - c.promise.learned) < 40, tag);
      assert.ok(c.promise.given < 0.6 * c.ahead.given, tag);
      assert.ok(c.promise.worse > 20, tag);
    }
  });
  test('a larger or longer promise rarely lets fewer people learn', () => {
    for (const [k, xs] of [['purse', [0, 1, 2, 3, 4, 5]], ['until', [0, 2, 4, 8, 16, 40]]]) {
      let last = 0;
      for (const x of xs) { const v = M.compare({ [k]: x }, 600, 80001).promise.learned; assert.ok(v >= last - 3, k + x); last = v; }
    }
  });
  test('the ends of every dial keep the books whole', () => {
    for (const o of [{ until: 0 }, { until: 40 }, { wish: 0 }, { wish: 1 }, { learn: 1 }, { learn: 10 }, { early: 0 }, { early: 1 }, { low: 0, high: 0 }, { rot: 0 }, { rot: 0.5 }, { cap: 1 }, { bear: 0 }, { bear: 1 }, { back: 0 }, { accept: 1 }, { margin: 4 }, { lean: 0 }, { field: 0.5 }]) whole(M.compare(o, 200, 90001), 200);
  });
}
console.log('all ' + n + ' passed');
