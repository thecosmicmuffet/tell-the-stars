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

const weeks = (fn) => Array.from({ length: M.WEEKS }, (_, w) => !!fn(w));
const S = (o) => Object.assign({ kind: 'held', at: 20, road: true, hushed: false, lost: weeks(() => 0), lost2: weeks(() => 0), errand: weeks(() => 1) }, o);
const R = (way, o, p) => M.run(Object.assign({ way }, p), true, S(o));
const KEPT = { kind: 'kept', at: M.NEVER };

test('runs repeat, and bad input is refused or brought into range', () => {
  assert.deepEqual(M.run({ seed: 9 }, true), M.run({ seed: 9 }, true));
  assert.throws(() => M.run({ way: 'shout' }));
  assert.throws(() => M.compare({}, 2, M.MAX_SEED)); assert.throws(() => M.compare({}, 0)); assert.throws(() => M.waits({}, [1], 1.5));
  const p = M.normalize({ held: 4, road: '', term: 1, wait: 99 });
  assert.equal(p.held, 1); assert.equal(p.road, 0.6); assert.equal(p.term, 4); assert.equal(p.wait, 12);
});

test('through the friend: a faithful friend takes one week, an unfaithful one the rest of the year', () => {
  const a = R('through', { kind: 'parted' }), b = R('through', {});
  assert.equal(a.bound, 1); assert.equal(a.log[21].who, 2); assert.equal(a.heardAt, 21);
  assert.equal(b.bound, 32); assert.equal(b.long, 1); assert.equal(b.words, 0);
  assert.equal(R('through', { at: 39 }).long, 0); assert.equal(R('through', { at: 38 }).long, 1);
});

test('another road: lost words are sent again, and no road means no way out', () => {
  const a = R('around', { lost: weeks((w) => w < 23) });
  assert.equal(a.words, 4); assert.equal(a.bound, 4); assert.equal(a.log[24].who, 2);
  assert.equal(R('around', { road: false }).bound, 32);
  assert.equal(R('around', { kind: 'parted' }).words, 0);
});

test('a term: lapses on time, names nobody, and can be taken up again', () => {
  const a = R('term', Object.assign({ road: false }, KEPT));
  assert.equal(a.log[12].who, 1); assert.equal(a.log[13].who, 0); assert.equal(a.lapsed, 39); assert.equal(a.lapseAt, 13); assert.equal(a.soon, 1); assert.equal(a.due, 0);
  const b = R('term', { road: false });
  assert.equal(b.lapsed, 7); assert.equal(b.alone, 32); assert.equal(b.early, 1); assert.equal(b.bound, 0);
  const c = R('term', Object.assign({}, KEPT));
  assert.equal(c.lapsed, 0); assert.equal(c.words, 4); assert.equal(c.log[11].did, 'renewed');
  const d = R('term', Object.assign({ lost2: weeks((w) => w < 15) }, KEPT));
  assert.equal(d.lapsed, 3); assert.equal(d.log[16].who, 1);
  const e = R("term", { at: 12, lost: weeks((w) => w < 14), lost2: weeks((w) => w < 12) });
  assert.equal(e.bound, 1); assert.equal(e.alone, 2); assert.equal(e.log[15].who, 2); assert.equal(e.early, 0); assert.equal(e.due, 1); assert.equal(e.soon, 0);
  assert.equal(R("term", { at: 13, road: false }).due, 1);
  const g = R('term', { at: 5, lost2: weeks((w) => w > 10) });
  assert.equal(g.log[18].who, 2); assert.equal(g.log[19].who, 0); assert.equal(g.soon + g.due, 0);
  const h = R('term', { at: 5, lost2: weeks((w) => w > 10 && w < 25) });
  assert.equal(h.log[26].who, 2);
});

test('a set visit: comes every term, ends a standing once, and fails for someone who cannot speak', () => {
  const a = R('call', { road: false });
  assert.equal(a.calls, 3); assert.equal(a.changed, 1); assert.equal(a.idle, 2); assert.equal(a.bound, 6); assert.equal(a.log[26].who, 2);
  const b = R('call', { road: false, hushed: true });
  assert.equal(b.bound, 32); assert.equal(b.idle, 3);
});

test('renew or be visited: a renewal spares the visit and silence brings one', () => {
  assert.equal(R('either', KEPT).calls, 0);
  const a = R('either', { road: false });
  assert.equal(a.calls, 3); assert.equal(a.bound, 6); assert.equal(a.lapsed + a.alone, 0);
  const b = R('either', { at: 15, lost: weeks(() => 1) });
  assert.equal(b.calls, 1); assert.equal(b.log[24].who, 2);
});

test('in transit: only errands given since the ending are stopped, and only if word comes in time', () => {
  const s = S({ lost: weeks((w) => w < 22) }); // word arrives in week 23
  const t0 = M.transit({ wait: 0 }, s), t1 = M.transit({ wait: 1 }, s), t3 = M.transit({ wait: 3 }, s);
  assert.deepEqual([t0.errands, t0.after, t0.done, t0.stopped, t0.delayed], [23, 3, 3, 0, 0]);
  assert.deepEqual([t1.done, t1.stopped, t1.delayed, t1.waited], [2, 1, 20, 20]);
  assert.deepEqual([t3.done, t3.stopped, t3.delayed, t3.waited], [0, 3, 20, 60]);
  const u = M.transit({ wait: 3 }, S({ road: false }));
  assert.equal(u.unknown, 32); assert.equal(u.stopped, 0);
  assert.equal(M.transit({ wait: 3 }, S({ at: 50, kind: 'parted', lost: weeks(() => 1) })).stopped, 1);
  assert.equal(M.transit({ wait: 3 }, S({ at: 51 })).unknown, 1);
});

test('every week after an ending is held, alone, or with the next friend', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const q = { seed, hushed: 0.3, term: 4 + (seed % 20), lost: (seed % 10) / 10 }, s = M.story(q);
    for (const way of M.WAYS) {
      const r = M.run(Object.assign({ way }, q), true, s);
      const next = r.log.filter((l) => l.who === 2).length, after = s.at < M.WEEKS ? M.WEEKS - s.at : 0;
      assert.equal(r.bound + r.alone + next, after);
      assert.equal(r.calls, r.idle + r.changed); assert.ok(r.changed <= 1);
      if (!s.road || way === 'through') assert.equal(r.words, 0);
      if (way !== 'term') assert.equal(r.lapsed + r.alone, 0);
      if (way === 'call' && !s.hushed) assert.ok(r.bound < q.term);
      if (way === 'term') assert.ok(r.bound <= q.term);
    }
  }
});

test('with no road and no clock the ways agree; with every friend faithful the road is unused', () => {
  const z = C({ road: 0 }).ways; assert.equal(z.through.bound, z.around.bound); assert.equal(z.call.bound, z.either.bound);
  const k = C({ held: 0 }); assert.equal(k.ways.through.bound, k.parted); assert.equal(k.ways.around.words, 0);
  const far = M.compare({ term: 52 }, 300).ways; for (const w of M.WAYS.slice(2)) { assert.equal(far[w].bound, far.around.bound); assert.equal(far[w].words, far.around.words); }
});

test('the figures on the page', () => {
  const o = C(), w = o.ways, cols = ['bound', 'long', 'lapsed', 'alone', 'words', 'calls'];
  for (const k of M.WAYS) assert.ok(body.includes('<th scope="row">' + M.NAMES[k] + '</th>' + cols.map((c) => '<td>' + f(w[k][c]) + '</td>').join('')), k);
  says(o.kept + ' people want'); says(o.parted + ' end it'); says(o.held + ' end it');
  says((1000 - o.roadless) + ' have some second way'); says('The other ' + o.roadless + ' have none, and ' + o.heldRoadless + ' of those');
  says('from ' + f(w.through.bound) + ' to ' + f(w.around.bound) + ' for ' + w.around.words + ' messages');
  says(f(w.around.roadless.bound) + ' belong'); says('only to ' + f(C({ lost: 0.6 }).ways.around.bound));
  const A = C({ road: 1 }).ways; says('would be ' + A.around.bound + ', and adding a term would save ' + (A.around.bound - A.term.bound) + ' of them, while raising the messages sent from ' + A.around.words + ' to ' + f(A.term.words));
  says('fewest weeks held, ' + w.term.bound); says('For ' + w.term.early + ' of the ' + (o.held + o.parted));
  says(f(w.term.lapsed) + ' weeks without a friend who was wanted, ' + f(w.term.roadless.lapsed)); says(f(w.term.alone) + ' more weeks');
  says((w.term.soon + w.term.due) + ' first friends lapse'); says(w.term.soon + ' of those lapses'); says('Only ' + w.term.due + ' come after');
  says(w.term.roaded.soon + ' of ' + (w.term.roaded.soon + w.term.roaded.due) + ' first lapses');
  says(f(w.call.calls) + ' of them and ' + w.call.changed + ' change'); says('to ' + f(w.either.calls) + ', and ' + f(w.either.roadless.calls));
  says('from ' + w.call.bound + ' to ' + f(C({ hushed: 0.5 }).ways.call.bound));
  const L = C({ term: 26 }).ways; assert.equal(L.call.calls, 1000); says('1,000 in all, and ' + f(L.call.bound) + ' weeks held');
  const r = C({ held: 0.05 }); says(r.held + ' people are held and the set visits still number ' + f(r.ways.call.calls));
  says('only ' + C({ held: 0 }).ways.through.bound + ' weeks held');
  const T = M.waits({}, [0, 1, 3]), U = M.waits({ road: 1 }, [0, 1]);
  const row = (name, a) => assert.ok(body.includes('<th scope="row">' + name + '</th>' + a.map((x) => '<td>' + f(x) + '</td>').join('')), name);
  row('Counts on arrival, act at once', [T[0].done, 0, 0, 0, 0]);
  row('Counts when spoken, act at once', [T[0].done, T[0].done, T[0].unknown, 0, 0]);
  row('Counts when spoken, hold 1 week', [T[1].done, T[1].done, T[1].unknown, T[1].stopped, T[1].delayed]);
  row('Counts when spoken, hold 3 weeks', [T[2].done, T[2].done, T[2].unknown, T[2].stopped, T[2].delayed]);
  says(f(T[0].after) + ' of ' + f(T[0].errands)); says('same ' + f(T[0].done) + ' errands'); says(f(T[0].unknown) + ' belong');
  let roadless = 0; for (let seed = 1; seed <= 1000; seed++) { const s = M.story({ seed }); if (s.kind === 'held' && !s.road) roadless += M.transit({}, s).unknown; }
  assert.equal(roadless, T[0].unknown);
  says('stops ' + T[1].stopped + ' of the ' + (T[0].after - T[0].unknown)); says('delays ' + f(T[1].delayed)); says('stop ' + U[1].stopped + ' of ' + U[0].after);
});

function order(from, count) {
  const w = M.compare({}, count, from).ways, A = M.compare({ road: 1 }, count, from).ways, H = M.compare({ hushed: 0.5 }, count, from).ways;
  assert.ok(w.around.bound < 0.6 * w.through.bound && w.around.roadless.bound > 0.75 * w.around.bound);
  assert.ok(w.term.bound < w.call.bound && w.call.bound < w.around.bound && Math.abs(w.either.bound - w.call.bound) < 0.15 * w.call.bound);
  assert.ok(w.term.roadless.lapsed > 0.97 * w.term.lapsed && w.term.lapsed > 10 * w.term.bound);
  assert.ok(w.either.calls < 0.5 * w.call.calls && w.either.roadless.calls > 0.85 * w.either.calls && w.call.idle > 0.95 * w.call.calls);
  assert.ok(A.around.bound - A.term.bound < 0.05 * A.around.bound);
  assert.ok(w.term.soon > 5 * w.term.due && w.term.roaded.soon > 3 * w.term.roaded.due);
  assert.ok(H.call.bound > 1.4 * w.call.bound && H.term.bound === w.term.bound);
  const T = M.waits({}, [0, 1], count, from);
  assert.ok(T[0].unknown > 0.7 * T[0].after && T[1].stopped > 0.75 * (T[0].after - T[0].unknown) && T[1].delayed > 60 * T[1].stopped);
}
test('the order of things on the first thousand', () => order(1, 1000));

if (process.env.RECALL_ROBUST) {
  test('the same order on people not looked at before', () => { order(5001, 1000); order(9001, 1000); order(40001, 5000); });
  test('shorter terms hold people for less time and cost more upkeep', () => {
    let last = null;
    for (const term of [4, 8, 13, 26]) {
      const w = M.compare({ term }, 2000, 60001).ways;
      if (last) { assert.ok(w.call.bound > last.call.bound && w.term.bound > last.term.bound); assert.ok(w.call.calls < last.call.calls && w.term.lapsed < last.term.lapsed); }
      last = w;
    }
  });
  test('the findings survive a small shift in the timetable', () => {
    for (const term of [11, 12, 14, 15]) {
      const w = M.compare({ term }, 1000, 80001).ways;
      assert.ok(w.term.bound < w.call.bound && w.call.bound < w.around.bound);
      assert.ok(w.either.calls < 0.5 * w.call.calls && Math.abs(w.either.bound - w.call.bound) < 0.15 * w.call.bound);
    }
  });
  test('longer waits never stop fewer errands', () => {
    const T = M.waits({ lost: 0.6 }, [0, 1, 2, 4, 8, 12], 2000, 70001);
    for (let i = 1; i < T.length; i++) { assert.ok(T[i].stopped >= T[i - 1].stopped); assert.equal(T[i].stopped + T[i].done, T[i].after); }
  });
}
console.log('all ' + n + ' passed');
