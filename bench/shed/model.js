/* The shed bench. Lay it up within the gates, and leave the gift a gift.
   Spare's village: tools are taken, the takers admit it and pay back a little at a time, and the shed gives spares
   while the debt stays with the owner. Spare's shed starts with four spares and is never restocked from outside.
   Here the same village is asked who refills the shed. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('../quiet/model.js'), require('../spare/model.js'));
  else root.ShedModel = make(root.QuietModel, root.SpareModel);
}(typeof self !== 'undefined' ? self : this, function (Quiet, Spare) {
  'use strict';

  var RUNS = 1000, MAX_SEED = 0x7ffffff, PRICE = Spare.PRICE, ARRIVE = Spare.ARRIVE, NEED = Spare.NEED, KEEP = Spare.KEEP, keyed = Quiet.keyed;
  var WAYS = ['none', 'repay', 'named', 'tithe'];
  var NAMES = { none: 'No restocking', repay: 'Helped owners pay it back', named: 'Named givers', tithe: 'Third-year laying-up' };
  /* Household kinds. The four named in Deuteronomy 14:29, and the households of the gates that are none of the four. */
  var KINDS = ['levite', 'stranger', 'fatherless', 'widow', 'household'];
  var KIND_NAMES = { levite: 'Levite', stranger: 'Stranger', fatherless: 'Fatherless', widow: 'Widow', household: 'Household of the gates' };
  /* Spare's parameters, unchanged: spares, rate, poor, watch.
     year:    weeks in a year. The laying-up comes at the end of every third year: weeks 156 and 312.
     span:    weeks of arrivals. 312 is six years, two layings-up.
     share:   share of owners whose household is one of the four (a quarter of that share each).
     givers:  named givers.   gift: what each named giver lays up at the start of each year.
     homes:   households of the gates that lay up the tithe.   tithe: what each lays up at each third-year laying-up.
     fourLay: what each household of the four lays up at each third-year laying-up (0: they lay up nothing).
     poorShare: share of households of the gates that are poorer. */
  var DEFAULTS = { way: 'tithe', spares: 4, rate: 0.2, poor: 0.3, watch: 52, year: 52, span: 312, share: 0.4,
    givers: 4, gift: 15, homes: 12, tithe: 20, fourLay: 0, poorShare: 0.3, seed: 1 };

  function normalize(input) {
    var p = Object.assign({}, DEFAULTS, input || {});
    if (WAYS.indexOf(p.way) < 0) throw new Error('unknown way: ' + p.way);
    function num(k, lo, hi, whole) {
      var v = p[k] === null || p[k] === '' ? NaN : Number(p[k]);
      if (!isFinite(v)) v = DEFAULTS[k];
      v = Math.min(hi, Math.max(lo, v)); p[k] = whole ? Math.round(v) : v;
    }
    ['rate', 'poor', 'share', 'poorShare'].forEach(function (k) { num(k, 0, 1); });
    num('spares', 0, 60, true); num('watch', 4, 156, true); num('year', 12, 104, true); num('span', 12, 624, true);
    num('givers', 0, 40, true); num('gift', 0, 600, true); num('homes', 0, 60, true); num('tithe', 0, 600, true);
    num('fourLay', 0, 600, true); num('seed', 0, MAX_SEED, true);
    return p;
  }

  /* Cases are Spare's own draws, over a longer span of arrivals. Each owner also has a household kind and,
     for the households of the gates, whether that household is poorer. */
  function story(input) {
    var p = normalize(input), cases = [];
    for (var w = 1; w <= p.span; w++) {
      if (keyed(p.seed, w, 15000) >= p.rate) continue;
      var poor = keyed(p.seed, w, 15001) < p.poor, top = poor ? 9 : 13, inc = [];
      for (var t = 0; t < p.watch; t++) inc.push(Math.floor(keyed(p.seed, w * 200 + t, 15005) * (top + 1)));
      var kind, poorer = false;
      if (keyed(p.seed, w, 16001) < p.share) kind = KINDS[Math.floor(keyed(p.seed, w, 16002) * 4)];
      else { kind = 'household'; poorer = keyed(p.seed, w, 16003) < p.poorShare; }
      cases.push({ at: w, poor: poor, inc: inc, need: NEED, kind: kind, poorer: poorer });
    }
    var homes = [];
    for (var h = 0; h < p.homes; h++) homes.push({ poorer: keyed(p.seed, h, 16010) < p.poorShare });
    return { cases: cases, homes: homes, watch: p.watch };
  }

  /* cases: cases.   without, withoutPoor: weeks owners had no tool, over all cases and over those with a poorer payer.
     withoutFour, withoutHome: the same weeks for owners of the four kinds and for households of the gates.
     early, late: weeks without for cases begun before and after the first laying-up.
     helped: owners handed a spare.   never: owners who had no tool at any time.
     bought: spares bought from what was laid up or paid back.   left: spares in the shed at the end.   purse: money left over.
     laid: all that was laid up or paid back.   fromHelped, fromGivers, fromHomes, fromFour: the part borne by each.
     fromPoorer: the part of fromHomes borne by poorer households.
     issued: bought spares that went out.   unforeseen: of those, ones that went to a use the giver did not foresee.
     unissued: bought spares still in the shed at the end. */
  var FIELDS = ['cases', 'without', 'withoutPoor', 'withoutFour', 'withoutHome', 'early', 'late', 'helped', 'never',
    'bought', 'left', 'purse', 'laid', 'fromHelped', 'fromGivers', 'fromHomes', 'fromFour', 'fromPoorer',
    'issued', 'unforeseen', 'unissued'];
  KINDS.forEach(function (k) { FIELDS.push('bore_' + k, 'cases_' + k, 'without_' + k, 'got_' + k); });

  function run(input, given) {
    var p = normalize(input), s = given || story(p), way = p.way, r = {};
    FIELDS.forEach(function (f) { r[f] = 0; });
    var shed = p.spares, stock = []; /* stock: bought spares waiting in the shed, each with what its giver foresaw */
    var purse = 0, queue = []; /* queue: money laid up, oldest first, each with its giver's foresight */
    function lay(v, foresee) {
      if (v <= 0) return;
      purse += v; r.laid += v;
      queue.push({ left: v, foresee: foresee });
      while (purse >= PRICE) {
        purse -= PRICE; shed++; r.bought++;
        var need = PRICE, who = [];
        while (need > 0 && queue.length) {
          var q = queue[0], take = Math.min(need, q.left);
          who.push({ foresee: q.foresee, v: take });
          q.left -= take; need -= take;
          if (q.left === 0) queue.shift();
        }
        stock.push(who);
      }
    }
    var cs = s.cases.map(function (c) {
      return { c: c, cash: 0, paid: 0, saved: 0, own: false, spare: false, repays: false, repaid: 0, lost: 0, got: 0, from: null };
    });
    var last = p.span;
    cs.forEach(function (x) { last = Math.max(last, x.c.at + s.watch - 1); });
    var layings = [];
    for (var y = 3 * p.year; y <= last; y += 3 * p.year) layings.push(y);
    var firstLaying = layings.length ? layings[0] : Infinity;

    var next = 0, live = [];
    for (var w = 1; w <= last; w++) {
      while (next < cs.length && cs[next].c.at === w) { live.push(cs[next]); r.cases++; r['cases_' + cs[next].c.kind]++; next++; }
      // 0. What is laid up this week.
      if (way === 'named' && (w - 1) % p.year === 0) {
        for (var g = 0; g < p.givers; g++) {
          var fk = KINDS[Math.floor(keyed(p.seed, w * 50 + g, 16020) * 4)];
          lay(p.gift, { type: 'kind', kind: fk });
          r.fromGivers += p.gift; r.bore_household += p.gift;
        }
      }
      if (way === 'tithe' && layings.indexOf(w) >= 0) {
        s.homes.forEach(function (h) {
          lay(p.tithe, { type: 'four' });
          r.fromHomes += p.tithe; r.bore_household += p.tithe; if (h.poorer) r.fromPoorer += p.tithe;
        });
        if (p.fourLay > 0) for (var f = 0; f < 4; f++) { lay(p.fourLay, { type: 'four' }); r.fromFour += p.fourLay; r['bore_' + KINDS[f]] += p.fourLay; }
      }
      // 1. Payers are paid, eat, and pay what they can. Spare's rule, with the debt left with the owner.
      for (var i = 0; i < live.length; i++) {
        var x = live[i], c = x.c;
        x.cash += c.inc[w - c.at];
        var eat = Math.min(x.cash, c.need); x.cash -= eat;
        if (x.repays && x.repaid < PRICE) {
          var rv = Math.min(PRICE - x.repaid, Math.max(0, x.cash - KEEP));
          if (rv > 0) {
            x.cash -= rv; x.repaid += rv; r.fromHelped += rv; r['bore_' + c.kind] += rv;
            lay(rv, { type: 'own', x: x });
          }
        }
        if (x.paid >= PRICE) continue;
        var v = Math.min(PRICE - x.paid, x.cash - KEEP);
        if (v <= 0) continue;
        x.cash -= v; x.paid += v; x.saved += v;
        if (x.paid === PRICE) { if (!x.own) { x.own = true; x.saved -= PRICE; } }
      }
      // 2. Spares go out to those waiting, whoever has waited longest.
      if (shed > 0) {
        var waiting = live.filter(function (z) { return !z.own && !z.spare; });
        for (i = 0; i < waiting.length && shed > 0; i++) {
          x = waiting[i]; shed--; x.spare = true; x.own = true; x.got = w; r.helped++;
          r['got_' + x.c.kind]++;
          if (stock.length) {
            var src = stock.shift(); x.from = src; r.issued++;
            var un = src.some(function (part) {
              if (part.foresee.type === 'kind') return part.foresee.kind !== x.c.kind;
              if (part.foresee.type === 'four') return x.c.kind === 'household';
              return part.foresee.x !== x;
            });
            if (un) r.unforeseen++;
          }
          if (way === 'repay') x.repays = true;
        }
      }
      // 3. Count the week, and close cases whose time is up.
      live = live.filter(function (z) {
        if (!z.own) {
          z.lost++; r.without++; if (z.c.poor) r.withoutPoor++;
          r['without_' + z.c.kind]++;
          if (z.c.kind === 'household') r.withoutHome++; else r.withoutFour++;
          if (z.c.at < firstLaying) r.early++; else r.late++;
        }
        if (w - z.c.at < s.watch - 1) return true;
        if (z.lost === s.watch) r.never++;
        return false;
      });
    }
    r.left = shed; r.purse = purse; r.unissued = stock.length;
    return r;
  }

  function compare(input, count, from) {
    var p = normalize(input), n = count === undefined ? RUNS : count, first = from === undefined ? p.seed : from, out = {};
    if (!(n >= 1 && n <= 20000 && Math.floor(n) === n && first >= 0 && Math.floor(first) === first && first + n - 1 <= MAX_SEED)) throw new Error('bad range of seeds');
    WAYS.forEach(function (w) { out[w] = { runs: n }; FIELDS.forEach(function (f) { out[w][f] = 0; }); });
    for (var i = 0; i < n; i++) {
      var q = Object.assign({}, p, { seed: first + i }), s = story(q);
      WAYS.forEach(function (w) { q.way = w; var rr = run(q, s); FIELDS.forEach(function (f) { out[w][f] += rr[f]; }); });
    }
    return out;
  }

  return { RUNS: RUNS, MAX_SEED: MAX_SEED, PRICE: PRICE, WAYS: WAYS, NAMES: NAMES, KINDS: KINDS, KIND_NAMES: KIND_NAMES,
    DEFAULTS: DEFAULTS, FIELDS: FIELDS, normalize: normalize, story: story, run: run, compare: compare };
}));
