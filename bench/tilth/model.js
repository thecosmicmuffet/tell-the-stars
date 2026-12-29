/**
 * The tilth bench: one shared engine for the browser and Node.
 *
 * The horizon bench asked what arrives when nothing comes back, and found that
 * pacing by ambient pressure fails in false stillness: pressure falls when the
 * field is fed and also when the field is dead. Its stated limit was that the
 * far field's readiness is a constant.
 *
 * Here it is not. The ground has tilth, a readiness made of what has already
 * rooted in it. A seed that roots improves the ground in proportion to its mass;
 * a seed that fails to root rots and degrades it. So the receiver's capacity is
 * a consequence of the history of arrivals rather than a parameter, and the
 * sender's choice of what to sow changes what the ground can take next.
 *
 * A seed carries mass (what it costs to send and what the ground must bear) and
 * a germination latency (how long before its rooting can be observed). A probe
 * is simply a seed with little mass and a short latency: its purpose is not
 * delivery but evidence. Nothing here is a question. A probe that fails to
 * germinate is positive evidence of dead ground, which is what a falling
 * ambient pressure can never be.
 *
 * Two shocks test what a sender can know. SEVERANCE kills the field: nothing
 * roots after it, though a stale estimate still reads well. ERASURE wipes the
 * sender's own memory: its estimate and its ledger go, and the only route back
 * to a usable estimate is to sow again and watch. Recovery time after erasure
 * is the bench's measure of whether a practice can survive losing its records.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.TilthModel = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var POLICIES = ['blind', 'interrogating', 'playful'];

  var DEFAULTS = {
    totalTicks: 160,
    seed: 27,
    tilth0: 0.35,        // the ground as found
    fallow: 0.62,        // what it returns to when left alone
    tilthMax: 0.95,      // ground cannot be improved without limit
    cargoMass: 6,        // what the real thing costs to send and to bear
    cargoLatency: 12,    // ticks before you learn whether cargo rooted
    cargoInterval: 6,    // blind cadence
    probeMass: 1,        // a cheap seed
    probeLatency: 2,     // and a fast one
    probeInterval: 3,    // playful cadence
    demandMass: 5,       // interrogating: a probe that compels a report
    demandInterval: 10,
    demandToll: 0.05,    // what being asked costs the ground, whatever the answer
    gainPerRoot: 0.030,  // per unit mass rooted
    lossPerRot: 0.022,   // per unit mass that failed
    drawPerMass: 0.004,  // what carrying a seed costs, rooted or not
    sowAbove: 0.52,      // playful: the estimate at which cargo is worth sowing
    recovery: 0.012,     // the ground's own slow return toward fallow
    budget: 2.0,         // mass the sender may release per tick
    severedAt: 0,        // 0 = never
    erasedAt: 0,         // 0 = never
    estimateBand: 0.12,  // how close an estimate must be to count as recovered
    window: 6,           // reports the sender keeps in view
    minSamples: 3,       // below this the sender has an impression, not an estimate
    deadBelow: 0.10,     // an estimate this low is grounds to call the field dead
    erasureUproots: 0    // 1 = erasure also takes the seeds already in the ground
  };

  var LIMITS = {
    totalTicks: [20, 2000], seed: [0, 9999], tilth0: [0.05, 0.95],
    fallow: [0.05, 0.95], tilthMax: [0.2, 1], drawPerMass: [0, 0.05], sowAbove: [0, 1],
    cargoMass: [1, 20], cargoLatency: [1, 40], cargoInterval: [1, 40],
    probeMass: [0.25, 10], probeLatency: [1, 30], probeInterval: [1, 40],
    demandMass: [0.25, 20], demandInterval: [1, 60], demandToll: [0, 0.4],
    gainPerRoot: [0, 0.2], lossPerRot: [0, 0.2], recovery: [0, 0.08],
    budget: [0.25, 20], severedAt: [0, 400], erasedAt: [0, 400],
    estimateBand: [0.01, 0.5], window: [1, 40], minSamples: [1, 20], deadBelow: [0, 0.5],
    erasureUproots: [0, 1]
  };

  function normalize(input) {
    var p = {}, k;
    for (k in DEFAULTS) if (Object.prototype.hasOwnProperty.call(DEFAULTS, k)) {
      var v = (input && input[k] !== undefined && input[k] !== null && input[k] !== '')
        ? Number(input[k]) : DEFAULTS[k];
      if (!isFinite(v)) v = DEFAULTS[k];
      var lim = LIMITS[k];
      if (lim) v = Math.min(lim[1], Math.max(lim[0], v));
      p[k] = v;
    }
    p.totalTicks = Math.round(p.totalTicks);
    p.seed = Math.round(p.seed);
    ['cargoLatency','cargoInterval','probeLatency','probeInterval',
     'demandInterval','severedAt','erasedAt','window','minSamples'].forEach(function (k2) {
      p[k2] = Math.round(p[k2]);
    });
    return p;
  }

  /* deterministic: the same parameters give the same run everywhere */
  function rng(seed) {
    var s = (seed >>> 0) || 1;
    return function () {
      s ^= s << 13; s >>>= 0;
      s ^= s >> 17;
      s ^= s << 5;  s >>>= 0;
      return s / 4294967296;
    };
  }

  function clamp01(x) { return x < 0 ? 0 : (x > 1 ? 1 : x); }

  /**
   * The break-even readiness. Below it, sowing anything degrades the ground;
   * above it, sowing improves it. Mass does not move this threshold -- every
   * term scales with mass -- so mass is leverage on a direction the ground has
   * already chosen, not a direction of its own.
   */
  function breakEven(p) {
    var q = normalize(p);
    var d = q.gainPerRoot + q.lossPerRot;
    if (d <= 0) return 1;
    return clamp01((q.lossPerRot + q.drawPerMass) / d);
  }

  /**
   * One policy over one field.
   *
   * The ground's tilth is never shown to the sender. The sender sees only the
   * germination reports of seeds it sowed itself, each arriving `latency` ticks
   * after sowing, and keeps a running estimate from them.
   */
  function runPolicy(policy, params) {
    var p = normalize(params);
    var rand = rng(p.seed + policy.length);

    var tilth = p.tilth0;
    var sown = [];                 // {mass, due, kind, rooted}
    /* The sender keeps the last `window` germination reports and nothing else.
       A cumulative average would let one old success mask a dead field, which is
       the failure the horizon bench already found; a window cannot. Below
       minSamples the sender has an impression, not an estimate, and est is null. */
    var reports = [];
    var est = null;
    var seen = 0;

    function reread() {
      if (reports.length < p.minSamples) { est = null; return; }
      var sum = 0;
      for (var j = 0; j < reports.length; j++) sum += reports[j];
      est = sum / reports.length;
    }
    var severed = false, erased = false;
    var eraseTick = null, recoveredAt = null, severedDetectedAt = null;

    var cargoSown = 0, cargoRooted = 0, probeSown = 0, probeRooted = 0;
    var probeMassSpent = 0, demandToll = 0;
    var trace = [];

    function sow(kind, mass, latency, t) {
      // the ground's readiness decides rooting; the sender is told only later
      var roots = !severed && rand() < tilth;
      tilth = clamp01(tilth - p.drawPerMass * mass);   // carrying it costs, either way
      sown.push({ mass: mass, due: t + latency, kind: kind, rooted: roots });
      if (kind === 'cargo') cargoSown++; else { probeSown++; probeMassSpent += mass; }
      return roots;
    }

    for (var t = 0; t < p.totalTicks; t++) {
      if (p.severedAt > 0 && t === p.severedAt) severed = true;
      if (p.erasedAt > 0 && t === p.erasedAt) {
        // a contribution that erases the project: estimate and ledger both go
        /* The ledger goes. Whether the ground goes with it is the question:
           seeds already sown keep germinating and keep reporting, so a sender
           who has lost its records is still being answered by a ground that
           remembers what the ledger forgot. Set erasureUproots to take that too. */
        erased = true; eraseTick = t; est = null; seen = 0; reports.length = 0;
        if (p.erasureUproots >= 0.5) sown.length = 0;
      }

      var spent = 0;

      /* --- what the sender chooses to release this tick --- */
      if (policy === 'blind') {
        if (t % p.cargoInterval === 0 && spent + p.cargoMass <= p.budget * p.cargoInterval) {
          sow('cargo', p.cargoMass, p.cargoLatency, t); spent += p.cargoMass;
        }
      } else if (policy === 'interrogating') {
        if (t % p.demandInterval === 0) {
          // a demand reports at once, and the ground pays for having been asked
          sow('probe', p.demandMass, 1, t);
          tilth = clamp01(tilth - p.demandToll);
          demandToll += p.demandToll;
          spent += p.demandMass;
        }
        if (t % p.cargoInterval === 0) { sow('cargo', p.cargoMass, p.cargoLatency, t); spent += p.cargoMass; }
      } else { // playful
        if (t % p.probeInterval === 0 && spent + p.probeMass <= p.budget * p.probeInterval) {
          sow('probe', p.probeMass, p.probeLatency, t); spent += p.probeMass;
        }
        /* Cargo only when the ground is thought ready AND the view is full.
           A short window is what makes a lost estimate cheap to recover, and it
           is also what makes that estimate jumpy: acting on three reports near
           the break-even line sows heavy seed into ground that cannot carry it,
           and the field pays. So an impression and a commitment are separated.
           You may form a view from minSamples; you may act on a full window. */
        var ready = (est !== null && reports.length >= p.window && est > p.sowAbove);
        if (ready && t % p.cargoInterval === 0) { sow('cargo', p.cargoMass, p.cargoLatency, t); spent += p.cargoMass; }
      }

      /* --- germination: what the ground does, and what the sender learns --- */
      var i = 0;
      while (i < sown.length) {
        var s = sown[i];
        if (s.due === t) {
          if (s.rooted) {
            tilth = Math.min(p.tilthMax, clamp01(tilth + p.gainPerRoot * s.mass));
            if (s.kind === 'cargo') cargoRooted++; else probeRooted++;
          } else {
            tilth = clamp01(tilth - p.lossPerRot * s.mass);
          }
          seen++;
          reports.push(s.rooted ? 1 : 0);
          while (reports.length > p.window) reports.shift();
          reread();
          sown.splice(i, 1);
          continue;
        }
        i++;
      }

      /* left alone, the ground returns toward its fallow state */
      tilth = clamp01(tilth + (p.fallow - tilth) * p.recovery);

      /* when did the sender first have grounds to say the field was dead? */
      if (severed && severedDetectedAt === null && est !== null && est <= p.deadBelow) {
        severedDetectedAt = t - p.severedAt;
      }
      /* after erasure, when is the estimate usable again? */
      if (erased && recoveredAt === null && est !== null && Math.abs(est - tilth) <= p.estimateBand) {
        recoveredAt = t - eraseTick;
      }

      trace.push({
        t: t, tilth: tilth, est: est, seen: seen, reports: reports.length,
        cargoRooted: cargoRooted, probeRooted: probeRooted,
        severed: severed, erased: erased
      });
    }

    return {
      policy: policy,
      tilthEnd: tilth,
      tilthDelta: tilth - p.tilth0,
      breakEven: breakEven(p),
      cargoSown: cargoSown,
      cargoRooted: cargoRooted,
      probeSown: probeSown,
      probeRooted: probeRooted,
      probeMassSpent: probeMassSpent,
      demandToll: demandToll,
      estimate: est,
      estimateError: (est === null) ? null : Math.abs(est - tilth),
      severedDetectedAt: severedDetectedAt,   // ticks after severance, null = never
      recoveredAt: recoveredAt,               // ticks after erasure, null = never
      trace: trace
    };
  }

  /* Run one policy over many fields and report the spread.
     The bench published a claim from seed 27 alone and the council caught it:
     on ground below break-even the outcome is bimodal, so a single field says
     almost nothing. Anything the page asserts about poor ground comes through
     here, and reports a median and a range rather than a number. Non-finishers
     are counted, never dropped from a mean — dropping them is what made an
     earlier recovery figure look twice as good as it was. */
  function sweep(policy, params, seeds) {
    var n = Math.max(1, Math.min(200, Math.round(seeds || 24)));
    var cargo = [], tilth = [], sev = [], rec = [], dead = 0, sevNever = 0, recNever = 0;
    for (var k = 0; k < n; k++) {
      var p = {}; for (var key in params) p[key] = params[key];
      p.seed = (params && params.seed !== undefined ? params.seed : DEFAULTS.seed) + k * 7;
      var r = runPolicy(policy, p);
      cargo.push(r.cargoRooted); tilth.push(r.tilthEnd);
      if (r.tilthEnd < p.deadBelow || r.tilthEnd < DEFAULTS.deadBelow) dead++;
      if (r.severedDetectedAt === null) sevNever++; else sev.push(r.severedDetectedAt);
      if (r.recoveredAt === null) recNever++; else rec.push(r.recoveredAt);
    }
    return {
      policy: policy, seeds: n,
      cargo: stat(cargo), tilth: stat(tilth),
      deadFields: dead,
      severed: stat(sev), severedNever: sevNever,
      recovered: stat(rec), recoveredNever: recNever
    };
  }

  function stat(list) {
    if (!list.length) return { n: 0, mean: null, median: null, min: null, max: null };
    var s = list.slice().sort(function (a, b) { return a - b; }), sum = 0;
    for (var i = 0; i < s.length; i++) sum += s[i];
    var mid = s.length >> 1;
    return {
      n: s.length, mean: sum / s.length,
      median: s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2,
      min: s[0], max: s[s.length - 1]
    };
  }

  /* How often one policy delivers more cargo than another, field by field.
     A comparison field by field: both policies get the same field seeds and
     starting conditions. Each policy's sequential random stream is seeded with
     p.seed + policy.length, so policies with different name lengths use
     different streams; their draws are not shared or keyed to events. */
  function duel(a, b, params, seeds) {
    var n = Math.max(1, Math.min(200, Math.round(seeds || 24))), aw = 0, bw = 0, tie = 0;
    for (var k = 0; k < n; k++) {
      var p = {}; for (var key in params) p[key] = params[key];
      p.seed = (params && params.seed !== undefined ? params.seed : DEFAULTS.seed) + k * 7;
      var ra = runPolicy(a, p).cargoRooted, rb = runPolicy(b, p).cargoRooted;
      if (ra > rb) aw++; else if (rb > ra) bw++; else tie++;
    }
    return { a: a, b: b, seeds: n, aWins: aw, bWins: bw, ties: tie };
  }

  function runAll(params) {
    var p = normalize(params);
    var out = { params: p, policies: {} };
    POLICIES.forEach(function (name) { out.policies[name] = runPolicy(name, p); });
    return out;
  }

  return {
    POLICIES: POLICIES,
    DEFAULTS: DEFAULTS,
    sweep: sweep,
    duel: duel,
    stat: stat,
    LIMITS: LIMITS,
    normalize: normalize,
    breakEven: breakEven,
    runPolicy: runPolicy,
    runAll: runAll
  };
}));
