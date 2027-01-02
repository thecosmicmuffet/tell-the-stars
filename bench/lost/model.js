/* The lost bench. Say you've stopped looking. Don't say it's gone.
   People lose things and bring them to one keeper, who looks for them. Some are gone for good, and nobody can tell which.
   The rules differ in what happens when the keeper has looked a few times and found nothing: what the owner is told, and whether their name is kept. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('../quiet/model.js'));
  else root.LostModel = make(root.QuietModel);
}(typeof self !== 'undefined' ? self : this, function (Quiet) {
  'use strict';
  var WEEKS = 104, LOSING = 78, RUNS = 1000, MAX_SEED = 0x7fffffff, keyed = Quiet.keyed;
  /* stop: whether the keeper stops after `tries` searches.   tell: what the owner hears then.   keeps: whether the owner's name stays on the list.   ask: whether the owner is asked first. */
  var WAYS = [
    { id: 'never', name: 'Never stop looking', stop: false, tell: '', keeps: true, ask: false },
    { id: 'quiet', name: 'Stop, and say nothing', stop: true, tell: '', keeps: true, ask: false },
    { id: 'gone', name: 'Say it’s gone', stop: true, tell: 'gone', keeps: false, ask: false },
    { id: 'stopped', name: 'Say you’ve stopped looking', stop: true, tell: 'stopped', keeps: true, ask: false },
    { id: 'ask', name: 'Ask before you stop', stop: true, tell: 'stopped', keeps: true, ask: true }
  ];
  /* lose: chance that something is lost in a week.   gone: share of lost things that can't be found by anybody.   hands: searches or visits the keeper can make in a week.
     tries: searches before the keeper stops.   find: chance that one search finds a thing that can be found.   sense: how often the owner's hunch about whether it can be found is right.
     own: chance that a week of the owner's own looking finds it.   patience: weeks an owner looks before giving up.   turn: chance that it turns up by itself in a week. */
  var DEFAULTS = { way: 'stopped', lose: 0.4, gone: 0.4, hands: 2, tries: 4, find: 0.15, sense: 0.7, own: 0.04, patience: 20, turn: 0.005, seed: 1 };
  function wayOf(id) { for (var i = 0; i < WAYS.length; i++) if (WAYS[i].id === id) return WAYS[i]; throw new Error('unknown way: ' + id); }
  function normalize(input) {
    var p = Object.assign({}, DEFAULTS, input || {}); wayOf(p.way);
    function num(k, lo, hi, whole) { var v = p[k] === null || p[k] === '' || !isFinite(Number(p[k])) ? DEFAULTS[k] : Number(p[k]); v = Math.max(lo, Math.min(hi, v)); p[k] = whole ? Math.round(v) : v; }
    ['lose', 'gone', 'find', 'sense', 'own', 'turn'].forEach(function (k) { num(k, 0, 1); });
    num('hands', 0, 10, true); num('tries', 1, 60, true); num('patience', 0, WEEKS, true); num('seed', 0, MAX_SEED, true);
    // keep: true or false to keep or strike the name when the keeper stops, whatever the rule says.
    if (p.keep !== true && p.keep !== false) delete p.keep;
    return p;
  }
  /* lost, lostGone: things lost, and how many of them are gone for good.   keeper, owner, turned: things given back because the keeper found them, the owner did, or they turned up.
     back: all of those.   out: things that could have been found and weren't back by the end.   nameless: things that turned up when nobody had kept the name.
     searches, vain: the keeper's searches, and those for something gone.   visits: times the keeper went to ask or tell.
     looked, lookedVain: weeks owners looked for themselves, and those for something gone.   unaware: weeks an owner was left thinking somebody was still looking.
     told: owners told it's gone.   wrong: of those, how many things weren't. */
  var FIELDS = ['lost', 'lostGone', 'keeper', 'owner', 'turned', 'back', 'out', 'nameless', 'searches', 'vain', 'visits', 'looked', 'lookedVain', 'unaware', 'told', 'wrong'];
  function run(input, trace, given) {
    var p = normalize(input), way = wayOf(p.way), kept = p.keep === undefined ? way.keeps : p.keep, r = { log: [] }, all = []; FIELDS.forEach(function (f) { r[f] = 0; });
    for (var w = 1; w <= WEEKS; w++) {
      var made = given ? given[w] : w <= LOSING && keyed(p.seed, w, 10000) < p.lose ? { gone: keyed(p.seed, w, 10001) < p.gone, right: keyed(p.seed, w, 10002) < p.sense } : null;
      // state: 'open' while the keeper is looking, 'due' when there's a visit to make, 'shut' once the keeper has stopped, 'back' once it's returned,
      // 'nameless' if it turned up and nobody knew whose it was.   n: searches so far.   mine: weeks the owner has looked, or -1 if they aren't going to.
      if (made) { all.push({ id: w, gone: made.gone, hunch: made.right ? !made.gone : made.gone, state: 'open', n: 0, limit: p.tries, asked: false, mine: -1, name: true, ended: 0, by: '', shut: 0, seen: [] }); r.lost++; if (made.gone) r.lostGone++; }
      var home = function (t, by) { t.state = 'back'; t.by = by; t.ended = w; r[by]++; r.back++; };
      all.forEach(function (t) {
        if (t.state === 'back' || t.state === 'nameless' || t.gone || keyed(p.seed, t.id * 200 + w, 10003) >= p.turn) return;
        if (t.name) home(t, 'turned'); else { t.state = 'nameless'; t.ended = w; r.nameless++; }
      });
      var close = function (t) { t.state = 'shut'; t.shut = w; if (way.tell === 'gone') { r.told++; if (!t.gone) r.wrong++; } t.name = kept; };
      for (var h = 0; h < p.hands; h++) {
        // Visits come first, oldest first. Then the keeper looks for whatever has been looked for least.
        var due = all.filter(function (t) { return t.state === 'due'; })[0];
        if (due) {
          r.visits++;
          if (way.ask && !due.asked) { due.asked = true; if (due.hunch) { due.state = 'open'; due.limit += p.tries; } else close(due); }
          else { close(due); if (way.tell === 'stopped' && due.hunch) due.mine = 0; }
          continue;
        }
        var open = all.filter(function (t) { return t.state === 'open'; }).sort(function (a, b) { return a.n - b.n || a.id - b.id; })[0];
        if (!open) break;
        open.n++; r.searches++; if (trace) open.seen.push(w); if (open.gone) r.vain++;
        if (!open.gone && keyed(p.seed, open.id * 200 + open.n, 10004) < p.find) home(open, 'keeper');
        else if (way.stop && open.n >= open.limit) { if (way.tell) open.state = 'due'; else close(open); }
      }
      all.forEach(function (t) {
        if (t.state !== 'shut') return;
        if (!way.tell) r.unaware++;
        if (t.mine < 0 || t.mine >= p.patience || t.shut === w) return;
        t.mine++; r.looked++; if (t.gone) r.lookedVain++;
        else if (keyed(p.seed, t.id * 200 + t.mine, 10005) < p.own) home(t, 'owner');
      });
    }
    all.forEach(function (t) { if (!t.gone && t.state !== 'back') r.out++; });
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
  return { WEEKS: WEEKS, LOSING: LOSING, RUNS: RUNS, MAX_SEED: MAX_SEED, WAYS: WAYS, DEFAULTS: DEFAULTS, FIELDS: FIELDS, normalize: normalize, run: run, ensemble: ensemble, Quiet: Quiet };
}));
