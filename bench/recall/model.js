/* The recall bench. Don't hand the friend the only way out.

   One person has named a friend to speak for them at a field, for a year of 52 weeks.
   Sometimes the person wants that to end. The friend may carry the word, or may not.
   The field knows only what has reached it. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('../quiet/model.js'));
  else root.RecallModel = make(root.QuietModel);
}(typeof self !== 'undefined' ? self : this, function (Quiet) {
  'use strict';

  var WEEKS = 52, RUNS = 1000, MAX_SEED = 0x7ffffff, NEVER = 1e9, EARLY = 3, LONG = 13;
  var WAYS = ['through', 'around', 'term', 'call', 'either'];
  var NAMES = { through: 'Through the friend', around: 'Another road', term: 'A term', call: 'A set visit', either: 'Renew, or be visited' };
  var DEFAULTS = { way: 'around', held: 0.2, part: 0.3, road: 0.6, lost: 0.3, term: 13, hushed: 0, errand: 0.5, wait: 1, seed: 1 };
  var keyed = Quiet.keyed;

  function normalize(input) {
    var p = Object.assign({}, DEFAULTS, input || {});
    if (WAYS.indexOf(p.way) < 0) throw new Error('unknown way: ' + p.way);
    function num(k, lo, hi, whole) { var v = p[k] === null || p[k] === '' || !isFinite(Number(p[k])) ? DEFAULTS[k] : Number(p[k]); v = Math.max(lo, Math.min(hi, v)); p[k] = whole ? Math.round(v) : v; }
    ['held', 'part', 'road', 'lost', 'hushed', 'errand'].forEach(function (k) { num(k, 0, 1); });
    num('term', 4, WEEKS, true); num('wait', 0, 12, true); num('seed', 0, MAX_SEED, true);
    return p;
  }

  /* One person's year. The same whatever the field does.
     held:   the person ends the friend's standing in week `at`, and the friend won't carry that word.
     parted: the person ends it in week `at`, and the friend carries it faithfully.
     kept:   the person wants the same friend all year. */
  function story(input) {
    var p = normalize(input), k = function (t, e) { return keyed(p.seed, t, 4200 + e); };
    var kind = k(0, 0) < p.held ? 'held' : k(0, 1) < p.part ? 'parted' : 'kept';
    var s = { kind: kind, at: kind === 'kept' ? NEVER : 1 + Math.floor(k(0, 2) * (WEEKS - 2)), road: k(0, 3) < p.road,
      hushed: kind === 'held' && k(0, 4) < p.hushed, lost: [], lost2: [], errand: [] };
    for (var w = 0; w < WEEKS; w++) { s.lost.push(k(w, 6) < p.lost); s.lost2.push(k(w, 7) < p.lost); s.errand.push(k(w, 8) < p.errand); }
    return s;
  }

  /* bound:   weeks the first friend still speaks after the person has ended it.
     long:    1 if that lasted more than LONG weeks.
     lapsed:  weeks with nobody speaking while the person still wanted the first friend.
     alone:   weeks with nobody speaking after the person ended it.
     early:   1 if the standing had already lapsed by the week the person ended it.
     words:   messages sent by the other road.   calls: visits from the field.
     changed: visits at which a standing ended.  idle: visits at which nothing changed.
     soon, due: 1 if the first friend's first lapse came before the person ended it (soon), or in that week or later (due).
     These two only say when a lapse falls. They are for asking what a successor named in advance would do. */
  var FIELDS = ['bound', 'long', 'lapsed', 'alone', 'words', 'calls', 'idle', 'early', 'changed', 'soon', 'due'];

  /* who: 1 the first friend, 2 the next one, 0 nobody.
     through: the only way to end it is to tell the friend.
     around:  the person may also send word by another road, if they have one.
     term:    as around, and standing runs out after `term` weeks unless renewed by that road.
     call:    as around, and every `term` weeks the field comes to see the person.
     either:  as around, and if no renewal has come by the end of `term` weeks the field comes to see.
     A word that arrives, by any way, ends the standing and names the next friend. A lapse names nobody.
     Renewals are sent from EARLY weeks before the term is up. What arrives in a week counts before the clock. */
  function run(input, trace, given) {
    var p = normalize(input), s = given || story(p), way = p.way;
    var r = { log: [] }; FIELDS.forEach(function (f) { r[f] = 0; });
    var road = way !== 'through' && s.road, timed = way === 'term' || way === 'either';
    var who = 1, heard = false, due = p.term, endAt = NEVER, keepAt = NEVER, sent = false;
    r.heardAt = NEVER; r.lapseAt = NEVER;
    function end(w) { heard = true; r.heardAt = w; who = 2; due = w + p.term; keepAt = NEVER; }
    function visit(w, over) {
      r.calls++;
      if (over && !heard && !s.hushed) { end(w); r.changed++; } else r.idle++;
      due = w + p.term; keepAt = NEVER;
      return 'visit';
    }
    for (var w = 0; w < WEEKS; w++) {
      var over = w >= s.at, did = '';
      // What arrives this week.
      if (!heard && w === endAt) { end(w); did = 'ended'; }
      if (w === keepAt) { keepAt = NEVER; who = heard ? 2 : 1; due = w + p.term; did = 'renewed'; }
      // The clock.
      if (way === 'call' && w > 0 && w % p.term === 0) did = visit(w, over);
      if (timed && w >= due && who !== 0) {
        if (way === 'either') did = visit(w, over);
        else { if (who === 1 && r.lapseAt === NEVER) r.lapseAt = w; who = 0; did = 'lapsed'; }
      }
      // What the person sends this week. It arrives next week if it isn't lost.
      if (over && !heard && endAt === NEVER) {
        if (s.kind === 'parted') { if (!sent) { sent = true; endAt = w + 1; } }
        else if (road) { r.words++; if (!s.lost[w]) endAt = w + 1; }
      } else if (timed && road && keepAt === NEVER && w >= due - EARLY && due < WEEKS && w < WEEKS - 1) {
        r.words++; if (!s.lost2[w]) keepAt = w + 1;
      }
      if (w === s.at && who === 0) r.early++;
      if (over && who === 1) r.bound++;
      if (!over && who !== 1) r.lapsed++;
      if (over && who === 0) r.alone++;
      if (trace) r.log.push({ week: w + 1, over: over, who: who, did: did });
    }
    r.long = r.bound > LONG ? 1 : 0;
    if (r.lapseAt < WEEKS) { if (r.lapseAt < s.at) r.soon = 1; else r.due = 1; }
    return r;
  }

  /* The same year under Another road, asking when an ending counts.
     In some weeks the first friend brings an errand, and the field holds it for `wait` weeks.
     The word that ends a standing says on which week it was spoken. If that word arrives while
     an errand is held, and the errand was given in that week or later, the errand is dropped.
     unknown: errands done after an ending whose word doesn't arrive within the year. */
  var TFIELDS = ['errands', 'after', 'done', 'stopped', 'unknown', 'delayed', 'waited'];
  function transit(input, given) {
    var p = normalize(Object.assign({}, input, { way: 'around' })), s = given || story(p), at = run(p, false, s).heardAt;
    var r = {}; TFIELDS.forEach(function (f) { r[f] = 0; });
    for (var w = 0; w < WEEKS && w < at; w++) {
      if (!s.errand[w]) continue;
      r.errands++;
      var after = w >= s.at, act = w + p.wait;
      if (after) r.after++;
      if (after && at <= act && at < WEEKS) { r.stopped++; continue; }
      if (after) { r.done++; if (at >= WEEKS) r.unknown++; }
      else if (p.wait > 0) { r.delayed++; r.waited += p.wait; }
    }
    return r;
  }

  function range(p, count, from) {
    var n = count === undefined ? RUNS : count, start = from === undefined ? p.seed : from;
    if (!(n >= 1 && Math.floor(n) === n && start >= 0 && Math.floor(start) === start && start + n - 1 <= MAX_SEED)) throw new Error('bad range of seeds');
    return { n: n, start: start };
  }
  function blank(fields) { var e = { runs: 0 }; fields.forEach(function (f) { e[f] = 0; }); return e; }
  function add(e, r, fields) { e.runs++; fields.forEach(function (f) { e[f] += r[f]; }); }

  // Every way on the same people, with a split by whether they had another road.
  function compare(input, count, from) {
    var p = normalize(input), g = range(p, count, from), out = { runs: g.n, held: 0, parted: 0, kept: 0, roadless: 0, heldRoadless: 0, ways: {} };
    WAYS.forEach(function (w) { out.ways[w] = blank(FIELDS); out.ways[w].roadless = blank(FIELDS); out.ways[w].roaded = blank(FIELDS); });
    for (var i = 0; i < g.n; i++) {
      var q = Object.assign({}, p, { seed: g.start + i }), s = story(q);
      out[s.kind]++; if (!s.road) { out.roadless++; if (s.kind === 'held') out.heldRoadless++; }
      WAYS.forEach(function (w) {
        var r = run(Object.assign({}, q, { way: w }), false, s);
        add(out.ways[w], r, FIELDS); add(out.ways[w][s.road ? 'roaded' : 'roadless'], r, FIELDS);
      });
    }
    return out;
  }
  function waits(input, list, count, from) {
    var p = normalize(input), g = range(p, count, from), out = list.map(function (x) { var e = blank(TFIELDS); e.wait = x; return e; });
    for (var i = 0; i < g.n; i++) {
      var q = Object.assign({}, p, { seed: g.start + i }), s = story(q);
      out.forEach(function (e) { add(e, transit(Object.assign({}, q, { wait: e.wait }), s), TFIELDS); });
    }
    return out;
  }

  return { WEEKS: WEEKS, RUNS: RUNS, MAX_SEED: MAX_SEED, NEVER: NEVER, EARLY: EARLY, LONG: LONG, WAYS: WAYS, NAMES: NAMES, DEFAULTS: DEFAULTS, FIELDS: FIELDS, TFIELDS: TFIELDS,
    normalize: normalize, story: story, run: run, transit: transit, compare: compare, waits: waits };
}));
