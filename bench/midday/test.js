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

const weeks = (fn) => Array.from({ length: M.END }, (_, w) => !!fn(w));
// Agreed for week 8, known in week 4, needed from week 7 through week 17.
const S = (o) => Object.assign({ due: 8, known: 4, from: 7, until: 18, cannot: false, road: true, ahead: false,
  free: weeks(() => 1), welcome: [true, true, true, true] }, o);
const R = (way, o, p) => M.run(Object.assign({ way }, p), true, S(o));
const NONE = weeks(() => 0), NO = [false, false, false, false];

test('runs repeat, and bad input is refused or brought into range', () => {
  assert.deepEqual(M.run({ seed: 9 }, true), M.run({ seed: 9 }, true));
  assert.throws(() => M.run({ way: 'vanish' }));
  assert.throws(() => M.compare({}, 2, M.MAX_SEED)); assert.throws(() => M.compare({}, 0)); assert.throws(() => M.compare({}, 1.5));
  const p = M.normalize({ cannot: 4, road: '', tries: 9, lead: -7 });
  assert.equal(p.cannot, 1); assert.equal(p.road, 0.6); assert.equal(p.tries, 4); assert.equal(p.lead, -1);
  for (let seed = 1; seed <= 300; seed++) {
    const s = M.story({ seed });
    assert.ok(s.due - s.known >= 0 && s.due - s.known <= 5 && s.due - s.from >= 0 && s.due - s.from <= 2);
    assert.ok(s.until - s.due >= 4 && s.until - s.due <= 12 && s.until + p.patience < M.END);
  }
  assert.equal(M.story({ lead: 3, seed: 5 }).due - M.story({ lead: 3, seed: 5 }).known, 3);
});

test('the field looks only with what it has been told', () => {
  const f0 = { week: 5, open: true, next: 5, tried: 0, busy: false };
  assert.ok(M.looks(f0, 2));
  for (const o of [{ open: false }, { busy: true }, { next: 6 }, { tried: 2 }]) assert.ok(!M.looks(Object.assign({}, f0, o), 2));
  // Whether the visitor could have come changes nothing outside the rule that holds them.
  for (const way of M.WAYS) if (way !== 'hold') assert.deepEqual(R(way, { cannot: true, welcome: [false, true] }), R(way, { welcome: [false, true] }));
  // The end of the need is hidden until an offer or a visitor gets there.
  const late = { known: 8, until: 12, free: weeks((w) => w >= 10) };
  assert.equal(R('ask', late).log[10].did, 'offers');
  assert.equal(R('ask', Object.assign({}, late, { until: 11 })).log[10].did, 'offers');
});

test('nobody withdraws: only the weeks before the visit go unmet', () => {
  const a = R('kept');
  assert.deepEqual([a.unmet, a.helped, a.at, a.unaware, a.stranded, a.why], [1, 1, 8, 0, 0, '']);
});

test('saying nothing and telling: only households that can send are heard', () => {
  const a = R('quiet'); // gives up in 10, field hears 11, offer 12, yes 13, visit 14
  assert.deepEqual([a.at, a.unaware, a.stranded, a.unmet], [14, 6, 1, 7]);
  assert.equal(a.log[10].did, 'asks');
  assert.equal(R('quiet', {}, { patience: 3 }).at, 15);
  const b = R('tell'); // told 5, field hears 6, yes 8, visit 9
  assert.deepEqual([b.at, b.unaware, b.stranded], [9, 1, 0]);
  assert.equal(R('tell', { known: 8 }).stranded, 1);
  assert.equal(R('tell', { known: 7 }).stranded, 0);
  for (const way of ['quiet', 'tell']) { const c = R(way, { road: false }); assert.deepEqual([c.unmet, c.helped, c.why], [11, 0, 'unheard']); }
  assert.equal(R('quiet', { road: false }).log[10].did, 'gives up');
});

test('ask first: three weeks from finding to arriving, and never early', () => {
  const a = R('ask', { known: 6 }); // hears 7, yes 9, visit 10
  assert.equal(a.at, 10); assert.equal(a.log[7].did, 'offers');
  assert.equal(R('ask', { known: 6 }, { walk: 0 }).at, 9);
  assert.equal(R('ask', { known: 6 }, { lag: 0 }).at, 9);
  assert.equal(R('ask', { known: 3 }).at, 8);
  const b = R('ask', { welcome: [false, true] }); // no in 7, look again 7, yes 9, visit 10
  assert.deepEqual([b.declined, b.at, b.unasked], [1, 10, 0]);
  const c = R('ask', { welcome: NO });
  assert.deepEqual([c.declined, c.helped, c.why, c.unmet], [2, 0, 'declined', 11]);
  assert.equal(R('ask', { welcome: NO }, { tries: 3 }).declined, 3);
  assert.equal(R('ask', { free: NONE }).why, 'unfound');
  // A refusal that comes back after the need has passed isn't why nobody came.
  const d = R('ask', { known: 8, until: 12, welcome: NO, free: weeks((w) => w >= 10) }, { tries: 1 });
  assert.deepEqual([d.declined, d.why], [1, 'unfound']);
});

test('after the need has passed, an offer closes the search and a visit is idle', () => {
  const a = R('ask', { known: 8, until: 12, free: weeks((w) => w >= 10) }); // yes in 12, visit 13
  assert.deepEqual([a.idle, a.helped, a.unmet, a.why], [1, 0, 5, 'unfound']);
  assert.equal(R('ask', { known: 8, until: 14, free: weeks((w) => w >= 10) }).at, 13);
  assert.equal(R('ask', { known: 8, until: 13, free: weeks((w) => w >= 10) }).idle, 1);
  const b = R('ask', { known: 8, until: 12, free: weeks((w) => w >= 11) });
  assert.deepEqual([b.idle, b.declined, b.log.filter((l) => l.did === 'offers').length], [0, 0, 1]);
  assert.equal(R('send', { known: 8, until: 12, free: weeks((w) => w >= 11) }).idle, 1);
});

test('send someone: one week, and a refusal at the door costs another', () => {
  const a = R('send', { known: 8 });
  assert.deepEqual([a.at, a.unasked, a.refused, a.stranded], [10, 1, 0, 1]);
  const b = R('send', { welcome: [false, true] }); // refused in 8, known in 9, visit 10
  assert.deepEqual([b.at, b.unasked, b.refused, b.declined], [10, 2, 1, 0]);
  const c = R('send', { welcome: NO });
  assert.deepEqual([c.unasked, c.refused, c.why], [2, 2, 'declined']);
});

test('stay until replaced: the visitor comes only if they could and nobody was accepted in time', () => {
  const a = R('hold', { known: 5 }); // hears 6, yes 8: in time
  assert.deepEqual([a.pressed, a.at], [0, 9]);
  const b = R('hold', { known: 6 }); // yes would be 9
  assert.deepEqual([b.pressed, b.at, b.unaware, b.stranded], [1, 8, 1, 0]);
  const c = R('hold', { known: 8 });
  assert.deepEqual([c.pressed, c.at, c.unaware, c.stranded], [1, 8, 0, 0]);
  assert.deepEqual(R('hold', { known: 6, cannot: true }), R('ask', { known: 6, cannot: true }));
  const d = R('hold', { known: 8, road: true, welcome: NO });
  assert.deepEqual([d.pressed, d.declined, d.idle], [1, 0, 0]);
});

test('a second name comes without asking again; without one nothing changes', () => {
  assert.equal(R('ahead', { known: 8, ahead: true, free: NONE }).at, 10);
  assert.equal(R('ahead', { ahead: true, free: NONE }).at, 8);
  assert.deepEqual(R('ahead', { welcome: [false, true] }), R('ask', { welcome: [false, true] }));
});

test('a missed confirmation opens the search, unless the visitor had already confirmed', () => {
  const a = R('quiet', { road: false }, { confirm: 2 }); // noticed 6, yes 8, visit 9
  assert.deepEqual([a.at, a.unaware, a.stranded], [9, 3, 0]);
  assert.equal(R('quiet', { road: false, known: 6 }, { confirm: 2 }).at, 9);
  assert.equal(R('quiet', { road: false, known: 7 }, { confirm: 2 }).why, 'unheard');
  assert.equal(R('kept', {}, { confirm: 2 }).at, 8);
  assert.equal(R('quiet', { road: false, free: NONE }, { confirm: 2 }).unaware, 3); // the field sends word
});

test('on every appointment the counts add up and the built-in limits hold', () => {
  for (let seed = 1; seed <= 400; seed++) {
    const s = M.story({ seed }), r = {};
    for (const w of M.WAYS) {
      r[w] = M.run({ way: w }, false, s);
      assert.equal(r[w].unmet, (r[w].helped ? r[w].at : s.until) - s.from);
      assert.equal(r[w].helped + (r[w].why ? 1 : 0), 1);
      if (w !== 'send') assert.equal(r[w].unasked, 0);
      if (w !== 'hold' || s.cannot) assert.equal(r[w].pressed, 0);
    }
    assert.ok(r.hold.unmet <= r.ask.unmet);
    if (!s.road) assert.equal(r.tell.unmet, r.quiet.unmet);
  }
});

test('the figures on the page', () => {
  const c = C(), w = c.ways;
  const row = (name, a) => assert.ok(body.includes('<th scope="row">' + name + '</th>' + a.map((x) => '<td>' + f(x) + '</td>').join('')), String(name));
  for (const k of M.WAYS) row(M.NAMES[k], ['unmet', 'helped', 'unaware', 'stranded', 'unasked', 'pressed'].map((x) => w[k][x]));
  const L = [0, 1, 2, 3, 4, 5].map((lead) => C({ lead }).ways);
  L.forEach((x, i) => row(i, [x.tell.unmet, x.hold.unmet, x.hold.pressed, x.send.unmet, x.ask.unmet, x.ahead.unmet]));

  const none = C({ road: 0 }).ways.quiet;
  says(f(none.unmet) + ' weeks of need in all, and ' + f(w.kept.unmet));
  says(c.cannot + ' can’t come at all. ' + (1000 - c.cannot) + ' have chosen');
  says((1000 - c.roadless) + ' can send word to the field themselves. ' + c.roadless + ' can’t.');
  assert.equal(M.DEFAULTS.find, 0.4); says('a 40% chance'); assert.equal(M.DEFAULTS.welcome, 0.6); assert.equal(M.DEFAULTS.tries, 2); assert.equal(M.DEFAULTS.patience, 2);
  says(c.ahead + ' households also named');
  let same = 0; for (let seed = 1; seed <= 1000; seed++) { const s = M.story({ seed }); if (s.known === s.due) same++; }
  assert.equal(same, w.tell.stranded); says('The ' + same + ' left waiting');

  says('from ' + f(w.quiet.unmet) + ' to ' + f(w.tell.unmet));
  says('The ' + c.roadless + ' that can’t are left with the same ' + f(w.tell.roadless.unmet));
  assert.equal(w.tell.roadless.unmet, w.quiet.roadless.unmet);
  says(f(w.tell.roadless.unaware) + ' instead of ' + f(w.quiet.roadless.unaware));
  const all = C({ road: 1 }).ways; says(f(all.tell.unmet) + ' weeks, against ' + f(all.ask.unmet));

  // 'kept' is the comparison row and is left out of the ranking, as the page says.
  assert.ok(w.kept.unmet < w.hold.unmet);
  for (const k of M.WAYS) if (k !== 'kept' && k !== 'hold') assert.ok(w.hold.unmet < w[k].unmet, k);
  says('Leaving aside the comparison row, where nobody withdraws and ' + f(w.kept.unmet) + ' weeks go unmet, staying until replaced leaves the fewest unmet weeks at these settings, ' + f(w.hold.unmet)); says('saving of ' + f(w.ask.unmet - w.hold.unmet) + ' weeks comes from ' + w.hold.pressed);
  says('The other ' + (1000 - c.cannot - w.hold.pressed));
  assert.equal(w.hold.cannot.unmet, w.ask.cannot.unmet); says('Their ' + f(w.hold.cannot.unmet));
  const h0 = C({ cannot: 0 }).ways.hold; says(f(h0.unmet) + ' weeks and presses ' + h0.pressed);
  says('it leaves ' + f(C({ cannot: 1 }).ways.hold.unmet));

  says(f(w.send.unmet) + ' weeks against ' + f(w.ask.unmet)); says(f(w.send.unasked) + ' unasked visits, and ' + w.send.refused);
  const gap = L.map((x) => x.ask.unmet - x.send.unmet);
  says('costs ' + f(gap[0])); says('grows to ' + f(gap[2])); assert.equal(Math.max(...gap), gap[2]); says('down to ' + f(gap[5]));
  says('from ' + L[0].hold.pressed + ' to ' + L[5].hold.pressed);
  for (const i of [0, 1, 2]) assert.equal(L[i].hold.pressed, 1000 - c.cannot);
  says('would leave ' + f(C({ walk: 0 }).ways.ask.unmet));
  const q = C({ walk: 0, lead: 5 }).ways; says(f(q.ask.unmet) + ' against ' + f(q.send.unmet));

  says('fall to ' + f(w.ahead.unmet)); assert.equal(w.ahead.pressed, 0);
  says('it is ' + f(C({ ahead: 0.25 }).ways.ahead.unmet) + ', and if three quarters do it is ' + f(C({ ahead: 0.75 }).ways.ahead.unmet));
  // Corrections after the round 13 council. A refusal counts from when the household gave it.
  let twice = 0, lateYes = 0;
  for (let seed = 1; seed <= 1000; seed++) {
    const s = M.story({ seed }), r = M.run({ seed, way: 'ask' }, true, s);
    if (r.helped) continue;
    if (r.log.filter((l) => l.did === 'offers' && l.week + 1 < s.until).filter((l, i) => !s.welcome[i]).length === 2) twice++; else lateYes += r.idle;
  }
  says((1000 - w.ask.helped) + ' households are never helped. ' + twice + ' had'); says('first counted ' + w.ask.refusedAll + ', leaving out ' + (twice - w.ask.refusedAll));
  says('other ' + (1000 - w.ask.helped - twice)); says(lateYes + ' of those');
  const open = [2, 5].map((lead) => { const x = C({ lead, welcome: 1 }).ways; assert.equal(x.ask.declined, 0); return x.ask.unmet - x.send.unmet; });
  says('from ' + f(open[0]) + ' to ' + f(open[1]));
  says('leaves ' + f(C({ confirm: 2, late: 1 }).ways.quiet.unmet) + '.');
  says('helps only ' + C({ tries: 4 }).ways.ask.helped + ' instead of ' + w.ask.helped);
  says(C({ find: 1, tries: 4 }).ways.ask.helped + ' are helped');
  says('from ' + f(w.quiet.unmet) + ' to ' + f(C({ confirm: 2 }).ways.quiet.unmet));
  says('leaving ' + f(C({ confirm: 5 }).ways.quiet.unmet)); says('leaves ' + f(C({ confirm: 1 }).ways.quiet.unmet));
  says(w.ask.idle + ' visits arrive too late, and under sending ' + w.send.idle);
});

function order(from, count) {
  const K = (o) => M.compare(o, count, from).ways, w = from === 1 && count === 1000 ? C().ways : K({});
  const u = (k) => w[k].unmet;
  assert.ok(u('kept') < u('hold') && u('hold') < u('send') && u('send') < u('ask') && u('ask') < u('tell') && u('tell') < u('quiet'));
  assert.ok(u('ahead') < 0.75 * u('ask'));
  assert.equal(w.tell.roadless.unmet, w.quiet.roadless.unmet);
  assert.ok(w.hold.pressed > 0.7 * w.hold.could.runs);
  const a = K({ lead: 2 }), b = K({ lead: 5 });
  assert.ok(b.ask.unmet - b.send.unmet < 0.5 * (a.ask.unmet - a.send.unmet));
  assert.ok(b.hold.pressed < 0.7 * a.hold.pressed && b.ask.unmet < 0.8 * a.ask.unmet);
  assert.ok(K({ tries: 4 }).ask.helped - w.ask.helped < 0.06 * count);
  const c2 = K({ confirm: 2 }).quiet.unmet, c5 = K({ confirm: 5 }).quiet.unmet;
  assert.ok(c2 < 0.85 * u('quiet') && c2 < c5 && c5 < u('quiet'));
}
test('the order of things on the first thousand', () => order(1, 1000));

if (process.env.MIDDAY_ROBUST) {
  test('the same order on appointments not looked at before', () => { order(5001, 1000); order(9001, 1000); order(40001, 4000); });
  test('the findings survive small shifts in the timetable', () => {
    for (const o of [{ lag: 0 }, { lag: 2 }, { walk: 0 }, { walk: 2 }, { patience: 1 }, { patience: 4 }]) {
      const K = (x) => M.compare(Object.assign({}, o, x), 1500, 60001).ways, w = K({});
      assert.ok(w.hold.unmet < w.ask.unmet && w.send.unmet < w.ask.unmet && w.ask.unmet < w.tell.unmet && w.tell.unmet < w.quiet.unmet);
      const a = K({ lead: 1 }), b = K({ lead: 5 });
      assert.ok(b.ask.unmet - b.send.unmet < 0.75 * (a.ask.unmet - a.send.unmet) && b.hold.pressed < a.hold.pressed);
    }
  });
  test('in total, asking first does better with each week of warning', () => {
    let last = Infinity;
    for (let lead = 0; lead <= 5; lead++) { const v = M.compare({ lead }, 2000, 70001).ways.ask.unmet; assert.ok(v < last); last = v; }
  });
  test('the ends of every dial keep the counts whole', () => {
    for (const o of [{ find: 0 }, { find: 1 }, { welcome: 0 }, { welcome: 1 }, { ahead: 1 }, { cannot: 0, confirm: 5 }, { road: 0, patience: 6, lag: 3, walk: 2 }]) {
      const w = M.compare(o, 500, 80001).ways;
      for (const k of M.WAYS) assert.equal(w[k].helped + w[k].unheard + w[k].refusedAll + w[k].unfound, 500);
      assert.ok(w.hold.unmet <= w.ask.unmet);
    }
  });
}
console.log('all ' + n + ' passed');
