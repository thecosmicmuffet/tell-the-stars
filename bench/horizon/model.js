/**
 * The horizon bench: one shared engine for the browser and Node.
 *
 * A sender releases packets across a one-way horizon. No per-packet receipt
 * returns unless the visitor switches receipts on for comparison. The sender
 * can only feel a delayed, noisy ambient pressure: the far field's unmet need.
 * That pressure falls when the field is fed, and also when the field dies or
 * the connection is severed.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.HorizonModel = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var POLICIES = ['receipt-bound', 'blind-broadcast', 'horizon-reading'];

  var DEFAULTS = {
    totalTicks: 120,
    seed: 26,
    capacity: 20,
    consumption: 0.4,
    flight: 2,
    delay: 3,
    noise: 0.03,
    window: 3,
    broadcastRate: 1,
    supply: 2,
    acks: false,
    fieldAlive: true,
    severedAt: null,
    severance: 'severed'
  };

  function preset(label, description, overrides) {
    return { label: label, description: description, params: Object.assign({}, DEFAULTS, overrides || {}) };
  }

  var PRESETS = {
    quiet: preset('Quiet harvest',
      'The far field is alive. Its demand falls as packets root, and rises again as the field consumes them.'),
    noisy: preset('Noisy channel',
      'The same living field, but the ambient pressure reaches the sender through heavy noise.',
      { noise: 0.35 }),
    falseStillness: preset('False stillness',
      'At tick 40 the ambient connection is severed. The far field still needs feeding, but its demand no longer reaches the sender.',
      { severedAt: 40, severance: 'severed' }),
    long: preset('Long horizon',
      'Packets take eight ticks to cross, and the ambient pressure takes eight more to return.',
      { flight: 8, delay: 8, totalTicks: 160 })
  };

  function num(value, fallback, min, max, integer) {
    var n = Number(value);
    if (value === null || value === undefined || value === '' || !isFinite(n)) n = fallback;
    n = Math.min(max, Math.max(min, n));
    return integer ? Math.round(n) : n;
  }

  function normalize(overrides) {
    var o = Object.assign({}, DEFAULTS, overrides || {});
    var severed = o.severedAt;
    return {
      totalTicks: num(o.totalTicks, DEFAULTS.totalTicks, 10, 1000, true),
      seed: num(o.seed, DEFAULTS.seed, 0, 4294967295, true) >>> 0,
      capacity: num(o.capacity, DEFAULTS.capacity, 1, 200, true),
      consumption: num(o.consumption, DEFAULTS.consumption, 0, 2, false),
      flight: num(o.flight, DEFAULTS.flight, 1, 50, true),
      delay: num(o.delay, DEFAULTS.delay, 0, 50, true),
      noise: num(o.noise, DEFAULTS.noise, 0, 1, false),
      window: num(o.window, DEFAULTS.window, 1, 20, true),
      broadcastRate: num(o.broadcastRate, DEFAULTS.broadcastRate, 0, 2, false),
      supply: num(o.supply, DEFAULTS.supply, 1, 4, true),
      acks: Boolean(o.acks),
      fieldAlive: Boolean(o.fieldAlive),
      severedAt: severed === null || severed === undefined || severed === '' ? null : num(severed, 1, 1, 1000, true),
      severance: o.severance === 'dead' ? 'dead' : 'severed'
    };
  }

  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }

  function random(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // The same ambient reading can come from a fed field or a silent one.
  function ambientPressure(stock, capacity, connected) {
    if (!connected) return 0;
    return clamp(1 - stock / capacity, 0, 1);
  }

  function runPolicy(policy, overrides) {
    if (POLICIES.indexOf(policy) === -1) throw new Error('Unknown policy: ' + policy);
    var cfg = normalize(overrides);
    var rng = random(cfg.seed);

    var generated = 0, held = 0, released = 0;
    var stock = 0, rooted = 0, consumed = 0, wasted = 0;
    var overflow = 0, lost = 0, chaff = 0;
    var acksReceived = 0, outstanding = 0;
    var stalledTicks = 0, hungryTicks = 0, falseSatisfactionTicks = 0;
    var consumptionCredit = 0, broadcastCredit = 0;
    var flight = [], ackQueue = [], recent = [];
    var emissions = [ambientPressure(0, cfg.capacity, cfg.fieldAlive && cfg.severedAt !== 1)];
    var smoothed = emissions[0];
    var history = [];
    var hunger = 0;

    for (var t = 1; t <= cfg.totalTicks; t++) {
      var cut = cfg.severedAt !== null && t >= cfg.severedAt;
      var dead = !cfg.fieldAlive || (cut && cfg.severance === 'dead');
      var connected = !dead && !cut;

      generated += cfg.supply;
      held += cfg.supply;

      // Packets land. A dead field takes none; a full field wastes the excess.
      var stillFlying = [];
      for (var i = 0; i < flight.length; i++) {
        var p = flight[i];
        if (p.arrives > t) {
          stillFlying.push(p);
          continue;
        }
        if (dead) {
          wasted++; lost++;
        } else if (stock + Math.floor(chaff) < cfg.capacity) {
          stock++; rooted++;
        } else {
          wasted++; overflow++;
          // An excess arrival leaves chaff that covers part of the ground for a while.
          chaff = Math.min(cfg.capacity, chaff + 1);
        }
        if (cfg.acks && !dead && connected) {
          ackQueue.push({ arrives: t + Math.max(1, cfg.delay) });
        }
      }
      flight = stillFlying;

      // Chaff clears gradually.
      chaff = Math.max(0, chaff - 0.5);

      // The far field consumes what has rooted.
      consumptionCredit += cfg.consumption;
      while (consumptionCredit >= 1 - 1e-9) {
        consumptionCredit -= 1;
        if (stock > 0) {
          stock--;
          consumed++;
        } else {
          hunger++;
        }
      }
      if (stock === 0) hungryTicks++;

      // Only an aggregate pressure crosses back, late and noisy.
      emissions.push(ambientPressure(stock, cfg.capacity, connected));
      var sourceTick = Math.max(0, t - cfg.delay);
      var jitter = (rng() * 2 - 1) * cfg.noise;
      var observed = clamp(emissions[sourceTick] + jitter, 0, 1);
      smoothed = t === 1 ? observed : smoothed * 0.65 + observed * 0.35;

      var remainingAcks = [];
      for (var a = 0; a < ackQueue.length; a++) {
        if (ackQueue[a].arrives <= t) {
          acksReceived++;
          if (policy === 'receipt-bound' && outstanding > 0) outstanding--;
        } else {
          remainingAcks.push(ackQueue[a]);
        }
      }
      ackQueue = remainingAcks;

      // The sender remembers its own recent releases. This is not a receipt.
      var memory = cfg.flight + cfg.delay;
      recent = recent.filter(function (r) { return t - r < memory; });

      var want = 0;
      var inferred = 'listening';
      if (policy === 'receipt-bound') {
        want = Math.min(1, Math.max(0, cfg.window - outstanding));
        if (outstanding >= cfg.window) {
          stalledTicks++;
          inferred = 'stalled';
        }
      } else if (policy === 'blind-broadcast') {
        broadcastCredit += cfg.broadcastRate;
        want = Math.floor(broadcastCredit + 1e-9);
        broadcastCredit -= want;
        inferred = 'fixed';
      } else {
        // Aim to keep the field around 80% of capacity.
        var target = 0.8 * cfg.capacity;
        var estimatedStock = (1 - smoothed) * cfg.capacity + recent.length;
        var deficit = target - estimatedStock;
        if (deficit >= 1) want = deficit >= 5 ? 2 : 1;
        if (smoothed <= 0.25 && recent.length === 0) inferred = 'satisfied';
        else if (want === 0) inferred = 'resting';
        else inferred = 'sending';
        if (inferred === 'satisfied' && (!connected)) falseSatisfactionTicks++;
      }

      var sent = Math.min(want, held);
      for (var s = 0; s < sent; s++) {
        flight.push({ arrives: t + cfg.flight });
        recent.push(t);
      }
      held -= sent;
      released += sent;
      if (policy === 'receipt-bound') outstanding += sent;

      history.push({
        tick: t,
        stock: stock,
        pressure: emissions[t],
        observed: observed,
        smoothed: smoothed,
        sent: sent,
        rooted: rooted,
        wasted: wasted,
        held: held,
        inFlight: flight.length,
        connected: connected,
        inferred: inferred
      });
    }

    return {
      policy: policy,
      params: cfg,
      generated: generated,
      held: held,
      released: released,
      inFlight: flight.length,
      stock: stock,
      rooted: rooted,
      consumed: consumed,
      wasted: wasted,
      overflow: overflow,
      lost: lost,
      acksReceived: acksReceived,
      outstanding: outstanding,
      stalledTicks: stalledTicks,
      hungryTicks: hungryTicks,
      hunger: hunger,
      falseSatisfactionTicks: falseSatisfactionTicks,
      efficiency: released ? rooted / released : 0,
      history: history
    };
  }

  function runAll(overrides) {
    var cfg = normalize(overrides);
    var out = { params: cfg };
    POLICIES.forEach(function (p) { out[p] = runPolicy(p, cfg); });
    return out;
  }

  function conserved(r) {
    return r.generated === r.held + r.inFlight + r.stock + r.consumed + r.wasted &&
      r.released === r.inFlight + r.rooted + r.wasted &&
      r.rooted === r.stock + r.consumed &&
      r.wasted === r.overflow + r.lost;
  }

  return {
    POLICIES: POLICIES,
    DEFAULTS: DEFAULTS,
    PRESETS: PRESETS,
    normalize: normalize,
    ambientPressure: ambientPressure,
    runPolicy: runPolicy,
    runAll: runAll,
    conserved: conserved
  };
}));
