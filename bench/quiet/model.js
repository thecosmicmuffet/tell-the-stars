/* The quiet bench. Nobody has answered. Have they gone, or is it the weather?

   A door calls a roll. Seven people are on the list and some of them have gone.
   Whoever is still there answers every call. The calls and the answers go by road,
   and on the road letters are lost: each on its own, or in storms that take every
   letter sent while they last, as in the storm bench. The door hears answers and
   silences. It never sees the weather, or who has gone. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.QuietModel = make();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var RULES = ['count', 'heard', 'near'];
  var PEOPLE = 7, CALLS = 6, EVERY = 15, ROAD_MAX = 7, STORIES = 4000;
  var DEFAULTS = { rule: 'count', needed: 3, burst: 20, loss: 0.15, stray: 0, roads: 1, there: 0.5, seed: 1 };

  // The shared unbiased hash of the other benches.
  function keyed(seed, tick, event) {
    var h = (seed | 0) ^ Math.imul((tick + 1) | 0, 0x9e3779b1) ^ Math.imul((event + 1) | 0, 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d); h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  function normalize(input) {
    var p = Object.assign({}, DEFAULTS, input || {});
    if (RULES.indexOf(p.rule) < 0) throw new Error('unknown rule: ' + p.rule);
    function num(k, lo, hi, whole) { var v = p[k] === null || p[k] === '' || !isFinite(Number(p[k])) ? DEFAULTS[k] : Number(p[k]); v = Math.max(lo, Math.min(hi, v)); p[k] = whole ? Math.round(v) : v; }
    num('needed', 1, CALLS, true); num('burst', 1, 60); num('loss', 0, 0.5); num('stray', 0, 0.5); num('roads', 1, 2, true); num('there', 0, 1); num('seed', 0, 0x7fffffff, true);
    return p;
  }

  // One road's weather, tick by tick: true in a storm. The long-run share of
  // stormy ticks is `loss` and a storm lasts `burst` ticks on average.
  function weather(p, road) {
    var end = 1 / p.burst, start = p.loss / (1 - p.loss) * end, bad = keyed(p.seed, 0, 700 + 40 * road) < p.loss, out = [];
    for (var t = 0; t <= CALLS * EVERY + ROAD_MAX; t++) { out[t] = bad; var u = keyed(p.seed, t, 701 + 40 * road); bad = bad ? u >= end : u < start; }
    return out;
  }
  function calledAt(c) { return 1 + c * EVERY; }
  function roadOf(p, i) { return p.roads === 2 ? i % 2 : 0; }

  // What the door hears: heard[i][c] is true if person i's answer to call c came.
  function listen(p) {
    var sky = p.burst > 1 ? [weather(p, 0), weather(p, 1)] : null, there = [], heard = [];
    for (var i = 0; i < PEOPLE; i++) {
      there.push(keyed(p.seed, i, 11) < p.there); heard.push([]);
      for (var c = 0; c < CALLS; c++) {
        var n = c * PEOPLE + i, out = calledAt(c), back = out + 1 + Math.floor(keyed(p.seed, n, 20) * ROAD_MAX), s = sky && sky[roadOf(p, i)];
        var lost = s ? s[out] || s[back] : keyed(p.seed, n, 21) < p.loss || keyed(p.seed, n, 22) < p.loss;
        if (keyed(p.seed, n, 23) < p.stray || keyed(p.seed, n, 24) < p.stray) lost = true;
        heard[i].push(there[i] && !lost);
      }
    }
    return { there: there, heard: heard, sky: sky };
  }

  /* When does the door write each person off? It needs `needed` silences from
     someone it has never heard from. The rules differ in which silences count.
     count: every one
     heard: only on a call that somebody else answered
     near:  only on a call that somebody else on the same road answered
     The roll goes on being called to the end, whatever the door has decided. */
  function run(input) {
    var p = normalize(input), w = listen(p), off = [], first = [], counted = [];
    for (var i = 0; i < PEOPLE; i++) {
      var n = 0; off.push(null); first.push(null); counted.push([]);
      for (var c = 0; c < CALLS; c++) {
        if (w.heard[i][c]) { if (first[i] === null) first[i] = c; counted[i].push(false); continue; }
        var some = p.rule === 'count' || w.heard.some(function (x, j) { return j !== i && x[c] && (p.rule === 'heard' || roadOf(p, j) === roadOf(p, i)); });
        counted[i].push(some);
        if (some && first[i] === null && off[i] === null && ++n >= p.needed) off[i] = c;
      }
    }
    return { params: p, there: w.there, heard: w.heard, sky: w.sky, off: off, first: first, counted: counted };
  }

  /* Over many stories.
     wrong: of the people who are there, the share written off
     found: of the people who have gone, the share written off; calls: how many calls that took
     alone: of the stories with anyone there, the share in which the whole list is written off
     swept: when the door is wrong about somebody, the share of those who are there that it is wrong about
     back:  of the people wrongly written off, the share who are heard on a later call */
  function ensemble(input, count, from) {
    var p = normalize(input), N = count || STORIES, there = 0, gone = 0, wrong = 0, found = 0, calls = 0, alone = 0, some = 0, bad = 0, swept = 0, back = 0;
    for (var s = 0; s < N; s++) {
      var r = run(Object.assign({}, p, { seed: (from === undefined ? 1 : from) + s })), here = 0, w = 0, all = 0;
      for (var i = 0; i < PEOPLE; i++) {
        var o = r.off[i] !== null; if (o) all++;
        if (r.there[i]) { here++; if (o) { w++; if (r.first[i] !== null) back++; } } else { gone++; if (o) { found++; calls += r.off[i] + 1; } }
      }
      there += here; wrong += w;
      if (here) { some++; if (all === PEOPLE) alone++; }
      if (w) { bad++; swept += w / here; }
    }
    return { stories: N, there: there, gone: gone, wrongCount: wrong, wrong: there ? wrong / there : 0, found: gone ? found / gone : 0, calls: found ? calls / found : 0,
      aloneCount: alone, alone: some ? alone / some : 0, swept: bad ? swept / bad : 0, back: wrong ? back / wrong : 0 };
  }

  return { RULES: RULES, DEFAULTS: DEFAULTS, PEOPLE: PEOPLE, CALLS: CALLS, EVERY: EVERY, ROAD_MAX: ROAD_MAX, STORIES: STORIES,
    keyed: keyed, normalize: normalize, weather: weather, calledAt: calledAt, roadOf: roadOf, run: run, ensemble: ensemble };
}));
