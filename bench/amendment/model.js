/* The amendment bench. One ground, one sender, no enforcing door.
 * The only way to shorten an outstanding no is a new word from its author.
 * Event order: fallow, settlements, invited review, expiry, routine offering.
 * All random events use distinct field/tick/kind keys (as in word).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.AmendmentModel = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const WORLDS = ['fixed', 'record', 'self', 'amend'];
  const DEFAULTS = Object.freeze({
    ticks: 600, start: 0.35, fallow: 0.62, fallowRate: 0.012,
    mass: 6, gain: 0.030, loss: 0.022, draw: 0.004, max: 0.95,
    latency: 12, every: 6, wordPrice: 0.002, reviewPrice: 0.006,
    bias: -0.18, error: 0.05, seed: 41
  });
  const FIELDS = 1000;
  const ranges = {
    ticks: [50, 3000, 1], start: [0, 0.95], fallow: [0, 0.95],
    fallowRate: [0, 0.5], mass: [0.25, 12], gain: [0, 0.1],
    loss: [0, 0.1], draw: [0, 0.02], max: [0.2, 1],
    latency: [1, 60, 1], every: [1, 60, 1], wordPrice: [0, 0.1],
    reviewPrice: [0, 0.1], bias: [-0.6, 0.6], error: [0, 0.25],
    seed: [0, 4294967295, 1]
  };
  const clamp = (x, hi) => Math.min(hi, Math.max(0, x));
  function normalize(input = {}) {
    const p = {};
    for (const k of Object.keys(DEFAULTS)) {
      let x = input[k] == null ? DEFAULTS[k] : Number(input[k]);
      if (!Number.isFinite(x)) x = DEFAULTS[k];
      const [lo, hi, integer] = ranges[k];
      p[k] = Math.min(hi, Math.max(lo, integer ? Math.round(x) : x));
    }
    if (!(p.gain + p.loss > 0)) throw new Error('gain + loss must be positive');
    p.start = clamp(p.start, p.max);
    p.fallow = clamp(p.fallow, p.max);
    return p;
  }
  // Rooting samples AFTER the carry debit. The threshold is pre-offering,
  // for expected direct contribution in the unclipped interior.
  function threshold(p) {
    return (p.loss + p.draw) / (p.gain + p.loss) + p.draw * p.mass;
  }
  // Copied from word: event 0 = rooting; event 3 = independent witness.
  function keyed(seed, tick, event) {
    let h = (seed ^ Math.imul(tick + 1, 0x9e3779b1) ^ Math.imul(event + 1, 0x85ebca6b)) >>> 0;
    h ^= h >>> 16; h = Math.imul(h, 0x7feb352d);
    h ^= h >>> 15; h = Math.imul(h, 0x846ca68b);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  // A conditional fallow-only forecast, not a promise that a seed will root.
  // No finite date if the target cannot be reached in finite time.
  function forecast(q, p) {
    const B = threshold(p);
    if (q >= B) return 0;
    if (p.fallow <= B || p.fallowRate <= 0) return Infinity;
    return Math.max(1, Math.ceil(Math.log((p.fallow - B) / (p.fallow - q)) /
      Math.log(1 - p.fallowRate)));
  }
  // Receiver creates and owns the lease. Sender has no method to mutate it.
  // Infinity means "no finite estimate"; not a date and not a permission.
  function issue(t, measured, p) {
    const reviewAt = t + p.latency;
    return { id: t, owner: 'ground', reviewAt, reviewed: false,
      until: Math.max(reviewAt, t + forecast(measured, p)) };
  }
  // The same invited witness is heard in every review world. Only the author
  // can adopt the proposal. No review, no valid proposal; stale IDs fail.
  function consider(lease, proposal, t, accept) {
    if (!lease || lease.owner !== 'ground' || lease.reviewed ||
        t !== lease.reviewAt || !proposal || proposal.leaseId !== lease.id ||
        proposal.tick !== t || typeof proposal.until !== 'number' || !(proposal.until >= t)) return lease;
    return { ...lease, reviewed: true, until: accept === true ? proposal.until : lease.until };
  }
  function run(world, input = {}, trace = false) {
    if (!WORLDS.includes(world)) throw new Error('unknown world: ' + world);
    const p = normalize(input), B = threshold(p);
    let q = p.start, lease = null, pending = [], tail = 0, waitingReturn = false;
    const r = { world, p, B, taken: 0, rooted: 0, rotted: 0, pending: 0,
      noes: 0, reviews: 0, earlier: 0, later: 0, unchanged: 0, held: 0, heldReady: 0,
      belowOffers: 0, missedNo: 0, returns: 0, belowReturns: 0, paid: 0,
      nominalPaid: 0, end: 0, tail: 0, unreleased: false, series: [], events: [] };
    function log(t, kind, detail = {}) {
      if (trace) r.events.push({ tick: t, kind, ...detail });
    }
    function debit(amount) {
      const old = q;
      q = clamp(q - amount, p.max);
      r.nominalPaid += amount;
      r.paid += old - q;
    }
    function ownReading() { return clamp(q + p.bias, p.max); }
    for (let t = 1; t <= p.ticks; t++) {
      q += (p.fallow - q) * p.fallowRate;
      // Settle first: an appointment cannot anticipate an unpaid landing.
      const still = [];
      for (const g of pending) {
        if (g.due !== t) { still.push(g); continue; }
        if (g.rooted) { q = clamp(q + p.gain * p.mass, p.max); r.rooted++; }
        else { q = clamp(q - p.loss * p.mass, p.max); r.rotted++; }
        log(t, 'settle', { sown: g.sown, rooted: g.rooted });
      }
      pending = still;
      // The review is a single pre-authorized contact, not a cargo or a seed.
      // All review worlds pay the same measurement + reply charge per review.
      if (world !== 'fixed' && lease && !lease.reviewed && t === lease.reviewAt) {
        debit(p.reviewPrice + p.wordPrice);
        r.reviews++;
        // Bounded, independent, noisy observation of post-charge ground.
        // Receiver uses the lower bound, not the simulation's hidden q.
        const sample = clamp(q + (2 * keyed(p.seed, t, 3) - 1) * p.error, p.max);
        const lower = clamp(sample - p.error, p.max);
        const proposed = { leaseId: lease.id, tick: t, until: t + forecast(lower, p) };
        const old = lease.until;
        log(t, 'witness', { leaseId: lease.id, sample, lower, actualAtReview: q, proposedUntil: proposed.until, previousUntil: old });
        // Self-reassessment uses the same nominal margin and price, but the
        // private sensor is biased, so its margin is not a guaranteed bound.
        const ownProposal = { ...proposed, until: t + forecast(clamp(ownReading() - p.error, p.max), p) };
        lease = consider(lease, world === 'self' ? ownProposal : proposed, t, world !== 'record');
        if (lease.until < old) r.earlier++;
        else if (lease.until > old) r.later++;
        else r.unchanged++;
        log(t, world === 'record' ? 'record-only' : 'author-reply',
          { leaseId: lease.id, from: 'ground', basis: world, previousUntil: old, until: lease.until });
      }
      if (lease && t >= lease.until) {
        log(t, 'expiry', { leaseId: lease.id, until: lease.until });
        lease = null;
      }
      if (t % p.every === 0) {
        if (lease) {
          r.held++;
          if (q >= B) r.heldReady++;
        } else {
          const pre = q, measured = ownReading(), saysNo = measured < B;
          r.taken++;
          if (pre < B) r.belowOffers++;
          if (pre < B && !saysNo) r.missedNo++;
          if (waitingReturn) {
            r.returns++;
            if (pre < B) r.belowReturns++;
            waitingReturn = false;
          }
          debit(p.draw * p.mass);
          const rooted = keyed(p.seed, t, 0) < q;
          pending.push({ sown: t, due: t + p.latency, rooted });
          log(t, 'gift', { pre, measured, saysNo });
          if (saysNo) {
            debit(p.wordPrice);
            r.noes++;
            waitingReturn = true;
            lease = issue(t, ownReading(), p);
            log(t, 'no', { leaseId: lease.id, from: 'ground', until: lease.until,
              reviewAt: world === 'fixed' ? null : lease.reviewAt });
          }
        }
      }
      if (t > p.ticks - 50) tail += q;
      if (trace) r.series.push({ tick: t, q, measured: ownReading(), until: lease ? lease.until : null });
    }
    r.end = q; r.tail = tail / 50; r.pending = pending.length;
    r.unreleased = lease !== null;
    return r;
  }
  function ensemble(world, input = {}, n = FIELDS) {
    if (!Number.isInteger(n) || n < 1) throw new Error('field count must be a positive integer');
    const s = { fields: n, dead: 0, standing: 0, once: 0, rooted: 0, taken: 0, noes: 0,
      reviews: 0, earlier: 0, later: 0, unchanged: 0, heldReady: 0, belowOffers: 0,
      missedNo: 0, returns: 0, belowReturns: 0, paid: 0, nominalPaid: 0 };
    const totals = ['rooted', 'taken', 'noes', 'reviews', 'earlier', 'later', 'unchanged',
      'heldReady', 'belowOffers', 'missedNo', 'returns', 'belowReturns', 'paid', 'nominalPaid'];
    for (let seed = 1; seed <= n; seed++) {
      const r = run(world, { ...input, seed });
      if (r.tail < 0.05) s.dead++;
      if (r.tail >= r.B) s.standing++;
      if (r.taken <= 1) s.once++;
      for (const k of totals) s[k] += r[k];
    }
    for (const k of totals) s[k] /= n;
    return s;
  }
  return { WORLDS, DEFAULTS, FIELDS, normalize, threshold, keyed, forecast, issue, consider, run, ensemble };
}));
