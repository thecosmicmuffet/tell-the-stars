/* The storm bench. Losses that come in runs.
   Built on the missed bench (bench/missed/model.js). The door, the two signers,
   the roads and the asking rules are the same. What changes is the weather.
   At burst length 1 every letter is lost on its own, as in the missed bench,
   with the same keyed draw, so the figures match. At a longer burst length the
   road is a two-state Gilbert-Elliott channel: in the clear nothing is lost,
   in a storm everything sent on that road is lost, and the long-run share lost
   is still the same. A second road can have storms of its own. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(typeof require === 'function' ? require('../missed/model.js') : root.MissedModel);
  else root.StormModel = make(root.MissedModel);
}(typeof self !== 'undefined' ? self : this, function (Missed) {
  'use strict';

  var keyed = Missed.keyed;
  var ASKS = ['nobody', 'door', 'fixed', 'writer', 'backoff', 'spaced', 'second', 'second-writer'];
  var WRITTEN = ['yes', 'either'];
  var STORIES = ['signs', 'declines', 'nothing'];
  var BURSTS = [1, 3, 8, 20];
  var DEFAULTS = { asks: 'fixed', written: 'either', story: 'signs', loss: 0.15, wait: 15, burst: 8, corr: 0, seed: 1 };
  var TICKS = 90, FIRST_MAX = 10, GAP_MAX = 6, ROAD_MAX = 7, FIELDS = 2000;
  var LONG = 30; // the long-spaced ask, in ticks, before jitter

  function normalize(input) {
    var p = Object.assign({}, DEFAULTS, input || {});
    if (ASKS.indexOf(p.asks) < 0) throw new Error('unknown asks: ' + p.asks);
    if (WRITTEN.indexOf(p.written) < 0) throw new Error('unknown written: ' + p.written);
    if (STORIES.indexOf(p.story) < 0) throw new Error('unknown story: ' + p.story);
    function num(v, lo, hi, d) { v = v === null || v === '' || !isFinite(Number(v)) ? d : Number(v); return Math.max(lo, Math.min(hi, v)); }
    p.loss = num(p.loss, 0, 0.9, DEFAULTS.loss);
    p.wait = Math.round(num(p.wait, 5, 40, DEFAULTS.wait));
    p.burst = num(p.burst, 1, 60, DEFAULTS.burst);
    p.corr = num(p.corr, 0, 1, DEFAULTS.corr);
    p.seed = Math.round(num(p.seed, 0, 0x7fffffff, 1));
    if (p.burst > 1 && p.loss > p.burst / (p.burst + 1)) {
      throw new RangeError('loss ' + p.loss + ' exceeds max ' + (p.burst / (p.burst + 1)).toFixed(3) + ' for burst ' + p.burst);
    }
    return p;
  }

  /* Weather of one physical road, tick by tick.
     burst 1: no weather. Each letter draws its own loss, exactly as the missed bench.
     burst > 1: bad (storm) with stationary share = loss, mean storm length = burst.
     The second road copies the first road's weather for a share corr of stories
     (per-story assignment, not continuous correlation), and otherwise has weather of its own. */
  function weather(p, maxTick) {
    var roads = [null, null];
    if (p.burst <= 1) return roads;
    var limit = Math.max(TICKS + ROAD_MAX + 2, maxTick || 0);
    var r = 1 / p.burst, q = p.loss >= 1 ? 1 : (p.loss / (1 - p.loss)) * r;
    function one(salt) {
      var bad = keyed(p.seed, 0, salt) < p.loss, out = [];
      for (var t = 0; t <= limit; t++) {
        out[t] = bad;
        var u = keyed(p.seed, t, salt + 1);
        bad = bad ? u >= r : u < q;
      }
      return out;
    }
    roads[0] = one(700);
    var shared = keyed(p.seed, 0, 760) < p.corr;
    roads[1] = shared ? roads[0] : one(740);
    return roads;
  }

  function run(input, trace) {
    var p = normalize(input), either = p.written === 'either', letters = [], counts = {}, t;
    var sky = weather(p);
    var signsAt = p.story === 'nothing' ? Infinity : 1 + Math.floor(keyed(p.seed, 0, 11) * FIRST_MAX);
    var decidesAt = signsAt + 1 + Math.floor(keyed(p.seed, 0, 12) * GAP_MAX);
    var door = { first: null, second: null, since: null }, settled = null, learned = Infinity;
    var pen = { first: { at: null, done: false, gap: p.wait, via: 0 }, second: { at: null, done: false, gap: p.wait, via: 0 } };
    var asks = 0, lostCount = 0, askGap = p.wait, nextAsk = p.wait, askRound = 0;
    var secondRoad = p.asks === 'second' || p.asks === 'second-writer';

    function post(from, to, says, via) {
      var road = ['first', 'second', 'door'].indexOf(from) * 3 + (to === 'door' ? 0 : to === 'first' ? 1 : 2) + (says === 'receipt' ? 9 : 0);
      var n = counts[road] = (counts[road] || 0) + 1;
      via = via || 0;
      var lost;
      if (p.burst <= 1) lost = keyed(p.seed, n, 200 + road + (via ? 40 : 0)) < p.loss;
      else lost = !!sky[via][t];
      letters.push({ from: from, to: to, says: says, via: via, sent: t, comes: t + 1 + Math.floor(keyed(p.seed, n, 100 + road) * ROAD_MAX), lost: lost });
      if (says === 'ask') asks++;
      if (lost) lostCount++;
    }
    function stands(who) {
      if (who === 'first') return t >= signsAt ? 'yes' : 'nothing';
      return t >= decidesAt ? (p.story === 'signs' ? 'yes' : 'no') : 'nothing';
    }
    function write(who, via) {
      var s = stands(who); if (s !== 'yes' && !either) return;
      post(who, 'door', s, via); if (s !== 'nothing') { pen[who].at = t; pen[who].via = via || 0; }
    }

    // Long-spaced asks: every LONG ticks, plus a jitter of up to LONG/2, so the
    // asks are not locked to one phase of the weather.
    function spacedDue() {
      if (t !== nextAsk || t > TICKS) return false;
      var jitter = Math.floor(keyed(p.seed, askRound, 780) * (LONG / 2 + 1));
      nextAsk = t + LONG + jitter; askRound++;
      return true;
    }
    function backoffDue() {
      if (t !== nextAsk) return false;
      nextAsk = t + askGap; askGap *= 2; return true;
    }

    for (t = 1; t <= TICKS; t++) {
      for (var i = 0; i < letters.length; i++) {
        var m = letters[i]; if (m.lost || m.comes !== t) continue;
        if (m.to !== 'door') {
          if (m.says === 'receipt') pen[m.to].done = true;
          else write(m.to, m.via);
          continue;
        }
        if (m.says === 'nothing') continue;
        if (!door[m.from]) { door[m.from] = m.says; door[m.from + 'At'] = t; if (door.since === null) door.since = t; }
        if (p.asks === 'writer' || p.asks === 'second-writer') post('door', m.from, 'receipt', m.via);
      }
      if (t === signsAt) write('first', 0);
      if (t === decidesAt) write('second', 0);
      if (!settled) {
        settled = door.second === 'no' ? 'no' : door.first && door.second ? 'yes' : null;
        if (settled) learned = t;
      }
      var askVia = secondRoad ? 1 : 0;
      if (p.asks === 'door' && !settled && door.since !== null && t > door.since && (t - door.since) % p.wait === 0) post('door', door.first ? 'second' : 'first', 'ask', 0);
      if ((p.asks === 'fixed' || p.asks === 'second') && !settled && t % p.wait === 0) {
        if (!door.first) post('door', 'first', 'ask', askVia);
        if (!door.second) post('door', 'second', 'ask', askVia);
      }
      if (p.asks === 'backoff' && !settled && backoffDue()) {
        if (!door.first) post('door', 'first', 'ask', 0);
        if (!door.second) post('door', 'second', 'ask', 0);
      }
      if (p.asks === 'spaced' && !settled && spacedDue()) {
        if (!door.first) post('door', 'first', 'ask', 0);
        if (!door.second) post('door', 'second', 'ask', 0);
      }
      if (p.asks === 'writer' || p.asks === 'second-writer') ['first', 'second'].forEach(function (w) {
        var penw = pen[w];
        if (penw.at !== null && !penw.done && t - penw.at === penw.gap) {
          // A second courier: the writer sends the repeat by the other road.
          write(w, p.asks === 'second-writer' ? 1 - penw.via : penw.via);
        }
      });
    }
    var out = { story: p.story, signsAt: signsAt, decidesAt: decidesAt, learned: learned, settled: settled, letters: letters.length, lost: lostCount, asks: asks,
      holds: settled ? 'answer' : door.first || door.second ? 'one' : 'none',
      late: p.story === 'signs' ? Math.min(learned, TICKS) - decidesAt : 0 };
    if (trace) { out.post = letters; out.door = door; out.sky = sky; out.params = p; }
    return out;
  }

  function ensemble(input, count, first) {
    var p = normalize(input), n = count || FIELDS;
    var e = { n: n, answer: 0, one: 0, none: 0, heard: 0, unheard: 0, late: 0, lateHeard: null, letters: 0, asks: 0, actualLoss: 0 };
    var lateHeardSum = 0, totalLost = 0, totalLetters = 0;
    for (var i = 0; i < n; i++) {
      var r = run(Object.assign({}, p, { seed: (first === undefined ? 1 : first) + i }));
      e[r.holds] += 1 / n; e.late += r.late / n; e.letters += r.letters / n; e.asks += r.asks / n;
      totalLost += r.lost; totalLetters += r.letters;
      if (r.holds === 'answer') { e.heard++; lateHeardSum += r.late; } else { e.unheard++; }
    }
    e.lateHeard = e.heard ? lateHeardSum / e.heard : null;
    e.actualLoss = totalLetters ? totalLost / totalLetters : 0;
    return e;
  }

  /* Claude's silence count, on this weather. The door holds the first signature
     and has asked the second `asked` times, and nothing has come. */
  function silence(written, asked, burst, count, first) {
    var n = count || FIELDS, out = { silent: 0, signed: 0 };
    ['signs', 'declines'].forEach(function (story) {
      for (var i = 0; i < n; i++) {
        var d = run({ asks: 'door', written: written, story: story, burst: burst === undefined ? 1 : burst, seed: (first === undefined ? 1 : first) + i }, true).door;
        if (d.firstAt === undefined || d.firstAt !== d.since || d.secondAt < d.since + DEFAULTS.wait * (asked + 1)) continue;
        out.silent++; if (story === 'signs') out.signed++;
      }
    });
    out.share = out.signed / out.silent; return out;
  }

  /* Count-based silence-as-no. The door asks at the fixed interval.
     After k asks to the second with no answer from the second, it concludes no.
     falseNo: share of signings that are concluded no.
     wrongShare: share of concluded noes that were signings.
     claimed: loss^k, the chance the misuse assigns to k lost answers if losses were independent. */
  function conclude(opts, count, first) {
    var p = normalize(Object.assign({ asks: 'fixed' }, opts || {}));
    var k = Math.max(1, Math.round((opts && opts.k) || 3)), n = count || FIELDS;
    var yes = 0, falseNo = 0, concluded = 0;
    ['signs', 'declines'].forEach(function (story) {
      for (var i = 0; i < n; i++) {
        var r = run(Object.assign({}, p, { story: story, seed: (first === undefined ? 1 : first) + i }), true);
        var asks = r.post.filter(function (m) { return m.says === 'ask' && m.to === 'second'; });
        var answers = r.post.filter(function (m) { return m.from === 'second' && m.to === 'door'; });
        var sil = 0, concludedNo = false;
        for (var a = 0; a < asks.length; a++) {
          var ask = asks[a];
          var deadline = Math.min(TICKS, ask.sent + p.wait);
          var got = answers.some(function (m) { return !m.lost && m.comes <= deadline; });
          if (got) break;
          sil++;
          if (sil >= k) { concludedNo = true; break; }
        }
        if (story === 'signs') { yes++; if (concludedNo) falseNo++; }
        if (concludedNo) concluded++;
      }
    });
    return { k: k, n: n, falseNo: yes ? falseNo / yes : 0, wrongShare: concluded ? falseNo / concluded : 0,
      claimed: Math.pow(p.loss, k), falseCount: falseNo, concluded: concluded, yes: yes };
  }

  function unbrokenStorm(sky, t0, t1) {
    for (var t = t0; t <= t1; t++) if (!sky[t]) return false;
    return true;
  }

  /* Repeated asks as evidence. Look at stories where the second signed and the
     first signature reached the door, so the door asks. Count, among those,
     how often the next k replies are all lost. Claimed under independence: loss^k. */
  function retries(opts, count, first) {
    var p = normalize(Object.assign({ asks: 'fixed', written: 'either', story: 'signs' }, opts || {}));
    var n = count || FIELDS, ks = [1, 2, 3], allLost = { 1: 0, 2: 0, 3: 0 }, seen = { 1: 0, 2: 0, 3: 0 };
    var inStorm = { 1: 0, 2: 0, 3: 0 }, stormSeen = { 1: 0, 2: 0, 3: 0 };
    var oneStorm = { 1: 0, 2: 0, 3: 0 }, oneStormSeen = { 1: 0, 2: 0, 3: 0 };
    for (var i = 0; i < n; i++) {
      var r = run(Object.assign({}, p, { seed: (first === undefined ? 1 : first) + i }), true);
      var replies = r.post.filter(function (m) { return m.from === 'second' && m.to === 'door' && m.says === 'yes'; });
      // replies caused by asks, plus the first unsolicited letter
      if (replies.length < 1) continue;
      ks.forEach(function (k) {
        if (replies.length < k) return;
        seen[k]++;
        var lostAll = true;
        for (var j = 0; j < k; j++) if (!replies[j].lost) lostAll = false;
        if (lostAll) allLost[k]++;
        if (p.burst > 1 && r.sky[0]) {
          var same = true, storm = r.sky[0][replies[0].sent];
          for (var j2 = 1; j2 < k; j2++) if (!r.sky[0][replies[j2].sent]) same = false;
          if (storm && same) {
            stormSeen[k]++;
            if (lostAll) inStorm[k]++;
          }
          if (unbrokenStorm(r.sky[0], replies[0].sent, replies[k - 1].sent)) {
            oneStormSeen[k]++;
            if (lostAll) oneStorm[k]++;
          }
        }
      });
    }
    var out = { burst: p.burst, loss: p.loss };
    ks.forEach(function (k) {
      out[k] = { actual: seen[k] ? allLost[k] / seen[k] : 0, claimed: Math.pow(p.loss, k), seen: seen[k],
        inStorm: stormSeen[k] ? inStorm[k] / stormSeen[k] : null, stormSeen: stormSeen[k],
        oneStorm: oneStormSeen[k] ? oneStorm[k] / oneStormSeen[k] : null, oneStormSeen: oneStormSeen[k] };
    });
    return out;
  }

  /* A letter sent on one road at one tick. Burst 1 draws each letter on its own.
     Longer bursts use the weather of that tick. Probe draws use their own keys,
     so they do not reuse a story letter's draw. */
  function lostAt(p, t, via, n, sky) {
    via = via || 0;
    if (p.burst <= 1) return keyed(p.seed, n === undefined ? t : n, 900 + via) < p.loss;
    return !!(sky ? sky[t] : weather(p, t)[via][t]);
  }

  /* k letters sent on one road, gap ticks apart, starting at tick 10.
     all / actual: count and share of roads where all k are lost.
     claimed: loss^k, the independence reading.
     inStorm / stormSeen: all k sends fell on stormy ticks (not necessarily one storm); 100% by construction.
     oneStorm / oneStormSeen: all k sends fell inside one unbroken continuous storm. */
  function probe(opts, count, first) {
    var p = normalize(opts || {}), k = Math.max(1, Math.round((opts && opts.k) || 3));
    var gap = Math.max(1, Math.round((opts && opts.gap) || p.wait));
    var n = count || FIELDS, all = 0, one = 0, stormN = 0, stormAll = 0, oneStormN = 0, oneStormAll = 0;
    var maxTick = 10 + (k - 1) * gap;
    for (var i = 0; i < n; i++) {
      var q = Object.assign({}, p, { seed: (first === undefined ? 1 : first) + i });
      var sky = q.burst > 1 ? weather(q, maxTick)[0] : null;
      var times = [], lost = [], j;
      for (j = 0; j < k; j++) times.push(10 + j * gap);
      for (j = 0; j < k; j++) lost.push(lostAt(q, times[j], 0, j + 1, sky));
      if (lost[0]) one++;
      if (lost.every(Boolean)) all++;
      if (sky) {
        if (times.every(function (t) { return sky[t]; })) { stormN++; if (lost.every(Boolean)) stormAll++; }
        if (unbrokenStorm(sky, times[0], times[k - 1])) { oneStormN++; if (lost.every(Boolean)) oneStormAll++; }
      }
    }
    return { k: k, gap: gap, burst: p.burst, n: n, all: all, actual: all / n, one: one / n, claimed: Math.pow(p.loss, k),
      inStorm: stormN ? stormAll / stormN : null, stormSeen: stormN,
      oneStorm: oneStormN ? oneStormAll / oneStormN : null, oneStormSeen: oneStormN,
      oneStormShare: all ? oneStormN / all : null };
  }

  // Share of ticks the road is in a storm, and the mean length of a storm inside the 90 ticks.
  function climate(opts, count, first) {
    var p = normalize(opts || {}), n = count || FIELDS, bad = 0, all = 0, runs = 0, len = 0;
    if (p.burst <= 1) {
      var lost = 0, sent = 0;
      for (var i = 0; i < n; i++) for (var t = 1; t <= TICKS; t++) {
        sent++; if (keyed((first === undefined ? 1 : first) + i, t, 900) < p.loss) lost++;
      }
      return { burst: 1, share: lost / sent, meanRun: 1 / (1 - p.loss) };
    }
    for (var s = 0; s < n; s++) {
      var sky = weather(Object.assign({}, p, { seed: (first === undefined ? 1 : first) + s }))[0], prev = false;
      for (var u = 1; u <= TICKS; u++) {
        all++; if (sky[u]) { bad++; len++; if (!prev) runs++; }
        prev = sky[u];
      }
    }
    return { burst: p.burst, share: bad / all, meanRun: runs ? len / runs : 0 };
  }

  // Share of letters lost, to check the long-run average stays at the loss rate.
  function lossRate(input, count, first) {
    var p = normalize(input), n = count || FIELDS, lost = 0, all = 0;
    for (var i = 0; i < n; i++) {
      var r = run(Object.assign({}, p, { seed: (first === undefined ? 1 : first) + i }), true);
      r.post.forEach(function (m) { all++; if (m.lost) lost++; });
    }
    return all ? lost / all : 0;
  }

  return { ASKS: ASKS, WRITTEN: WRITTEN, STORIES: STORIES, BURSTS: BURSTS, DEFAULTS: DEFAULTS, TICKS: TICKS, ROAD_MAX: ROAD_MAX, FIELDS: FIELDS, LONG: LONG,
    keyed: keyed, normalize: normalize, weather: weather, run: run, ensemble: ensemble, silence: silence, conclude: conclude, retries: retries, probe: probe, climate: climate, lossRate: lossRate, Missed: Missed };
}));
