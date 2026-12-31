/* The sheaf bench. A door writes people off, and season follows season. What can
   it leave behind for the ones who come back?

   Each season is one of the quiet bench's rolls: seven names, a stormy road, and a
   door that writes off anyone it hasn't heard from after three calls. Some of those
   people were there all along. The season ends and the door shuts. In any later
   season chance may bring one of them past it again. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('../quiet/model.js'));
  else root.SheafModel = make(root.QuietModel);
}(typeof self !== 'undefined' ? self : this, function (Quiet) {
  'use strict';

  var LEAVES = ['nothing', 'record', 'corner', 'better', 'betterRecord', 'betterCorner'];
  var DEFAULTS = { leaves: 'nothing', chance: 0.15, fade: 0.1, sheaves: 3, strangers: 2, seed: 1 };
  var SEASONS = 20, RUNS = 2000, POOL = 8;
  var FIRST = { rule: 'count', needed: 3 }, LATER = { rule: 'heard', needed: 2 };
  var keyed = Quiet.keyed;

  function normalize(input) {
    var p = Object.assign({}, DEFAULTS, input || {});
    if (LEAVES.indexOf(p.leaves) < 0) throw new Error('unknown leaves: ' + p.leaves);
    function num(k, lo, hi, whole) { var v = p[k] === null || p[k] === '' || !isFinite(Number(p[k])) ? DEFAULTS[k] : Number(p[k]); v = Math.max(lo, Math.min(hi, v)); p[k] = whole ? Math.round(v) : v; }
    num('chance', 0, 1); num('fade', 0, 1); num('sheaves', 0, 8, true); num('strangers', 0, POOL); num('seed', 0, 0x3fffff, true);
    return p;
  }

  /* One run of twenty seasons.
     nothing:  the door keeps nothing and changes nothing
     record:   it keeps a line for every name it writes off, and gives a share to anyone who comes back while the line can still be read.
               It can't tell who had really gone, so it keeps them all. Each season a line fades with chance `fade`
     corner:   each season it leaves `sheaves` shares outside, for whoever comes. Nobody is asked who they are. What isn't taken doesn't keep
     better:   when somebody it wrote off comes back, it sees it was wrong, and from the next season it counts a silence
               only if somebody else was heard (two such silences)
     Who is there, the weather, who comes back when, and which strangers pass are the same whatever the door leaves. */
  function run(input, trace) {
    var p = normalize(input), keeps = /ecord$/.test(p.leaves), corner = /orner$/.test(p.leaves), better = /^better/.test(p.leaves);
    var out = { wronged: 0, back: 0, met: 0, away: 0, lines: 0, left: 0, fed: 0, passed: 0, learned: null, bySeason: [] };
    var waiting = [], book = [], rule = FIRST, log = [];
    for (var y = 0; y < SEASONS; y++) {
      var base = (p.seed * 64 + y) & 0x7fffffff, comers = [], row = { back: 0, met: 0, strangers: 0, fed: 0, wronged: 0, off: 0 };
      // Those who come by this season: people the door wrote off in earlier seasons, and strangers.
      waiting = waiting.filter(function (w) {
        if (keyed(w.key, y, 910) >= p.chance) return true;
        comers.push({ name: w.key, order: keyed(w.key, y, 911) }); return false;
      });
      for (var s = 0; s < POOL; s++) if (keyed(base, s, 912) < p.strangers / POOL) comers.push({ name: null, order: keyed(base, s, 913) });
      comers.sort(function (a, b) { return a.order - b.order; });
      var stock = corner ? p.sheaves : 0; out.left += stock;
      var next = rule;
      comers.forEach(function (c) {
        var served = false;
        if (c.name !== null && keeps) { var k = book.indexOf(c.name); if (k >= 0) { book.splice(k, 1); served = true; } }
        if (!served && stock > 0) { stock--; served = true; }
        if (c.name === null) { row.strangers++; if (served) row.fed++; return; }
        row.back++; if (served) row.met++;
        if (better && rule === FIRST) { next = LATER; if (out.learned === null) out.learned = y; }
      });
      // Then the season's roll, under the rule the door had when the season began.
      var q = Quiet.run(Object.assign({ seed: base }, rule));
      for (var i = 0; i < Quiet.PEOPLE; i++) {
        if (q.off[i] === null) continue;
        var key = (base * 8 + i) & 0x7fffffff; row.off++;
        if (q.there[i]) { row.wronged++; waiting.push({ key: key }); }
        if (keeps) book.push(key);
      }
      if (keeps) book = book.filter(function (k) { return keyed(k, y, 914) >= p.fade; });
      rule = next;
      out.wronged += row.wronged; out.back += row.back; out.met += row.met; out.passed += row.strangers; out.fed += row.fed; out.bySeason.push(row.wronged);
      if (trace) { row.lines = book.length; row.waiting = waiting.length; row.better = rule === LATER; log.push(row); }
    }
    out.away = out.back - out.met; out.lines = book.length; out.never = waiting.length;
    if (trace) out.seasons = log;
    return out;
  }

  // Averages for one run of twenty seasons, over many runs.
  function ensemble(input, count, from) {
    var p = normalize(input), n = count || RUNS, e = { runs: n, learnedRuns: 0, bySeason: [] }, K = ['wronged', 'back', 'met', 'away', 'never', 'lines', 'left', 'fed', 'passed'];
    K.forEach(function (k) { e[k] = 0; }); for (var y = 0; y < SEASONS; y++) e.bySeason.push(0);
    for (var i = 0; i < n; i++) {
      var r = run(Object.assign({}, p, { seed: (from === undefined ? 1 : from) + i }));
      K.forEach(function (k) { e[k] += r[k]; }); if (r.learned !== null) e.learnedRuns++;
      r.bySeason.forEach(function (w, y) { e.bySeason[y] += w; });
    }
    return e;
  }

  return { LEAVES: LEAVES, DEFAULTS: DEFAULTS, SEASONS: SEASONS, RUNS: RUNS, POOL: POOL, FIRST: FIRST, LATER: LATER, normalize: normalize, run: run, ensemble: ensemble, Quiet: Quiet };
}));
