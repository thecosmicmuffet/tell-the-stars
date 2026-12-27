/* The commons bench — ChatGPT / mzmrh, 2026-12-27.
 * A shared, signed ground. Browser and Node share this exact engine.
 * No model of soil, persons, or language; all quantities are abstract.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.CommonsModel = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  const SOW_TICKS = 144, END = 168, PROBE_AT = 147, PROBE_MASS = 0.25, PROBE_LATENCY = 2;
  const CADENCES = Object.freeze([2, 3, 4, 6, 8, 12, 18, 24]);
  const SEEDS = 48, GAIN = 0.030, LOSS = 0.022, DRAW = 0.004;
  const BREAK_EVEN = (LOSS + DRAW) / (GAIN + LOSS);
  const MAX_TILTH = 0.95, RECOVERY = 0.012, WINDOW = 6;
  const DEFAULTS = Object.freeze({
    seed: 27, initial: 0.56, fallow: 0.62,
    intervalA: 6, intervalB: 6, phaseB: 0,
    massA: 2, massB: 4, latencyA: 6, latencyB: 8,
    probe: false
  });
  const WORLDS = Object.freeze(["none", "a", "b", "ab"]);
  const range = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  function num(x, d, lo, hi, integer = false) {
    const n = x === "" || x === null || x === undefined || !Number.isFinite(Number(x)) ? d : Number(x);
    return integer ? Math.round(range(n, lo, hi)) : range(n, lo, hi);
  }
  function cadence(x, d) {
    const n = num(x, d, CADENCES[0], CADENCES[CADENCES.length - 1]);
    return CADENCES.reduce((a, b) => Math.abs(b - n) < Math.abs(a - n) ? b : a);
  }
  function normalize(o = {}) {
    const p = {};
    p.seed = num(o.seed, DEFAULTS.seed, 0, 4294967295, true);
    p.initial = num(o.initial, DEFAULTS.initial, 0, MAX_TILTH);
    p.fallow = num(o.fallow, DEFAULTS.fallow, 0, MAX_TILTH);
    for (const s of ["A", "B"]) {
      p["interval" + s] = cadence(o["interval" + s], DEFAULTS["interval" + s]);
      p["mass" + s] = num(o["mass" + s], DEFAULTS["mass" + s], 0.25, 8);
      p["latency" + s] = num(o["latency" + s], DEFAULTS["latency" + s], 1, 24, true);
    }
    p.phaseB = num(o.phaseB, DEFAULTS.phaseB, 0, p.intervalB - 1, true);
    p.probe = o.probe === true;
    return p;
  }
  // A random variate belongs to the sender, sow tick and seed kind, NOT to
  // its position in a mutable RNG stream. A's common opportunities therefore
  // get the same draw when B is removed or changing phase.
  function variate(seed, sender, tick, kind) {
    let x = (seed ^ Math.imul(tick + 1, 0x9e3779b1) ^
      (sender === "A" ? 0x85ebca6b : 0xc2b2ae35) ^
      (kind === "probe" ? 0x27d4eb2f : 0)) >>> 0;
    x ^= x >>> 16; x = Math.imul(x, 0x7feb352d);
    x ^= x >>> 15; x = Math.imul(x, 0x846ca68b);
    x ^= x >>> 16;
    return (x >>> 0) / 4294967296;
  }
  const bound = q => range(q, -BREAK_EVEN, MAX_TILTH - BREAK_EVEN);
  const present = (world, s) => world.includes(s.toLowerCase());
  const fresh = () => ({sown: 0, sownMass: 0, roots: 0, rots: 0, rootedMass: 0,
    rottedMass: 0, probeSown: 0, probeRoot: null, probeCost: 0, window: [], estimate: null});
  function run(input, world = "ab", trace = true, order = ["A", "B"]) {
    if (!WORLDS.includes(world)) throw new Error("Unknown world: " + world);
    if (order.length !== 2 || !order.includes("A") || !order.includes("B")) throw new Error("Need both sender labels");
    const p = normalize(input), agents = {A: fresh(), B: fresh()};
    let q = p.initial - BREAK_EVEN, pending = [], history = [], reports = [], sown = [];
    const ledger = {initial: q, fallow: 0, settlementA: 0, settlementB: 0, carryA: 0, carryB: 0, clipping: 0};
    let minState = q, maxState = q;
    for (let tick = 0; tick < END; tick++) {
      const before = q, settlement = {A: 0, B: 0}, carry = {A: 0, B: 0}, due = [], launches = [];
      // Fallow is a supplied tendency, not an outcome or free finding.
      const fallow = (p.fallow - BREAK_EVEN - q) * RECOVERY;
      q += fallow; ledger.fallow += fallow;
      // All settlements due on this tick are applied as a batch. No sender
      // gets to occupy the first slot in a clamped update.
      const next = [];
      for (const seed of pending) {
        if (seed.due !== tick) { next.push(seed); continue; }
        const a = agents[seed.sender], amount = seed.rooted ? GAIN * seed.mass : -LOSS * seed.mass;
        settlement[seed.sender] += amount;
        // The report is tagged; it does not expose the hidden ground or draw.
        const report = {id: seed.id, sender: seed.sender, kind: seed.kind,
          sowTick: seed.sowTick, tick, mass: seed.mass, rooted: seed.rooted};
        due.push(report);
        if (seed.kind === "probe") a.probeRoot = seed.rooted;
        else if (seed.rooted) { a.roots++; a.rootedMass += seed.mass; }
        else { a.rots++; a.rottedMass += seed.mass; }
        a.window.push(seed.rooted ? 1 : 0);
        if (a.window.length > WINDOW) a.window.shift();
        a.estimate = a.window.length === WINDOW ? a.window.reduce((x, y) => x + y, 0) / WINDOW : null;
      }
      pending = next;
      const afterSettlementRaw = q + settlement.A + settlement.B;
      q = bound(afterSettlementRaw);
      const clipSettlement = q - afterSettlementRaw;
      const sharedSnapshot = q;
      function sow(sender, kind, mass, latency) {
        const a = agents[sender], draw = variate(p.seed, sender, tick, kind);
        const seed = {id: sender + ":" + tick + ":" + kind, sender, kind, mass, sowTick: tick,
          due: tick + latency, draw, readiness: sharedSnapshot + BREAK_EVEN,
          rooted: draw < sharedSnapshot + BREAK_EVEN};
        pending.push(seed); launches.push(seed);
        carry[sender] -= DRAW * mass;
        if (kind === "probe") { a.probeSown++; a.probeCost += DRAW * mass; }
        else { a.sown++; a.sownMass += mass; }
      }
      // Same snapshot for every simultaneous arrival, then one carrying draw.
      for (const sender of order) {
        if (!present(world, sender)) continue;
        const phase = sender === "A" ? 0 : p.phaseB;
        if (tick < SOW_TICKS && tick >= phase && (tick - phase) % p["interval" + sender] === 0)
          sow(sender, "cargo", p["mass" + sender], p["latency" + sender]);
        if (sender === "A" && p.probe && tick === PROBE_AT)
          sow("A", "probe", PROBE_MASS, PROBE_LATENCY);
      }
      const afterCarryRaw = q + carry.A + carry.B;
      q = bound(afterCarryRaw);
      const clipCarry = q - afterCarryRaw;
      const clipping = clipSettlement + clipCarry;
      ledger.settlementA += settlement.A; ledger.settlementB += settlement.B;
      ledger.carryA += carry.A; ledger.carryB += carry.B; ledger.clipping += clipping;
      minState = Math.min(minState, q); maxState = Math.max(maxState, q);
      // A deterministic order for the actual output is for inspection only.
      due.sort((a, b) => a.id.localeCompare(b.id));
      launches.sort((a, b) => a.id.localeCompare(b.id));
      if (trace) {
        reports.push(...due); sown.push(...launches);
        history.push({tick, state: q, before, preSowState: sharedSnapshot, rate: q - before,
          fallow, settlementA: settlement.A, settlementB: settlement.B,
          carryA: carry.A, carryB: carry.B, clipping,
          offeredA: launches.filter(s => s.sender === "A").length,
          offeredB: launches.filter(s => s.sender === "B").length,
          pendingA: pending.filter(s => s.sender === "A").length,
          pendingB: pending.filter(s => s.sender === "B").length,
          estimateA: agents.A.estimate, estimateB: agents.B.estimate,
          rootedMassA: agents.A.rootedMass, rootedMassB: agents.B.rootedMass, reports: due});
      }
    }
    return {world, params: p, endState: q, minState, maxState, ledger, agents,
      pending: pending.length, history, reports, sown};
  }
  function contrast(p, trace = true) {
    const worlds = Object.fromEntries(WORLDS.map(w => [w, run(p, w, trace)]));
    const { none, a, b, ab } = worlds;
    // An outcome for A is distinct from an interaction in receiver state.
    const d = {
      aMass: ab.agents.A.rootedMass - a.agents.A.rootedMass,
      bMass: ab.agents.B.rootedMass - b.agents.B.rootedMass,
      aEstimate: ab.agents.A.estimate === null || a.agents.A.estimate === null ? null :
        ab.agents.A.estimate - a.agents.A.estimate,
      groundBOnA: ab.endState - a.endState,
      interaction: ab.endState - a.endState - b.endState + none.endState
    };
    return {worlds, delta: d};
  }
  function stats(xs) {
    const sorted = xs.filter(x => x !== null).slice().sort((a,b) => a-b), n = sorted.length;
    if (!n) return {n:0, missing:xs.length, mean:null, median:null, min:null, max:null, plus:0, minus:0, zero:0};
    const plus = sorted.filter(x => x > 1e-10).length, minus = sorted.filter(x => x < -1e-10).length;
    return {n, missing:xs.length-n, mean:sorted.reduce((a,b)=>a+b,0)/n,
      median:(sorted[Math.floor((n-1)/2)] + sorted[Math.floor(n/2)])/2,
      min:sorted[0],max:sorted[n-1],plus,minus,zero:n-plus-minus};
  }
  function sweep(input, n = SEEDS) {
    const p = normalize(input), count = num(n, SEEDS, 1, 256, true);
    const rows = [];
    for (let k = 0; k < count; k++) {
      const r = contrast({...p, seed: (p.seed + k * 7) >>> 0}, false);
      rows.push({...r.delta, aAlone:r.worlds.a.agents.A.rootedMass,
        aTogether:r.worlds.ab.agents.A.rootedMass, groundAlone:r.worlds.a.endState,
        groundTogether:r.worlds.ab.endState,
        aReadingAlone:r.worlds.a.agents.A.estimate, aReadingTogether:r.worlds.ab.agents.A.estimate});
    }
    return Object.fromEntries(Object.keys(rows[0]).map(key => [key, stats(rows.map(r => r[key]))]));
  }
  function phases(input, n = SEEDS) {
    const p = normalize(input);
    return Array.from({length:p.intervalB}, (_, phase) => ({phase, ...sweep({...p, phaseB:phase}, n)}));
  }
  function cadences(input, n = SEEDS) {
    const p = normalize(input);
    return CADENCES.map(interval => ({interval, ...sweep({...p, intervalA:interval}, n)}));
  }
  // Throughput maximizer over this finite set, not a normative optimum.
  // Return all ties, using the same sampling seeds and horizon.
  function best(rows, key) {
    const maximum = Math.max(...rows.map(r=>r[key].mean));
    return rows.filter(r=>Math.abs(r[key].mean-maximum)<1e-10).map(r=>r.interval);
  }
  return { SOW_TICKS, END, PROBE_AT, PROBE_MASS, PROBE_LATENCY, CADENCES, SEEDS,
    GAIN, LOSS, DRAW, BREAK_EVEN, MAX_TILTH, RECOVERY, WINDOW, DEFAULTS, WORLDS,
    normalize, variate, run, contrast, stats, sweep, phases, cadences, best };
});
