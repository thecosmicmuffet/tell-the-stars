// The fallow bench: rest that isn't loss, as the seventh-year fallow.
// Standalone deterministic model using the shared keyed hash from bench/quiet/model.js.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('../quiet/model.js'));
  } else {
    root.FallowBench = factory(root.QuietModel);
  }
}(typeof self !== 'undefined' ? self : this, function (Quiet) {
  'use strict';

  var YEARS = 60;
  var RUNS = 1000;
  var MAX_SEED = 1000000;

  var WAYS = [
    { id: 'never', name: 'Never rest', short: 'Never rest' },
    { id: 'seventh_reserve', name: 'Seventh year, with reserve', short: '7th + reserve' },
    { id: 'seventh_bare', name: 'Seventh year, nothing stored', short: '7th, no store' },
    { id: 'exhausted', name: 'Rest when exhausted', short: 'When exhausted' },
    { id: 'seventh_poor', name: 'Seventh year, poor glean', short: '7th + poor glean' },
  ];

  var DEFAULTS = {
    years: YEARS,
    cap: 3.0,        // barn capacity in measures (1 measure = 1 year's bread)
    rot: 0.10,       // annual spoilage fraction on stored grain
    fStart: 1.60,    // starting soil fertility (good-year harvest in measures)
    fMax: 1.70,      // fertility ceiling when rested
    fMin: 0.80,      // fertility floor under continuous cropping
    decay: 0.10,     // yearly fertility decay fraction toward fMin when cropped
    recover: 0.55,   // yearly fertility recovery fraction toward fMax when rested
    leanProb: 0.20,  // chance of a lean year
    leanMult: 0.55,  // harvest multiplier in a lean year
    askProb: 0.35,   // chance neighbours ask for grain in a year
    askAmt: 0.60,    // measures neighbours ask for when they ask
    volunteer: 0.30, // fraction of fertility that grows on its own in a rest year
    keep: 1.0,       // normal barn buffer held before giving to neighbours
    restKeep: 1.8,   // buffer held in year 6 under seventh_reserve and seventh_poor
    tiredAt: 1.15,   // fertility threshold at or below which 'exhausted' rests
    sixthBonus: 0.0, // shared year-6 bumper multiplier (0 at default = no extra harvest)
    seed: 1,
    way: 'seventh_reserve',
  };

  var FIELDS = [
    'grown', 'volunteer', 'eaten', 'shortfall', 'restShortfall', 'bareYears',
    'asked', 'given', 'gleaned', 'gleanedAsks', 'gleanedOther', 'lacked', 'rotted', 'spilt',
    'restYears', 'meanFertility', 'endFertility', 'opening', 'closing',
  ];

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function normalize(input) {
    var p = Object.assign({}, DEFAULTS, input || {});
    p.years = Math.max(7, Math.min(200, Math.floor(Number(p.years) || YEARS)));
    p.cap = clamp(Number(p.cap), 0, 10);
    p.rot = clamp(Number(p.rot), 0, 0.9);
    p.fMin = clamp(Number(p.fMin), 0.1, 3.0);
    p.fMax = clamp(Number(p.fMax), p.fMin, 4.0);
    p.fStart = clamp(Number(p.fStart), p.fMin, p.fMax);
    p.decay = clamp(Number(p.decay), 0, 1);
    p.recover = clamp(Number(p.recover), 0, 1);
    p.leanProb = clamp(Number(p.leanProb), 0, 1);
    p.leanMult = clamp(Number(p.leanMult), 0, 1);
    p.askProb = clamp(Number(p.askProb), 0, 1);
    p.askAmt = clamp(Number(p.askAmt), 0, 5);
    p.volunteer = clamp(Number(p.volunteer), 0, 1);
    p.keep = clamp(Number(p.keep), 0, p.cap);
    p.restKeep = clamp(Number(p.restKeep), p.keep, p.cap);
    p.tiredAt = clamp(Number(p.tiredAt), p.fMin, p.fMax);
    p.sixthBonus = clamp(Number(p.sixthBonus), 0, 2);
    p.seed = Math.max(0, Math.min(MAX_SEED, Math.floor(Number(p.seed) || 0)));
    var validWay = WAYS.some(function (w) { return w.id === p.way; });
    if (!validWay) throw new Error('unknown way: ' + p.way);
    return p;
  }

  function years(p) {
    var ys = [];
    for (var y = 0; y < p.years; y++) {
      ys.push({
        lean: Quiet.keyed(p.seed, y, 1) < p.leanProb,
        ask: Quiet.keyed(p.seed, y, 2) < p.askProb ? p.askAmt : 0,
      });
    }
    return ys;
  }

  function run(input, trace) {
    var p = normalize(input);
    var ys = years(p);
    var wayId = p.way;
    var opening = 0;
    var barn = opening;
    var f = p.fStart;

    var r = {
      way: wayId,
      seed: p.seed,
      grown: 0,
      volunteer: 0,
      eaten: 0,
      shortfall: 0,
      restShortfall: 0,
      bareYears: 0,
      asked: 0,
      given: 0,
      gleaned: 0,
      gleanedAsks: 0,
      gleanedOther: 0,
      lacked: 0,
      rotted: 0,
      spilt: 0,
      restYears: 0,
      meanFertility: 0,
      endFertility: 0,
      opening: opening,
      closing: 0,
    };
    if (trace) r.log = [];

    for (var y = 0; y < ys.length; y++) {
      var yr = y + 1;
      var isSeventh = (yr % 7 === 0);
      var isSixth = (yr % 7 === 6);
      // Policy decision is made before the year's weather or neighbours' asking is known.
      var rest =
        wayId === 'never' ? false :
        wayId === 'exhausted' ? (f <= p.tiredAt + 1e-12) :
        isSeventh;

      var weather = ys[y].lean ? p.leanMult : 1.0;
      var ask = ys[y].ask;
      var fStartYear = f;
      r.asked += ask;
      r.meanFertility += fStartYear;

      var got = 0, vol = 0, gleaned = 0, ate = 0, gift = 0, spilt = 0, rotted = 0;

      if (rest) {
        r.restYears++;
        vol = fStartYear * p.volunteer * weather;
        r.volunteer += vol;
        if (wayId === 'seventh_poor') {
          // Exodus 23:11: the poor eat what grows of itself; the grower eats from the barn.
          gleaned = vol;
          r.gleaned += gleaned;
          var metByGlean = Math.min(ask, gleaned);
          r.gleanedAsks += metByGlean;
          r.gleanedOther += gleaned - metByGlean;
          ate = Math.min(1, barn);
          barn -= ate;
          var stillAsk = ask - metByGlean;
          var canGivePoor = Math.max(0, barn - p.keep);
          gift = Math.min(stillAsk, canGivePoor);
          barn -= gift;
          r.lacked += (stillAsk - gift);
        } else {
          // Leviticus 25:6: household may eat the land's sabbath produce alongside the barn.
          var haveRest = barn + vol;
          ate = Math.min(1, haveRest);
          haveRest -= ate;
          var canGiveRest = wayId === 'seventh_bare' ? haveRest : Math.max(0, haveRest - p.keep);
          gift = Math.min(ask, canGiveRest);
          haveRest -= gift;
          if (wayId === 'seventh_bare') {
            spilt = haveRest;
            haveRest = 0;
          } else {
            spilt = Math.max(0, haveRest - p.cap);
            haveRest -= spilt;
          }
          barn = haveRest;
          r.lacked += (ask - gift);
        }
        rotted = barn * p.rot;
        barn -= rotted;
        f = fStartYear + p.recover * (p.fMax - fStartYear);
        r.restShortfall += (1 - ate);
      } else {
        var bonus = isSixth ? (1 + p.sixthBonus) : 1;
        got = fStartYear * weather * bonus;
        r.grown += got;
        var have = barn + got;
        ate = Math.min(1, have);
        have -= ate;
        var keepFloor =
          wayId === 'seventh_bare' ? 0 :
          ((wayId === 'seventh_reserve' || wayId === 'seventh_poor') && isSixth) ? p.restKeep :
          p.keep;
        var canGive = Math.max(0, have - keepFloor);
        gift = Math.min(ask, canGive);
        have -= gift;
        if (wayId === 'seventh_bare') {
          spilt = have;
          have = 0;
        } else {
          spilt = Math.max(0, have - p.cap);
          have -= spilt;
        }
        rotted = have * p.rot;
        barn = have - rotted;
        r.lacked += (ask - gift);
        f = fStartYear - p.decay * (fStartYear - p.fMin);
      }

      r.eaten += ate;
      r.shortfall += (1 - ate);
      if (1 - ate > 1e-9) r.bareYears++;
      r.given += gift;
      r.spilt += spilt;
      r.rotted += rotted;

      if (trace) {
        r.log.push({
          year: yr,
          rest: rest,
          lean: ys[y].lean,
          fBefore: fStartYear,
          fAfter: f,
          got: got,
          vol: vol,
          ate: ate,
          ask: ask,
          gift: gift,
          gleaned: gleaned,
          spilt: spilt,
          rotted: rotted,
          barn: barn,
        });
      }
    }

    r.meanFertility /= ys.length;
    r.endFertility = f;
    r.closing = barn;
    return r;
  }

  function ensemble(input, count, from) {
    var p = normalize(input);
    var n = count === undefined ? RUNS : count;
    var first = from === undefined ? p.seed : from;
    if (!(n >= 1 && Math.floor(n) === n && first >= 0 && Math.floor(first) === first && first + n - 1 <= MAX_SEED)) {
      throw new Error('bad range of seeds');
    }
    var e = { runs: n, way: p.way };
    FIELDS.forEach(function (k) { e[k] = 0; });
    for (var i = 0; i < n; i++) {
      var r = run(Object.assign({}, p, { seed: first + i }));
      FIELDS.forEach(function (k) { e[k] += r[k]; });
    }
    FIELDS.forEach(function (k) { e[k] /= n; });
    return e;
  }

  function compare(input, count, from) {
    var out = {};
    WAYS.forEach(function (w) {
      out[w.id] = ensemble(Object.assign({}, input || {}, { way: w.id }), count, from);
    });
    return out;
  }

  return {
    YEARS: YEARS,
    RUNS: RUNS,
    MAX_SEED: MAX_SEED,
    WAYS: WAYS,
    DEFAULTS: DEFAULTS,
    FIELDS: FIELDS,
    normalize: normalize,
    years: years,
    run: run,
    ensemble: ensemble,
    compare: compare,
    Quiet: Quiet,
  };
}));
