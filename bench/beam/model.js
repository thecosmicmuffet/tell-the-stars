/* The beam bench. Leave them a way to bring it back.
   People leave things with a neighbour to keep. When they come for them, most get them back. Some hear "it's gone".
   Some of those neighbours are telling the truth, and some have taken the thing. The rules differ in what it costs one of these to come forward afterwards. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('../quiet/model.js'));
  else root.BeamModel = make(root.QuietModel);
}(typeof self !== 'undefined' ? self : this, function (Quiet) {
  'use strict';
  var WEEKS = 104, ASKING = 52, THINGS = 40, RUNS = 1000, MAX_SEED = 0x7fffffff, keyed = Quiet.keyed;
  /* extra: what somebody who comes forward pays on top, in worths of the thing.   worth: whether its worth will do when the thing itself can't be handed over.
     search: whether the house of everyone who says "it's gone" is searched. */
  var WAYS = [
    { id: 'same', name: 'The same as being found out', extra: 1, worth: true, search: false },
    { id: 'search', name: 'The same, and search every house', extra: 1, worth: true, search: true },
    { id: 'thing', name: 'The thing itself, and a fifth', extra: 0.2, worth: false, search: false },
    { id: 'fifth', name: 'The thing or its worth, and a fifth', extra: 0.2, worth: true, search: false },
    { id: 'plain', name: 'The thing or its worth', extra: 0, worth: true, search: false }
  ];
  /* lost: share of things that really are lost by the time the owner comes.   take: chance that a neighbour who still has it says it's gone and keeps it.
     lure: added to take if coming forward costs nothing extra, and less the more it costs, down to nothing when it costs double.
     spend: chance in a week that a taken thing is sold, used up or built into something.   regret: chance in a week that a neighbour who took it wants to give it back.
     found: chance in a week that they're found out.   spot: chance that a search finds a thing that's still there.   means: the most any neighbour has to pay with, in worths of the thing. Each has somewhere between nothing and that. */
  var DEFAULTS = { way: 'fifth', lost: 0.15, take: 0.2, lure: 0.05, spend: 0.01, regret: 0.02, found: 0.005, spot: 0.5, means: 2, seed: 1 };
  function wayOf(id) { for (var i = 0; i < WAYS.length; i++) if (WAYS[i].id === id) return WAYS[i]; throw new Error('unknown way: ' + id); }
  function normalize(input) {
    var p = Object.assign({}, DEFAULTS, input || {}); wayOf(p.way);
    function num(k, lo, hi, whole) { var v = p[k] === null || p[k] === '' || !isFinite(Number(p[k])) ? DEFAULTS[k] : Number(p[k]); v = Math.max(lo, Math.min(hi, v)); p[k] = whole ? Math.round(v) : v; }
    ['lost', 'take', 'lure', 'spend', 'regret', 'found', 'spot'].forEach(function (k) { num(k, 0, 1); });
    num('means', 0, 10); num('seed', 0, MAX_SEED, true);
    // extra: try another price for coming forward, whatever the rule says.
    if (p.extra === undefined || p.extra === null || p.extra === '' || !isFinite(Number(p.extra))) delete p.extra; else num('extra', 0, 1);
    return p;
  }
  /* gone: owners told it's gone.   honest: of those, told truly.   taken: of those, told by somebody who had it.   tempted: of the taken, those who took it because giving it back was cheap.
     came, caught, searched: taken things put right because the neighbour came forward, was found out, or had it found in a search.   right: all of those.
     short: people found out who couldn't pay even its worth.   out: taken things not put right by the end.   handed: things put right with the thing itself.
     barred: people still holding out at the end who had wanted to give it back and couldn't pay what it cost.   weeks: weeks owners went without what had been taken.
     paid: everything owners got for what was taken, in worths.   houses: honest houses searched. */
  var FIELDS = ['gone', 'honest', 'taken', 'tempted', 'came', 'caught', 'searched', 'right', 'short', 'out', 'handed', 'barred', 'weeks', 'paid', 'houses'];
  function run(input, trace, given) {
    var p = normalize(input), way = wayOf(p.way), extra = p.extra === undefined ? way.extra : p.extra, r = {}, all = [], n = given ? given.length : THINGS;
    FIELDS.forEach(function (f) { r[f] = 0; });
    for (var i = 0; i < n; i++) {
      var g = given && given[i], pull = g ? 0 : keyed(p.seed, i, 13002), t = g ? Object.assign({ id: i }, g) :
        { id: i, asked: 1 + Math.floor(keyed(p.seed, i, 13000) * ASKING), lost: keyed(p.seed, i, 13001) < p.lost, took: pull < p.take + p.lure * (1 - extra), lured: pull >= p.take, means: keyed(p.seed, i, 13003) * p.means };
      if (t.lost) t.took = false;
      // state: 'had' when the owner got it back on asking, 'lost' when it really was, 'kept' while somebody has taken it, 'right' once it's put right, 'short' if they were found out and couldn't.
      Object.assign(t, { state: t.lost ? 'lost' : t.took ? 'kept' : 'had', spent: 0, wanted: [], ended: 0, by: '' }); all.push(t);
      if (t.state === 'had') continue;
      r.gone++; if (t.lost) { r.honest++; if (way.search) r.houses++; continue; }
      r.taken++; if (t.lured) r.tempted++;
      // What the owner gets: the thing if it's still there, then whatever the neighbour can pay of what's due.
      var settle = function (by, more, w) {
        var due = (t.spent ? 1 : 0) + more, pay = Math.min(t.means, due), got = (t.spent ? 0 : 1) + pay; r.paid += got; t.ended = w; t.by = by; t.got = got;
        if (got >= 1) { t.state = 'right'; r[by]++; r.right++; if (!t.spent) r.handed++; } else { t.state = 'short'; r.short++; }
      };
      for (var w = t.asked; w <= WEEKS && t.state === 'kept'; w++) {
        if (w === t.asked) { if (way.search && keyed(p.seed, i, 13004) < p.spot) settle('searched', 1, w); continue; }
        r.weeks++;
        if (!t.spent && keyed(p.seed, i * 200 + w, 13005) < p.spend) t.spent = w;
        if (keyed(p.seed, i * 200 + w, 13006) < p.found) { settle('caught', 1, w); continue; }
        if (keyed(p.seed, i * 200 + w, 13007) < p.regret) {
          if ((way.worth || !t.spent) && t.means >= (t.spent ? 1 : 0) + extra) settle('came', extra, w); else t.wanted.push(w);
        }
      }
      if (t.state === 'short') r.weeks += WEEKS - t.ended;
      if (t.state !== 'right') { r.out++; if (t.state === 'kept' && t.wanted.length) r.barred++; }
    }
    if (trace) r.log = all;
    return r;
  }
  function ensemble(input, count, from) {
    var p = normalize(input), n = count === undefined ? RUNS : count, first = from === undefined ? p.seed : from;
    if (!(n >= 1 && Math.floor(n) === n && first >= 0 && Math.floor(first) === first && first + n - 1 <= MAX_SEED)) throw new Error('bad range of seeds');
    var e = { runs: n }; FIELDS.forEach(function (f) { e[f] = 0; });
    for (var i = 0; i < n; i++) { var r = run(Object.assign({}, p, { seed: first + i })); FIELDS.forEach(function (f) { e[f] += r[f]; }); }
    return e;
  }
  return { WEEKS: WEEKS, ASKING: ASKING, THINGS: THINGS, RUNS: RUNS, MAX_SEED: MAX_SEED, WAYS: WAYS, DEFAULTS: DEFAULTS, FIELDS: FIELDS, normalize: normalize, run: run, ensemble: ensemble, Quiet: Quiet };
}));
