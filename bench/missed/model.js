/* The missed bench. A letter was sent and never came. Who notices, and who asks?

   A door moves only when two people have signed for it. The first signs. A few
   ticks later the second either signs or decides not to. Each writes to the door,
   and any letter can be lost. In a third of the stories nothing is afoot and
   nobody signs at all. The door never sees a signing, only the letters. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.MissedModel = make();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var ASKS = ['nobody', 'door', 'times', 'writer'];
  var WRITTEN = ['yes', 'either'];
  var STORIES = ['signs', 'declines', 'nothing'];
  var DEFAULTS = { asks: 'nobody', written: 'yes', story: 'signs', loss: 0.15, wait: 15, seed: 1 };
  var TICKS = 90, FIRST_MAX = 10, GAP_MAX = 6, ROAD_MAX = 7, FIELDS = 2000;

  // The shared unbiased hash of the other benches.
  function keyed(seed, tick, event) {
    var h = (seed | 0) ^ Math.imul((tick + 1) | 0, 0x9e3779b1) ^ Math.imul((event + 1) | 0, 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d); h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  function normalize(input) {
    var p = Object.assign({}, DEFAULTS, input || {});
    if (ASKS.indexOf(p.asks) < 0) throw new Error('unknown asks: ' + p.asks);
    if (WRITTEN.indexOf(p.written) < 0) throw new Error('unknown written: ' + p.written);
    if (STORIES.indexOf(p.story) < 0) throw new Error('unknown story: ' + p.story);
    function num(v, lo, hi, d) { v = v === null || v === '' || !isFinite(Number(v)) ? d : Number(v); return Math.max(lo, Math.min(hi, v)); }
    p.loss = num(p.loss, 0, 0.9, DEFAULTS.loss); p.wait = Math.round(num(p.wait, 5, 40, DEFAULTS.wait)); p.seed = Math.round(num(p.seed, 0, 0x7fffffff, 1));
    return p;
  }

  /* One story.
     asks: nobody  each letter is written once
           door    once the door holds a letter from one of them, it asks the other every `wait` ticks
           times   the door asks everyone it hasn't heard from every `wait` ticks, told or not
           writer  whoever wrote writes again every `wait` ticks until the door's receipt comes
     written: yes     only a signature is ever written
              either  the second writes a no as well, and an ask is always answered */
  function run(input, trace) {
    var p = normalize(input), either = p.written === 'either', letters = [], counts = {}, t;
    var signsAt = p.story === 'nothing' ? Infinity : 1 + Math.floor(keyed(p.seed, 0, 11) * FIRST_MAX);
    var decidesAt = signsAt + 1 + Math.floor(keyed(p.seed, 0, 12) * GAP_MAX);
    var door = { first: null, second: null, since: null }, settled = null, learned = Infinity;
    var pen = { first: { at: null, done: false }, second: { at: null, done: false } };

    // A road is one kind of letter from one person to another. Its nth letter has
    // the same fate under every rule.
    function post(from, to, says) {
      var road = ['first', 'second', 'door'].indexOf(from) * 3 + (to === 'door' ? 0 : to === 'first' ? 1 : 2) + (says === 'receipt' ? 9 : 0);
      var n = counts[road] = (counts[road] || 0) + 1;
      letters.push({ from: from, to: to, says: says, sent: t, comes: t + 1 + Math.floor(keyed(p.seed, n, 100 + road) * ROAD_MAX), lost: keyed(p.seed, n, 200 + road) < p.loss });
    }
    function stands(who) {
      if (who === 'first') return t >= signsAt ? 'yes' : 'nothing';
      return t >= decidesAt ? (p.story === 'signs' ? 'yes' : 'no') : 'nothing';
    }
    function write(who) {
      var s = stands(who); if (s !== 'yes' && !either) return;
      post(who, 'door', s); if (s !== 'nothing') pen[who].at = t;
    }

    for (t = 1; t <= TICKS; t++) {
      for (var i = 0; i < letters.length; i++) {
        var m = letters[i]; if (m.lost || m.comes !== t) continue;
        if (m.to !== 'door') { if (m.says === 'receipt') pen[m.to].done = true; else write(m.to); continue; }
        if (m.says === 'nothing') continue;
        if (!door[m.from]) { door[m.from] = m.says; door[m.from + 'At'] = t; if (door.since === null) door.since = t; }
        if (p.asks === 'writer') post('door', m.from, 'receipt');
      }
      if (t === signsAt) write('first');
      if (t === decidesAt) write('second');
      if (!settled) {
        settled = door.second === 'no' ? 'no' : door.first && door.second ? 'yes' : null;
        if (settled) learned = t;
      }
      if (p.asks === 'door' && !settled && door.since !== null && t > door.since && (t - door.since) % p.wait === 0) post('door', door.first ? 'second' : 'first', 'ask');
      if (p.asks === 'times' && !settled && t % p.wait === 0) { if (!door.first) post('door', 'first', 'ask'); if (!door.second) post('door', 'second', 'ask'); }
      if (p.asks === 'writer') ['first', 'second'].forEach(function (w) { if (pen[w].at !== null && !pen[w].done && t - pen[w].at === p.wait) write(w); });
    }
    var out = { story: p.story, signsAt: signsAt, decidesAt: decidesAt, learned: learned, settled: settled, letters: letters.length,
      // what the door has at the end: the truth, one letter, or nothing at all
      holds: settled ? 'answer' : door.first || door.second ? 'one' : 'none',
      late: p.story === 'signs' ? Math.min(learned, TICKS) - decidesAt : 0 };
    if (trace) { out.post = letters; out.door = door; }
    return out;
  }

  // Averages over many seeds of one story.
  function ensemble(input, count, first) {
    var p = normalize(input), n = count || FIELDS, e = { n: n, answer: 0, one: 0, none: 0, late: 0, letters: 0 };
    for (var i = 0; i < n; i++) {
      var r = run(Object.assign({}, p, { seed: (first === undefined ? 1 : first) + i }));
      e[r.holds] += 1 / n; e.late += r.late / n; e.letters += r.letters / n;
    }
    return e;
  }

  /* The door holds the first signature and has asked the second `asked` times, and
     nothing has come. Signings and refusals are equally common. How many of
     those silences follow a signing? Each ask has had time to be answered. */
  function silence(written, asked, count, first) {
    var n = count || FIELDS, out = { silent: 0, signed: 0 };
    ['signs', 'declines'].forEach(function (story) {
      for (var i = 0; i < n; i++) {
        var d = run({ asks: 'door', written: written, story: story, seed: (first === undefined ? 1 : first) + i }, true).door;
        if (d.firstAt === undefined || d.firstAt !== d.since || d.secondAt < d.since + DEFAULTS.wait * (asked + 1)) continue;
        out.silent++; if (story === 'signs') out.signed++;
      }
    });
    out.share = out.signed / out.silent; return out;
  }

  return { ASKS: ASKS, WRITTEN: WRITTEN, STORIES: STORIES, DEFAULTS: DEFAULTS, TICKS: TICKS, ROAD_MAX: ROAD_MAX, FIELDS: FIELDS,
    keyed: keyed, normalize: normalize, run: run, ensemble: ensemble, silence: silence };
}));
