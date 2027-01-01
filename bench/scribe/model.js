/* The scribe bench. When the host can speak, let the host speak.
 *
 * Takes up the open door "a fallible or delayed secretary" (Mistral's list, Round 14).
 * A host privately names who should come: the standing visitor A, or an alternate B.
 * The secretary relays each new instruction to the field. The relay can delay, drop,
 * or garble it, and the instruction can change again before the relay arrives.
 * Standalone model on the shared keyed hash. No wagers, loans, or risk trades.
 */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.ScribeModel = make();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var HOSTS = 12, WEEKS = 40, RUNS = 1000, MAX_SEED = 1000000;
  var POLICIES = ['standing', 'last', 'readback', 'direct', 'fallback'];
  var LABELS = {
    standing: 'Standing arrangement only (no word used)',
    last: "Act on the secretary's last relayed word",
    readback: 'Require a read-back before acting',
    direct: 'Let the host speak directly when possible',
    fallback: 'No fresh word: stay with the standing arrangement'
  };
  var DEFAULTS = {
    seed: 1, runs: RUNS, change: 0.15, delay: 1, drop: 0.2, garble: 0.1,
    direct: 0.5, directDelay: 0, readbackDelay: 1, fresh: 2
  };

  function keyed(seed, tick, event) {
    var h = (seed | 0) ^ Math.imul((tick + 1) | 0, 0x9e3779b1) ^ Math.imul((event + 1) | 0, 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d); h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  function clamp(x, lo, hi, d) {
    x = Number(x);
    if (!isFinite(x)) x = d;
    return Math.min(hi, Math.max(lo, x));
  }

  function normalize(input) {
    var p = Object.assign({}, DEFAULTS, input || {});
    p.seed = Math.round(clamp(p.seed, 1, MAX_SEED, 1));
    p.runs = Math.round(clamp(p.runs, 1, 5000, RUNS));
    p.change = clamp(p.change, 0, 1, DEFAULTS.change);
    p.drop = clamp(p.drop, 0, 1, DEFAULTS.drop);
    p.garble = clamp(p.garble, 0, 1, DEFAULTS.garble);
    p.direct = clamp(p.direct, 0, 1, DEFAULTS.direct);
    p.directDelay = Math.round(clamp(p.directDelay, 0, 6, 0));
    p.delay = Math.round(clamp(p.delay, 0, 6, DEFAULTS.delay));
    p.readbackDelay = Math.round(clamp(p.readbackDelay, 0, 6, DEFAULTS.readbackDelay));
    p.fresh = Math.round(clamp(p.fresh, 0, 12, DEFAULTS.fresh));
    return p;
  }

  function ev(host, week, stream) { return host * 100000 + week * 10 + stream; }

  function blank() {
    return { unfed: 0, wrong: 0, stale: 0, readbacks: 0, directWords: 0, relayed: 0,
      dropped: 0, garbled: 0, changes: 0, rejected: 0, staleRight: 0, fed: 0, weeks: 0 };
  }

  function runOne(seed, policy, p) {
    var r = blank();
    for (var h = 0; h < HOSTS; h++) {
      var cur = 0;
      var version = 0;
      var adopted = 0;
      var adoptedFrom = 'standing';
      var adoptedVersion = 0;
      var lastArrival = -Infinity;
      var pending = null;
      var directDue = null;
      var inbox = {};
      for (var w = 0; w < WEEKS; w++) {
        if (keyed(seed, w, ev(h, w, 1)) < p.change) {
          cur = 1 - cur; version++; r.changes++;
          var dropped = keyed(seed, w, ev(h, w, 2)) < p.drop;
          if (dropped) r.dropped++;
          else {
            var garbled = keyed(seed, w, ev(h, w, 3)) < p.garble;
            if (garbled) r.garbled++;
            var at = w + p.delay;
            (inbox[at] = inbox[at] || []).push({ content: garbled ? 1 - cur : cur, version: version });
          }
        }
        var arrivals = inbox[w] || [];
        for (var k = 0; k < arrivals.length; k++) {
          var m = arrivals[k];
          r.relayed++;
          lastArrival = w;
          if (policy === 'last' || policy === 'direct' || policy === 'fallback') {
            adopted = m.content; adoptedFrom = 'relay'; adoptedVersion = m.version;
          } else if (policy === 'readback') {
            pending = { content: m.content, version: m.version, due: w + p.readbackDelay };
            r.readbacks++;
          }
        }
        if (policy === 'readback' && pending && pending.due <= w) {
          if (pending.content === cur) { adopted = pending.content; adoptedFrom = 'relay'; adoptedVersion = pending.version; }
          else r.rejected++;
          pending = null;
        }
        if (directDue && directDue.due <= w) {
          adopted = directDue.content; adoptedFrom = 'direct'; adoptedVersion = directDue.version; directDue = null;
        }
        if (policy === 'direct' && keyed(seed, w, ev(h, w, 4)) < p.direct) {
          r.directWords++;
          if (p.directDelay === 0) { adopted = cur; adoptedFrom = 'direct'; adoptedVersion = version; }
          else directDue = { content: cur, version: version, due: w + p.directDelay };
        }
        var send, source;
        if (policy === 'standing') { send = 0; source = 'standing'; }
        else if (policy === 'fallback' && w - lastArrival > p.fresh) { send = 0; source = 'standing'; }
        else { send = adopted; source = adoptedFrom; }
        r.weeks++;
        if (send === cur) r.fed++;
        else { r.unfed++; r.wrong++; }
        if (source === 'relay' && adoptedVersion !== version) r.stale++;
        if (source === 'relay' && adoptedVersion !== version && send === cur) r.staleRight++;
      }
    }
    return r;
  }

  function add(a, b) { for (var k in b) a[k] += b[k]; return a; }

  function compare(input) {
    var p = normalize(input);
    var totals = {}, perSeed = {};
    POLICIES.forEach(function (q) { totals[q] = blank(); perSeed[q] = []; });
    for (var s = 0; s < p.runs; s++) {
      var seed = p.seed + s;
      POLICIES.forEach(function (q) {
        var r = runOne(seed, q, p);
        add(totals[q], r);
        perSeed[q].push(r.unfed);
      });
    }
    return { params: p, totals: totals, perSeed: perSeed };
  }

  function paired(res, a, b) {
    var less = 0, more = 0, same = 0, diff = 0;
    for (var i = 0; i < res.perSeed[a].length; i++) {
      var d = res.perSeed[a][i] - res.perSeed[b][i];
      diff += d;
      if (d < 0) less++; else if (d > 0) more++; else same++;
    }
    return { less: less, more: more, same: same, diff: diff };
  }

  return { HOSTS: HOSTS, WEEKS: WEEKS, RUNS: RUNS, POLICIES: POLICIES, LABELS: LABELS,
    DEFAULTS: DEFAULTS, keyed: keyed, normalize: normalize, runOne: runOne, compare: compare, paired: paired };
}));
