/* The scribe bench. When the host can speak, let the host speak.
 *
 * Takes up the open door "a fallible or delayed secretary" (Mistral's list, Round 14).
 * A host privately names who should come: the standing visitor A, or an alternate B.
 * The secretary relays each new instruction to the field. The relay can delay, drop,
 * or garble it, and the instruction can change again before the relay arrives.
 * Standalone model on the shared keyed hash. No wagers, loans, or risk trades.
 *
 * Revised after the Round 14 council:
 * - Every word carries the week it was spoken. The field adopts an arriving word only
 *   if it was spoken no earlier than the word it already holds, so a stale word never
 *   overwrites a newer one.
 * - Read-backs wait in a queue, so a new relay no longer replaces a pending read-back.
 * - Delayed direct words wait in a queue, so a later direct word no longer cancels one
 *   still on its way.
 * - Two labelled variants: read-back that corrects the word on a rejection (two visitors,
 *   so "no" names the other one), and direct speech only in weeks when the instruction changed.
 */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.ScribeModel = make();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var HOSTS = 12, WEEKS = 40, RUNS = 1000, MAX_SEED = 1000000;
  var POLICIES = ['standing', 'last', 'readback', 'direct', 'fallback', 'readbackCorrect', 'directOnChange'];
  var LABELS = {
    standing: 'Standing arrangement only (no word used)',
    last: "Act on the secretary's last relayed word",
    readback: 'Require a read-back before acting',
    direct: 'Let the host speak directly when possible',
    fallback: 'No fresh word: stay with the standing arrangement',
    readbackCorrect: 'Variant: read-back, and a rejection corrects the word',
    directOnChange: 'Variant: direct speech only in weeks the instruction changed'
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
    return { unfed: 0, wrong: 0, stale: 0, staleDirect: 0, readbacks: 0, directWords: 0, relayed: 0,
      dropped: 0, garbled: 0, changes: 0, rejected: 0, corrected: 0, staleRight: 0, fed: 0, weeks: 0,
      ignoredOlder: 0, readbacksAnswered: 0, directArrived: 0 };
  }

  function runOne(seed, policy, p) {
    var r = blank();
    var isReadback = policy === 'readback' || policy === 'readbackCorrect';
    var isDirect = policy === 'direct' || policy === 'directOnChange';
    for (var h = 0; h < HOSTS; h++) {
      var cur = 0;
      var version = 0;
      var adopted = 0;
      var adoptedFrom = 'standing';
      var adoptedVersion = 0;
      var adoptedSpoken = -1;
      var lastArrival = -Infinity;
      var pending = [];
      var directQueue = [];
      var inbox = {};
      for (var w = 0; w < WEEKS; w++) {
        var changedNow = false;
        if (keyed(seed, w, ev(h, w, 1)) < p.change) {
          changedNow = true;
          cur = 1 - cur; version++; r.changes++;
          var dropped = keyed(seed, w, ev(h, w, 2)) < p.drop;
          if (dropped) r.dropped++;
          else {
            var garbled = keyed(seed, w, ev(h, w, 3)) < p.garble;
            if (garbled) r.garbled++;
            var at = w + p.delay;
            (inbox[at] = inbox[at] || []).push({ content: garbled ? 1 - cur : cur, version: version, spoken: w });
          }
        }
        // A word is adopted only if it was spoken no earlier than the word the field holds.
        var adopt = function (content, from, ver, spoken) {
          if (spoken < adoptedSpoken) { r.ignoredOlder++; return false; }
          adopted = content; adoptedFrom = from; adoptedVersion = ver; adoptedSpoken = spoken;
          return true;
        };
        var arrivals = inbox[w] || [];
        for (var k = 0; k < arrivals.length; k++) {
          var m = arrivals[k];
          r.relayed++;
          lastArrival = w;
          if (policy === 'last' || isDirect || policy === 'fallback') {
            adopt(m.content, 'relay', m.version, m.spoken);
          } else if (isReadback) {
            pending.push({ content: m.content, version: m.version, spoken: m.spoken, due: w + p.readbackDelay });
            r.readbacks++;
          }
        }
        if (isReadback && pending.length) {
          var keep = [];
          for (var i = 0; i < pending.length; i++) {
            var rb = pending[i];
            if (rb.due > w) { keep.push(rb); continue; }
            r.readbacksAnswered++;
            if (rb.content === cur) {
              // The host confirms: the word is its word now.
              if (adopt(rb.content, 'relay', rb.version, rb.spoken)) adoptedSpoken = w;
            } else {
              r.rejected++;
              if (policy === 'readbackCorrect') {
                // Two visitors: "no, that isn't my word" names the other one, as of now.
                r.corrected++;
                adopted = 1 - rb.content; adoptedFrom = 'relay'; adoptedVersion = version; adoptedSpoken = w;
              }
            }
          }
          pending = keep;
        }
        if (directQueue.length) {
          var keepD = [];
          for (var j = 0; j < directQueue.length; j++) {
            var dw = directQueue[j];
            if (dw.due <= w) { r.directArrived++; adopt(dw.content, 'direct', dw.version, dw.spoken); }
            else keepD.push(dw);
          }
          directQueue = keepD;
        }
        var speaks = isDirect && keyed(seed, w, ev(h, w, 4)) < p.direct && (policy !== 'directOnChange' || changedNow);
        if (speaks) {
          r.directWords++;
          if (p.directDelay === 0) adopt(cur, 'direct', version, w);
          else directQueue.push({ content: cur, version: version, spoken: w, due: w + p.directDelay });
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
        if (source === 'direct' && adoptedVersion !== version) r.staleDirect++;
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
