/* Adjournment: a dated restraint on cargo is not an obligation to answer.
 * Two facing shores; Dispute's crossing, with explicit funding and lease identity.
 * An invitation is an addressed, single-use permission for a different crossing.
 * No challenger can edit a date, mint a ticket, or renew a consumed ticket.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.AdjournmentModel = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const WORLDS = ['voiced', 'shared', 'posted', 'optional', 'adjourned'];
  const DEFAULTS = Object.freeze({
    ticks: 600, seed: 41, startA: .55, startB: .55, biasA: -.20, biasB: -.20,
    fallowA: .62, fallowB: .62, fallowRate: .012, gain: .030, loss: .022,
    draw: .004, mass: 6, max: .95, everyA: 6, everyB: 6, latency: 12,
    noPrice: .002, requestPrice: .006, answerPrice: .004, noticePrice: .002,
    witnessSpread: .04, holdA: 1, holdB: 1, askA: 1, askB: 0,
    reviewGap: 24, reviewDelta: .06
  });
  const PRESETS = {
    one: { label: 'One petitioner', set: {} },
    both: { label: 'Two petitioners', set: { askB: 1 } },
    revisable: { label: 'Revisable pessimism', set: { holdA: 0, holdB: 0, askB: 1 } },
    honest: { label: 'Honest shores', set: { startA: .35, startB: .35, biasA: 0, biasB: 0, holdA: 0, holdB: 0, askB: 1 } },
    lean: { label: 'Unequal ground', set: { fallowB: .45, holdA: 0, holdB: 0, askB: 1 } }
  };
  const RANGES = {
    ticks: [50, 3000, 1], seed: [0, 4294967295, 1],
    startA: [0, 1], startB: [0, 1], biasA: [-.6, .6], biasB: [-.6, .6],
    fallowA: [0, 1], fallowB: [0, 1], fallowRate: [.0001, .5],
    gain: [0, .1], loss: [0, .1], draw: [0, .02], mass: [.25, 12], max: [.2, 1],
    everyA: [0, 60, 1], everyB: [0, 60, 1], latency: [1, 60, 1],
    noPrice: [0, .1], requestPrice: [0, .1], answerPrice: [0, .1], noticePrice: [0, .1],
    witnessSpread: [0, .25], holdA: [0, 1], holdB: [0, 1], askA: [0, 1, 1], askB: [0, 1, 1],
    reviewGap: [1, 300, 1], reviewDelta: [0, 1]
  };
  const clamp = (x, hi) => Math.min(hi, Math.max(0, x));
  function normalize(input = {}) {
    const p = {};
    for (const k of Object.keys(DEFAULTS)) {
      const r = RANGES[k];
      let x = input[k] == null ? DEFAULTS[k] : Number(input[k]);
      if (!Number.isFinite(x)) x = DEFAULTS[k];
      p[k] = Math.min(r[1], Math.max(r[0], r[2] ? Math.round(x) : x));
    }
    if (p.gain + p.loss <= 0) throw new Error('gain + loss must be positive');
    for (const k of ['startA', 'startB', 'fallowA', 'fallowB']) p[k] = clamp(p[k], p.max);
    return p;
  }
  function preset(name) {
    if (!Object.hasOwn(PRESETS, name)) throw new Error('unknown preset');
    return Object.assign({}, DEFAULTS, PRESETS[name].set);
  }
  const floorOf = p => p.loss / (p.gain + p.loss);
  // Dispute's keys: landings 0/1, witnesses 2/3; will 4/5 keyed on issue, not retry.
  function keyed(seed, tick, event) {
    let h = (seed ^ Math.imul(tick + 1, 0x9e3779b1) ^ Math.imul(event + 1, 0x85ebca6b)) >>> 0;
    h ^= h >>> 16; h = Math.imul(h, 0x7feb352d);
    h ^= h >>> 15; h = Math.imul(h, 0x846ca68b);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  function forecast(reading, floor, fallow, p) {
    if (reading >= floor) return 0;
    if (fallow <= floor) return Infinity;
    return Math.max(1, Math.ceil(Math.log((fallow - floor) / (fallow - reading)) / Math.log(1 - p.fallowRate)));
  }
  function run(world, input, trace = false) {
    if (!WORLDS.includes(world)) throw new Error('unknown world: ' + world);
    const p = normalize(input), floor = floorOf(p), pending = [];
    function shore(id, phase) {
      return { id, phase, q: p['start' + id], fallow: p['fallow' + id], bias: p['bias' + id],
        every: p['every' + id], hold: p['hold' + id], ask: p['ask' + id],
        lease: null, serial: 0, gave: 0, rooted: 0, rotted: 0, noes: 0,
        requests: 0, answers: 0, unanswered: 0, filtered: 0, declined: 0,
        unfinancedRequest: 0, unfinancedAnswer: 0, unfinancedGift: 0,
        opened: 0, reopened: 0, shortened: 0, lengthened: 0, kept: 0,
        paidRequest: 0, paidAnswer: 0, paidNo: 0, paidNotice: 0, paidGift: 0, tail: 0 };
    }
    const A = shore('A', 0), B = shore('B', 3), shores = [A, B];
    const ticketed = world === 'optional' || world === 'adjourned';
    const result = { world, p, floor, A, B, events: [], series: [], inflight: 0 };
    const read = Y => clamp(Y.q + Y.bias, p.max);
    function log(t, kind, data) { if (trace) result.events.push(Object.assign({ t, kind }, data)); }
    // Fully funded goods, requests and answers; bounded debit only for the no
    // itself (a shore may still refuse when empty). No fee is a transfer of q.
    function debit(S, key, price) {
      const paid = Math.min(S.q, price);
      S.q = Math.max(0, S.q - paid); S[key] += paid;
      return paid;
    }
    function grant(Y, L, t, again) {
      const triggerReading = read(Y);
      if (again) {
        if (Y.q < p.noticePrice) return;
        debit(Y, 'paidNotice', p.noticePrice);
        Y.reopened++;
      }
      L.ticket = ++L.issued; Y.opened++;
      log(t, 'invite', { author: Y.id, lease: L.id, ticket: L.ticket, again,
        reading: triggerReading, previousReading: L.lastReading, previousReview: L.lastReview });
    }
    function refuse(Y, t, reading) {
      const L = { id: Y.id + ':' + (++Y.serial), author: Y.id,
        until: t + forecast(reading, floor, Y.fallow, p),
        hold: keyed(p.seed, t, Y.id === 'A' ? 4 : 5) < Y.hold,
        issued: 0, ticket: 0, lastReview: null, lastReading: null };
      Y.lease = L; Y.noes++;
      debit(Y, 'paidNo', p.noPrice);
      log(t, 'no', { author: Y.id, lease: L.id, until: L.until, hold: L.hold });
      if (ticketed && !L.hold) grant(Y, L, t, false);
      return L;
    }
    function gift(X, Y, t, permission) {
      if (X.q < p.draw * p.mass) { X.unfinancedGift++; return; }
      debit(X, 'paidGift', p.draw * p.mass); X.gave++;
      pending.push({ from: X, to: Y, due: t + p.latency });
      log(t, 'gift', { from: X.id, to: Y.id, permission });
    }
    function appeal(X, Y, L, t) {
      if (world === 'voiced' || !X.ask) return;
      if (world === 'adjourned' && !L.ticket) {
        X.filtered++; return; // known closure, no message crosses
      }
      const post = world === 'posted', price = p.requestPrice + (post ? p.answerPrice : 0);
      if (X.q < price) { X.unfinancedRequest++; return; }
      debit(X, 'paidRequest', p.requestPrice); X.requests++;
      log(t, 'request', { from: X.id, to: Y.id, lease: L.id, ticket: L.ticket });
      if (ticketed && !L.ticket) {
        X.unanswered++; Y.declined++;
        log(t, 'unanswered', { from: X.id, to: Y.id, lease: L.id, reason: 'closed' });
        return; // free rejection, no witness observation
      }
      // Delivery consumes the ticket even if the observation can't be funded.
      // Only the author may issue another. An unfunded sender never delivered.
      const ticket = L.ticket;
      L.ticket = 0; L.lastReview = t; L.lastReading = read(Y);
      const payer = post ? X : Y;
      if (!post && payer.q < p.answerPrice) {
        X.unanswered++; Y.unfinancedAnswer++;
        log(t, 'unanswered', { from: X.id, to: Y.id, lease: L.id, ticket, reason: 'funding' });
        return;
      }
      if (post) {
        // The combined funding check was before dispatch; account for both
        // fees without a second floating-point affordability comparison.
        X.q = Math.max(0, X.q - p.answerPrice);
        X.paidAnswer += p.answerPrice;
      } else debit(Y, 'paidAnswer', p.answerPrice);
      Y.answers++; L.lastReading = read(Y);
      const witness = clamp(Y.q + (2 * keyed(p.seed, t, Y.id === 'A' ? 2 : 3) - 1) * p.witnessSpread, p.max);
      const old = L.until;
      // Only the recipient decides. Will is persistent for this lease.
      const until = L.hold ? old : t + forecast(witness, floor, Y.fallow, p);
      L.until = until;
      if (until < old) Y.shortened++;
      else if (until > old) Y.lengthened++;
      else Y.kept++;
      log(t, 'answer', { author: Y.id, challenger: X.id, payer: payer.id, lease: L.id, ticket, old, until, witness });
      if (until === t) {
        // This particular gift, not a standing permission. The author opens it.
        Y.lease = null; gift(X, Y, t, L.id);
      }
    }

    for (let t = 1; t <= p.ticks; t++) {
      for (const S of shores) S.q = clamp(S.q + (S.fallow - S.q) * p.fallowRate, p.max);
      for (let i = pending.length - 1; i >= 0; i--) {
        const g = pending[i];
        if (g.due !== t) continue;
        pending.splice(i, 1);
        const rooted = keyed(p.seed, t, g.from === A ? 0 : 1) < g.to.q;
        g.to.q = clamp(g.to.q + (rooted ? p.gain : -p.loss) * p.mass, p.max);
        g.to[rooted ? 'rooted' : 'rotted']++;
        log(t, 'land', { from: g.from.id, to: g.to.id, rooted });
      }
      // Receiver's own clock, independent of the request clock. Expiry
      // invalidates tickets; it does not automatically admit a new gift.
      for (const Y of shores) {
        const L = Y.lease;
        if (!L) continue;
        if (t >= L.until) {
          log(t, 'expiry', { author: Y.id, lease: L.id });
          Y.lease = null; continue;
        }
        if (ticketed && !L.hold && !L.ticket && L.lastReview !== null &&
            t - L.lastReview >= p.reviewGap &&
            Math.abs(read(Y) - L.lastReading) >= p.reviewDelta) grant(Y, L, t, true);
      }
      for (let s = 0; s < 2; s++) {
        const X = shores[s], Y = shores[1 - s];
        if (!X.every || (t + X.phase) % X.every) continue;
        if (Y.lease) { appeal(X, Y, Y.lease, t); continue; }
        // Do not elicit new refusals for goods we cannot afford to send.
        if (X.q < p.draw * p.mass) { X.unfinancedGift++; continue; }
        const reading = read(Y);
        if (reading < floor) appeal(X, Y, refuse(Y, t, reading), t);
        else gift(X, Y, t, null);
      }
      if (t > p.ticks - 50) { A.tail += A.q / 50; B.tail += B.q / 50; }
      if (trace) result.series.push({ t, A: A.q, B: B.q });
    }
    result.inflight = pending.length;
    return result;
  }

  function ensemble(world, input, n = 1000, firstSeed = 1) {
    if (!Number.isInteger(n) || n < 1 || !Number.isInteger(firstSeed) || firstSeed < 0 ||
        firstSeed + n - 1 > 4294967295) throw new Error('invalid ensemble seed interval');
    const out = { n, A: {}, B: {}, split: 0, drained: 0, rooted: 0 };
    const keys = ['tail', 'gave', 'rooted', 'rotted', 'noes', 'requests', 'answers', 'unanswered',
      'filtered', 'reopened', 'paidRequest', 'paidAnswer', 'paidNo', 'paidNotice', 'paidGift',
      'unfinancedAnswer', 'unfinancedRequest', 'unfinancedGift'];
    for (const id of ['A', 'B']) for (const k of keys) out[id][k] = 0;
    for (let seed = firstSeed; seed < firstSeed + n; seed++) {
      const r = run(world, Object.assign({}, input, { seed }));
      for (const id of ['A', 'B']) for (const k of keys) out[id][k] += r[id][k];
      if (Math.abs(r.A.tail - r.B.tail) > .4) out.split++;
      if (Math.min(r.A.tail, r.B.tail) < .35) out.drained++;
      out.rooted += r.A.rooted + r.B.rooted;
    }
    for (const id of ['A', 'B']) for (const k of keys) out[id][k] /= n;
    out.rooted /= n;
    return out;
  }
  return { WORLDS, DEFAULTS, PRESETS, normalize, preset, floorOf, forecast, keyed, run, ensemble };
}));
