/* The barn bench. Make room in the barn, and keep working.
   A grower eats one measure a year and can store only so much. What a grower can bring in depends on the
   weather and on their own strength at the work, which grows with working and fades without it.
   Beside them are neighbors who sometimes run short, and ask. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('../quiet/model.js'));
  else root.BarnModel = make(root.QuietModel);
}(typeof self !== 'undefined' ? self : this, function (Quiet) {
  'use strict';
  var YEARS = 60, RUNS = 1000, MAX_SEED = 0x7fffffff, keyed = Quiet.keyed;
  /* on:   works a full year whatever is in the barn. Otherwise works only as much as it would take, in a good year, to fill it.
     give: 'none', 'over' (only what won't fit), or 'barn' (what neighbors ask for, down to `keep`). */
  var WAYS = [
    { id: 'stop', name: 'Stop when it’s full', on: false, give: 'none' },
    { id: 'stopgive', name: 'Stop when it’s full, and give from it', on: false, give: 'barn' },
    { id: 'spill', name: 'Work on, and let it spill', on: true, give: 'none' },
    { id: 'over', name: 'Work on, and give what won’t fit', on: true, give: 'over' },
    { id: 'ongive', name: 'Work on, and give from the barn', on: true, give: 'barn' }
  ];
  /* cap: most the barn holds.   low, high: what a full year's work brings in, in a good year, for someone who never works and someone who always does.
     learn: how much of the way strength moves each year toward what this year's work deserves.   lean: harvest in a lean year, against a good one.
     come, go: chance a lean spell begins, and ends.   rot: share of the barn lost each year.
     ask: chance in a good year that neighbors run short. In a lean year it's twice that.   keep: what the grower won't give below.
     burn: the year whose end finds the barn empty, whatever was in it. 0 for never. */
  var DEFAULTS = { way: 'ongive', cap: 3, low: 0.6, high: 2, learn: 0.2, lean: 0.35, come: 0.12, go: 0.4, rot: 0.1, ask: 0.3, keep: 1, burn: 0, seed: 1 };
  function wayOf(id) { for (var i = 0; i < WAYS.length; i++) if (WAYS[i].id === id) return WAYS[i]; throw new Error('unknown way: ' + id); }
  function normalize(input) {
    var p = Object.assign({}, DEFAULTS, input || {}); wayOf(p.way);
    function num(k, lo, hi, whole) { var v = p[k] === null || p[k] === '' || !isFinite(Number(p[k])) ? DEFAULTS[k] : Number(p[k]); v = Math.max(lo, Math.min(hi, v)); p[k] = whole ? Math.round(v) : v; }
    num('cap', 1, 12); num('low', 0, 4); num('high', 0, 4); p.high = Math.max(p.high, p.low); num('learn', 0, 1); num('lean', 0, 1); num('come', 0, 1); num('go', 0.05, 1); num('rot', 0, 0.6); num('ask', 0, 1); num('keep', 0, 12); num('burn', 0, YEARS, true); num('seed', 0, MAX_SEED, true);
    return p;
  }
  /* The weather and what the neighbors lack, the same whatever the grower does. */
  function years(input) {
    var p = normalize(input), lean = false, out = [];
    for (var y = 0; y < YEARS; y++) {
      lean = lean ? keyed(p.seed, y, 8400) >= p.go : keyed(p.seed, y, 8400) < p.come;
      out.push({ lean: lean, ask: keyed(p.seed, y, 8401) < (lean ? Math.min(1, 2 * p.ask) : p.ask) ? 0.25 + 0.75 * keyed(p.seed, y, 8402) : 0 });
    }
    return out;
  }
  /* hungry: measures the grower lacked.   lacked: measures the neighbors lacked after any gift.   asked: what they asked for.
     given, spilt, rotted, grown: measures.   work: years of work, a full year being 1.   bare: years the grower went short. */
  var FIELDS = ['hungry', 'bare', 'asked', 'lacked', 'given', 'spilt', 'rotted', 'grown', 'work', 'left', 'strength', 'burnt'];
  function run(input, trace, given) {
    var p = normalize(input), way = wayOf(p.way), ys = given || years(p), r = { log: [] }; FIELDS.forEach(function (f) { r[f] = 0; });
    var barn = p.cap / 2, s = p.low + (p.high - p.low) * 0.75, first = barn;
    for (var y = 0; y < ys.length; y++) {
      // How much to work is settled before the weather is known, or what anybody will ask.
      var work = way.on ? 1 : Math.max(0, Math.min(1, s > 0 ? (p.cap + 1 - barn) / s : 1));
      var got = s * work * (ys[y].lean ? p.lean : 1), have = barn + got, ate = Math.min(1, have); have -= ate;
      var ask = ys[y].ask, gift = way.give === 'barn' ? Math.min(ask, Math.max(0, have - p.keep)) : way.give === 'over' ? Math.min(ask, Math.max(0, have - p.cap)) : 0;
      have -= gift; var spilt = Math.max(0, have - p.cap); have -= spilt; var rotted = have * p.rot; barn = have - rotted; if (y + 1 === p.burn) { r.burnt = barn; barn = 0; }
      r.grown += got; r.work += work; r.hungry += 1 - ate; if (1 - ate > 1e-9) r.bare++; r.asked += ask; r.given += gift; r.lacked += ask - gift; r.spilt += spilt; r.rotted += rotted; r.strength += s;
      if (trace) r.log.push({ year: y + 1, lean: ys[y].lean, work: work, strength: s, got: got, ate: ate, ask: ask, gift: gift, spilt: spilt, rotted: rotted, barn: barn });
      s += p.learn * (p.low + (p.high - p.low) * work - s);
    }
    r.left = barn - first; r.strength /= ys.length;
    return r;
  }
  function ensemble(input, count, from) {
    var p = normalize(input), n = count === undefined ? RUNS : count, first = from === undefined ? p.seed : from;
    if (!(n >= 1 && Math.floor(n) === n && first >= 0 && Math.floor(first) === first && first + n - 1 <= MAX_SEED)) throw new Error('bad range of seeds');
    var e = { runs: n }; FIELDS.forEach(function (f) { e[f] = 0; });
    for (var i = 0; i < n; i++) { var r = run(Object.assign({}, p, { seed: first + i })); FIELDS.forEach(function (f) { e[f] += r[f]; }); }
    return e;
  }
  return { YEARS: YEARS, RUNS: RUNS, MAX_SEED: MAX_SEED, WAYS: WAYS, DEFAULTS: DEFAULTS, FIELDS: FIELDS, normalize: normalize, years: years, run: run, ensemble: ensemble, Quiet: Quiet };
}));
