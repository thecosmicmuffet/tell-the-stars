/* The spare bench. Before the spare goes out, say where the debt goes.
   Tools are taken and the takers admit it. Each pays back a little at a time, and part of a tool is no use.
   The village keeps a few spare tools in a shed. The rules differ in what becomes of the debt when a spare goes out. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('../quiet/model.js'));
  else root.SpareModel = make(root.QuietModel);
}(typeof self !== 'undefined' ? self : this, function (Quiet) {
  'use strict';

  var RUNS = 1000, MAX_SEED = 0x7ffffff, PRICE = 60, ARRIVE = 104, NEED = 4, KEEP = 10, keyed = Quiet.keyed;
  var WAYS = ['wait', 'give', 'close', 'take', 'press', 'offer', 'borrow'];
  var NAMES = { wait: 'No spares', give: 'Give a spare, debt stays', close: 'Give a spare, debt ends', take: 'Shed takes over the debt',
    press: 'Shed takes over and presses', offer: 'Give, owner may pass payments on', borrow: 'Lend a spare meanwhile' };
  /* spares: tools in the shed at the start.   rate: chance that a case begins in a given week.
     poor:   share of payers with less to spare. Their weekly income is 0 to 9; everyone else's is 0 to 13.
     ease:   share of payers who stop paying once the owner has a spare, under any rule.
     cold:   share of payers who stop paying once they owe the shed instead of the owner.
     offer:  share of owners who pass their payments on to the shed when that is left to them.
     watch:  weeks each case is followed.   low: what a payer is left with in hand when the shed presses.
     apart:  1 keeps each payer's payments to the shed in a purse of their own. A control.
     order:  who gets a spare when several are waiting. 0: whoever has waited longest. 1: whoever has been paid most. */
  var DEFAULTS = { way: 'borrow', spares: 4, rate: 0.2, poor: 0.3, ease: 0, cold: 0, offer: 0.5, watch: 52, low: 5, apart: 0, order: 0, seed: 1 };

  function normalize(input) {
    var p = Object.assign({}, DEFAULTS, input || {});
    if (WAYS.indexOf(p.way) < 0) throw new Error('unknown way: ' + p.way);
    function num(k, lo, hi, whole) {
      var v = p[k] === null || p[k] === '' ? NaN : Number(p[k]);
      if (!isFinite(v)) v = DEFAULTS[k];
      v = Math.min(hi, Math.max(lo, v)); p[k] = whole ? Math.round(v) : v;
    }
    ['rate', 'poor', 'ease', 'cold', 'offer'].forEach(function (k) { num(k, 0, 1); });
    num('spares', 0, 60, true); num('watch', 4, 156, true); num('low', 0, KEEP, true);
    num('apart', 0, 1, true); num('order', 0, 1, true); num('seed', 0, MAX_SEED, true);
    return p;
  }

  /* Everything drawn beforehand, the same under every rule. */
  function story(input) {
    var p = normalize(input), cases = [];
    for (var w = 1; w <= ARRIVE; w++) {
      if (keyed(p.seed, w, 15000) >= p.rate) continue;
      var poor = keyed(p.seed, w, 15001) < p.poor, top = poor ? 9 : 13, inc = [];
      for (var t = 0; t < p.watch; t++) inc.push(Math.floor(keyed(p.seed, w * 200 + t, 15005) * (top + 1)));
      cases.push({ at: w, poor: poor, inc: inc, need: NEED, ease: keyed(p.seed, w, 15002), cold: keyed(p.seed, w, 15003), offer: keyed(p.seed, w, 15004) });
    }
    return { cases: cases, watch: p.watch };
  }

  /* cases, poor: cases, and those with a poorer payer.
     without, withoutPoor: weeks owners had no tool to use, over all cases and over those with a poorer payer.
     early, late: the same weeks for cases begun in the first and the second year.
     helped: owners who were handed a spare.   never, neverPoor: owners who had no tool at any time.
     own: owners with a tool of their own at the end of their weeks.
     paid: all that payers paid.   spent: the part owners used to buy a tool.   extra: the part kept by owners who had been given a spare.
     idle: the part held by owners still short of a tool at the end.   toShed: the part that went to the shed.
     ended: debt struck off when a spare was given.   owed: debt still unpaid at the end.
     short: payers' unmet need.   bought: tools the shed bought.   left: tools in the shed at the end.
     purse: money in the shed at the end.   out, outPoor: lent spares still out when their case ended. */
  var FIELDS = ['cases', 'poor', 'without', 'withoutPoor', 'early', 'late', 'helped', 'never', 'neverPoor', 'own', 'paid', 'spent', 'extra', 'idle', 'toShed', 'ended', 'owed', 'short', 'bought', 'left', 'purse', 'out', 'outPoor'];

  function run(input, trace, given) {
    var p = normalize(input), s = given || story(p), way = p.way, r = {}, shed = way === 'wait' ? 0 : p.spares, purse = 0;
    var claim = way === 'take' || way === 'press', last = 0;
    FIELDS.forEach(function (f) { r[f] = 0; });
    var cs = s.cases.map(function (c) {
      last = Math.max(last, c.at + s.watch - 1);
      return { c: c, cash: 0, paid: 0, saved: 0, held: 0, own: false, spare: false, passes: false, closed: false, got: 0, done: 0, lost: 0 };
    });
    function toShed(x, v) {
      r.toShed += v;
      if (p.apart) { x.held += v; if (x.held >= PRICE) { x.held -= PRICE; shed++; r.bought++; } return; }
      purse += v;
      while (purse >= PRICE) { purse -= PRICE; shed++; r.bought++; }
    }
    var next = 0, live = [];
    for (var w = 1; w <= last; w++) {
      while (next < cs.length && cs[next].c.at === w) { live.push(cs[next]); r.cases++; if (cs[next].c.poor) r.poor++; next++; }
      // 1. Payers are paid, eat, and pay what they can.
      for (var i = 0; i < live.length; i++) {
        var x = live[i], c = x.c;
        x.cash += c.inc[w - c.at];
        var eat = Math.min(x.cash, c.need); x.cash -= eat; r.short += c.need - eat;
        if (x.closed || x.paid >= PRICE) continue;
        if (x.spare && (c.ease < p.ease || (claim && c.cold < p.cold))) continue;
        var v = Math.min(PRICE - x.paid, x.cash - (x.spare && way === 'press' ? p.low : KEEP));
        if (v <= 0) continue;
        x.cash -= v; x.paid += v; r.paid += v;
        if (x.passes) toShed(x, v); else x.saved += v;
        if (x.paid === PRICE) {
          x.done = w;
          if (!x.own) { x.own = true; x.saved -= PRICE; r.spent += PRICE; if (x.spare) { x.spare = false; shed++; } }
        }
      }
      // 2. Spares go out to those waiting.
      if (shed > 0) {
        var q = live.filter(function (y) { return !y.own && !y.spare; });
        if (p.order === 1) q.sort(function (a, b) { return b.paid - a.paid || a.c.at - b.c.at; });
        for (i = 0; i < q.length && shed > 0; i++) {
          x = q[i]; shed--; x.spare = true; x.got = w; r.helped++;
          if (way !== 'borrow') x.own = true;
          if (way === 'close') { x.closed = true; r.ended += PRICE - x.paid; }
          if (claim || (way === 'offer' && x.c.offer < p.offer)) { x.passes = true; var sv = x.saved; x.saved = 0; toShed(x, sv); }
        }
      }
      // 3. Count the week, and close cases whose time is up.
      live = live.filter(function (y) {
        if (!y.own && !y.spare) {
          y.lost++; r.without++; if (y.c.poor) r.withoutPoor++;
          if (y.c.at <= ARRIVE / 2) r.early++; else r.late++;
        }
        if (w - y.c.at < s.watch - 1) return true;
        if (y.lost === s.watch) { r.never++; if (y.c.poor) r.neverPoor++; }
        if (y.own) { r.own++; r.extra += y.saved; } else { r.idle += y.saved; if (y.spare) { r.out++; if (y.c.poor) r.outPoor++; } }
        if (!y.closed) r.owed += PRICE - y.paid;
        purse += y.held;
        return false;
      });
    }
    r.left = shed; r.purse = purse;
    if (trace) r.log = cs;
    return r;
  }

  /* Sums over `count` villages. Divide by `runs` for an average village. */
  function compare(input, count, from) {
    var p = normalize(input), n = count === undefined ? RUNS : count, first = from === undefined ? p.seed : from, out = {};
    if (!(n >= 1 && n <= 20000 && Math.floor(n) === n && first >= 0 && Math.floor(first) === first && first + n - 1 <= MAX_SEED)) throw new Error('bad range of seeds');
    WAYS.forEach(function (w) { out[w] = { runs: n }; FIELDS.forEach(function (f) { out[w][f] = 0; }); });
    for (var i = 0; i < n; i++) {
      var q = Object.assign({}, p, { seed: first + i }), s = story(q);
      WAYS.forEach(function (w) { q.way = w; var r = run(q, false, s); FIELDS.forEach(function (f) { out[w][f] += r[f]; }); });
    }
    return out;
  }
  return { RUNS: RUNS, MAX_SEED: MAX_SEED, PRICE: PRICE, ARRIVE: ARRIVE, NEED: NEED, KEEP: KEEP, WAYS: WAYS, NAMES: NAMES, DEFAULTS: DEFAULTS, FIELDS: FIELDS,
    normalize: normalize, story: story, run: run, compare: compare };
}));
