/* The storehouse bench. Twelve households, forty harvests. Some years one field
   fails, and some years every field does. What can people lay up beforehand, so
   that nobody has to stake anybody's bread when it happens? */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('../quiet/model.js'));
  else root.StorehouseModel = make(root.QuietModel);
}(typeof self !== 'undefined' ? self : this, function (Quiet) {
  'use strict';

  var WAYS = ['alone', 'today', 'store'];
  var DEFAULTS = { way: 'store', own: 0.12, all: 0.06, part: 0.2, rots: 0.15, poor: 2, seed: 1 };
  var HOMES = 12, YEARS = 40, NEED = 10, RUNS = 1000, TINY = 1e-9;
  var keyed = Quiet.keyed;

  function normalize(input) {
    var p = Object.assign({}, DEFAULTS, input || {});
    if (WAYS.indexOf(p.way) < 0) throw new Error('unknown way: ' + p.way);
    function num(k, lo, hi, whole) { var v = p[k] === null || p[k] === '' || !isFinite(Number(p[k])) ? DEFAULTS[k] : Number(p[k]); v = Math.max(lo, Math.min(hi, v)); p[k] = whole ? Math.round(v) : v; }
    num('own', 0, 1); num('all', 0, 1); num('part', 0, 1); num('rots', 0, 1); num('poor', 0, HOMES, true); num('seed', 0, 0x7ffffff, true);
    return p;
  }

  /* The harvests, which nobody's way of keeping can change.
     Good ground gives 11 to 15 a year and poor ground 8 to 12. A household eats 10.
     When one field fails it gives four tenths. When they all fail, for one to three years, every field gives half. */
  function harvests(p) {
    var out = [], lean = 0;
    for (var y = 0; y < YEARS; y++) {
      if (lean > 0) lean--;
      else if (keyed(p.seed, y, 1300) < p.all) lean = 1 + Math.floor(keyed(p.seed, y, 1301) * 3);
      var row = [];
      for (var h = 0; h < HOMES; h++) {
        var k = y * 16 + h, g = (h < p.poor ? 8 : 11) + 4 * keyed(p.seed, k, 1302), fails = keyed(p.seed, k, 1303) < p.own;
        row.push(g * (fails ? 0.4 : 1) * (lean > 0 ? 0.5 : 1));
      }
      out.push({ lean: lean > 0, got: row });
    }
    return out;
  }
  function sum(a) { var t = 0; for (var i = 0; i < a.length; i++) t += a[i]; return t; }

  // Share `stock` among those still short, bringing the worst off up first. Returns what each is given.
  function level(short, stock) {
    var give = short.map(function () { return 0; }), left = Math.min(stock, sum(short)), lo = 0, hi = NEED;
    if (left >= sum(short) - TINY) return short.slice();
    for (var i = 0; i < 50; i++) { var cut = (lo + hi) / 2, t = 0; for (var h = 0; h < short.length; h++) t += Math.max(0, short[h] - cut); if (t > left) lo = cut; else hi = cut; }
    for (var j = 0; j < short.length; j++) give[j] = Math.max(0, short[j] - hi);
    return give;
  }

  /* alone: each household keeps what it doesn't eat in its own barn, and lives on that when it's short.
     today: the same, and what anybody has over from this year's harvest goes first to whoever is short this year. Barns stay shut to neighbours.
     store: each year every household lays up `part` of its harvest in one store, but never out of the ten it needs. Whoever is short, after their own barn, is fed from it,
            the worst off first. Nobody is asked what they put in, and nothing is paid back.
     Corn in any barn or store rots at the same rate. */
  function run(input, trace) {
    var p = normalize(input), H = harvests(p), shares = p.way === 'today', lays = p.way === 'store';
    var barn = [], store = 0, homes = [], out = { short: 0, shortLean: 0, shortYears: 0, halfYears: 0, laid: 0, drawn: 0, given: 0, rotted: 0, left: 0, log: [] };
    for (var h = 0; h < HOMES; h++) { barn.push(0); homes.push({ short: 0, years: [], gave: 0, got: 0, first: null }); }
    for (var y = 0; y < YEARS; y++) {
      var got = H[y].got, over = got.map(function (g) { return Math.max(0, g - NEED); }), lack = got.map(function (g) { return Math.max(0, NEED - g); }), laid = 0, drawn = 0, given = 0;
      if (lays) for (h = 0; h < HOMES; h++) { var put = Math.min(over[h], p.part * got[h]); over[h] -= put; laid += put; homes[h].gave += put; }
      store += laid;
      for (h = 0; h < HOMES; h++) { var own = Math.min(barn[h], lack[h]); barn[h] -= own; lack[h] -= own; }
      if (shares) { var free = sum(over), g = level(lack, free); given = sum(g); for (h = 0; h < HOMES; h++) { lack[h] -= g[h]; homes[h].got += g[h]; var part = free > 0 ? over[h] * given / free : 0; over[h] -= part; homes[h].gave += part; if (g[h] > TINY && homes[h].first === null) homes[h].first = y; } }
      if (lays) { var d = level(lack, store); drawn = sum(d); store = Math.max(0, store - drawn); for (h = 0; h < HOMES; h++) { lack[h] -= d[h]; homes[h].got += d[h]; if (d[h] > TINY && homes[h].first === null) homes[h].first = y; } }
      var rot = store * p.rots; store -= rot;
      for (h = 0; h < HOMES; h++) {
        barn[h] += over[h]; var r = barn[h] * p.rots; rot += r; barn[h] -= r;
        var s = lack[h] > 1e-6 ? lack[h] : 0; homes[h].years.push(s); homes[h].short += s; out.short += s; if (H[y].lean) out.shortLean += s; if (s) out.shortYears++; if (s > NEED / 2) out.halfYears++;
      }
      out.laid += laid; out.drawn += drawn; out.given += given; out.rotted += rot;
      if (trace) out.log.push({ year: y, lean: H[y].lean, harvest: sum(got), store: store, barns: sum(barn), short: homes.map(function (x) { return x.years[y]; }) });
    }
    out.left = store + sum(barn); out.homes = homes; out.harvest = H.reduce(function (t, x) { return t + sum(x.got); }, 0);
    return out;
  }

  // Totals over many villages. Each way is also set beside keeping everything alone, household by household and year by year.
  function ensemble(input, count, from) {
    var p = normalize(input), n = count || RUNS, K = ['short', 'shortLean', 'shortYears', 'halfYears', 'laid', 'drawn', 'given', 'rotted', 'left', 'harvest'];
    var e = { runs: n, poorShort: 0, goodShort: 0, spared: 0, harmed: 0, homesWorse: 0, homesBetter: 0, worseBy: 0, betterBy: 0, drew: 0, drewBy: [], worst: 0, poorGave: 0, poorGot: 0 };
    for (var t = 0; t < YEARS; t++) e.drewBy.push(0);
    K.forEach(function (k) { e[k] = 0; });
    for (var i = 0; i < n; i++) {
      var q = Object.assign({}, p, { seed: (from === undefined ? 1 : from) + i }), r = run(q), a = p.way === 'alone' ? r : run(Object.assign({}, q, { way: 'alone' })), worst = 0;
      K.forEach(function (k) { e[k] += r[k]; });
      for (var h = 0; h < HOMES; h++) {
        var x = r.homes[h], b = a.homes[h]; if (h < p.poor) e.poorShort += x.short; else e.goodShort += x.short;
        if (x.short > worst) worst = x.short; if (x.first !== null) { e.drew++; for (var z = x.first; z < YEARS; z++) e.drewBy[z]++; } if (h < p.poor) { e.poorGave += x.gave; e.poorGot += x.got; }
        if (x.short > b.short + 1e-6) { e.homesWorse++; e.worseBy += x.short - b.short; } if (x.short < b.short - 1e-6) { e.homesBetter++; e.betterBy += b.short - x.short; }
        for (var y = 0; y < YEARS; y++) { if (x.years[y] > b.years[y] + 1e-6) e.harmed += x.years[y] - b.years[y]; else if (b.years[y] > x.years[y] + 1e-6) e.spared += b.years[y] - x.years[y]; }
      }
      e.worst += worst;
    }
    return e;
  }

  return { WAYS: WAYS, DEFAULTS: DEFAULTS, HOMES: HOMES, YEARS: YEARS, NEED: NEED, RUNS: RUNS, normalize: normalize, harvests: harvests, level: level, run: run, ensemble: ensemble, Quiet: Quiet };
}));
