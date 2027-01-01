/* The well bench. Ask them when to come again.
   Somebody's place was empty, and the field sent somebody to the door. The household said "We're well."
   This is about what the field does after that.
   Most of them are well. Some were well that day and aren't later. Some weren't well when they said it. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('../quiet/model.js'));
  else root.WellModel = make(root.QuietModel);
}(typeof self !== 'undefined' ? self : this, function (Quiet) {
  'use strict';
  var WEEKS = 40, RUNS = 1000, MAX_SEED = 0x7fffffff, keyed = Quiet.keyed;
  var WAYS = [
    { id: 'take', name: 'Take their word' },
    { id: 'word', name: 'Ask them to send word' },
    { id: 'again', name: 'Come again every four weeks' },
    { id: 'date', name: 'Ask when to come again' },
    { id: 'known', name: 'Ask when, and who should come' },
    { id: 'bread', name: 'Leave bread every week' }
  ];
  /* turned: said it truly, and trouble came later.   unsaid: said it, and it wasn't so.
     road:   could get a word to the field.           opens: would tell somebody they know.
     late:   isn't back by the week they named.       every: how often Come again comes. */
  var DEFAULTS = { way: 'date', turned: 0.15, unsaid: 0.15, road: 0.6, opens: 0.7, late: 0.3, every: 4, seed: 1 };

  function normalize(input) {
    var p = Object.assign({}, DEFAULTS, input || {});
    if (!WAYS.some(function (w) { return w.id === p.way; })) throw new Error('unknown way: ' + p.way);
    function num(k, lo, hi, whole) { var v = p[k] === null || p[k] === '' || !isFinite(Number(p[k])) ? DEFAULTS[k] : Number(p[k]); v = Math.max(lo, Math.min(hi, v)); p[k] = whole ? Math.round(v) : v; }
    ['turned', 'unsaid', 'road', 'opens', 'late'].forEach(function (k) { num(k, 0, 1); });
    p.unsaid = Math.min(p.unsaid, 1 - p.turned);
    num('every', 1, WEEKS, true); num('seed', 0, MAX_SEED, true);
    return p;
  }

  /* One household, the same whatever the field does. Week 0 is the day they said "We're well."
     They name a week they expect to be back, 1 to 8 weeks on. Asked again, they name another.
     from, until: the weeks they're without bread unless somebody brings it. until is the week they're back. */
  function story(input) {
    var p = normalize(input), k = function (t, e) { return keyed(p.seed, t, 1700 + e); };
    var u = k(0, 0), kind = u < p.turned ? 'turned' : u < p.turned + p.unsaid ? 'unsaid' : 'well';
    var names = []; for (var i = 0; i < WEEKS; i++) names.push(1 + Math.floor(k(i, 1) * 8));
    var long = 3 + Math.floor(k(0, 2) * 8), late = k(0, 3) < p.late ? 1 + Math.floor(k(0, 4) * 3) : 0;
    var from = kind === 'well' ? WEEKS : kind === 'unsaid' ? 0 : 1 + Math.floor(k(0, 5) * names[0]);
    return { kind: kind, names: names, from: from, until: kind === 'well' ? names[0] + late : from + long, road: k(0, 6) < p.road, opens: k(0, 7) < p.opens };
  }

  /* What the field does in a week when the place is still empty. This is everything it has to go on:
     week, the week it was last told "We're well", the week they named then, and whether word has come. */
  function decide(way, every, seen) {
    if (seen.told === 'trouble') return 'bring';
    if (way === 'again') return seen.week - seen.asked >= every ? 'knock' : 'nothing';
    if (way === 'date' || way === 'known') return seen.week >= seen.named ? 'knock' : 'nothing';
    return way === 'bread' ? 'leave' : 'nothing';
  }

  /* hungry:  weeks without bread.        long:   1 if four weeks or more.
     knocks:  times somebody came again.  fine:   of those, they were well.   same: of those, they weren't, and said they were.
     left:    portions left.              extra:  of those, not needed.       brought: portions brought after they said so.
     found:   1 if the field was ever told. */
  var FIELDS = ['hungry', 'long', 'knocks', 'fine', 'same', 'left', 'extra', 'brought', 'found'];
  function run(input, trace, given) {
    var p = normalize(input), s = given || story(p), r = { log: [] }; FIELDS.forEach(function (f) { r[f] = 0; });
    var seen = { week: 0, told: 'well', asked: 0, named: s.names[0] }, asks = 0;
    for (var w = 1; w < s.until && w < WEEKS; w++) {
      var need = w >= s.from, fed = false, did;
      seen.week = w;
      // Word sent last week. Whoever said they were well when they weren't doesn't send any.
      if (p.way === 'word' && s.kind === 'turned' && s.road && w > s.from) seen.told = 'trouble';
      did = decide(p.way, p.every, seen);
      if (did === 'knock') {
        r.knocks++;
        if (need && (s.kind === 'turned' || (p.way === 'known' && s.opens))) { seen.told = 'trouble'; }
        else { if (need) r.same++; else r.fine++; asks++; seen.asked = w; seen.named = w + (s.kind === 'well' ? Math.max(1, s.until - w) : s.names[asks]); }
      }
      if (did === 'leave') { r.left++; if (need) fed = true; else r.extra++; }
      if (seen.told === 'trouble') { r.found = 1; if (need) { fed = true; r.brought++; } }
      if (need && !fed) r.hungry++;
      if (trace) r.log.push({ week: w, did: did, need: need, fed: fed, told: seen.told });
    }
    r.long = r.hungry >= 4 ? 1 : 0;
    return r;
  }

  function blank() { var e = { runs: 0 }; FIELDS.forEach(function (f) { e[f] = 0; }); return e; }
  function add(e, r) { e.runs++; FIELDS.forEach(function (f) { e[f] += r[f]; }); }
  function ensemble(input, count, from) {
    var p = normalize(input), n = count === undefined ? RUNS : count, first = from === undefined ? p.seed : from;
    if (!(n >= 1 && Math.floor(n) === n && first >= 0 && Math.floor(first) === first && first + n - 1 <= MAX_SEED)) throw new Error('bad range of seeds');
    var out = blank(); out.kinds = { well: 0, turned: 0, unsaid: 0 }; out.by = { well: blank(), turned: blank(), unsaid: blank() };
    for (var i = 0; i < n; i++) { var q = Object.assign({}, p, { seed: first + i }), s = story(q), r = run(q, false, s); add(out, r); out.kinds[s.kind]++; add(out.by[s.kind], r); }
    return out;
  }
  return { WEEKS: WEEKS, RUNS: RUNS, MAX_SEED: MAX_SEED, WAYS: WAYS, DEFAULTS: DEFAULTS, FIELDS: FIELDS, normalize: normalize, story: story, decide: decide, run: run, ensemble: ensemble, Quiet: Quiet };
}));
