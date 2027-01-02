/* The supper bench. What you made ready isn't owed back.
   A host invites the same guest to supper again and again. The supper has to be started days ahead,
   and sometimes the guest who said yes doesn't come. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('../quiet/model.js'));
  else root.SupperModel = make(root.QuietModel);
}(typeof self !== 'undefined' ? self : this, function (Quiet) {
  'use strict';

  var RUNS = 1000, MAX_SEED = 0x7ffffff, TIMES = 24, SPAN = 8, ONE = 4, CAP = 12, NEVER = 99, keyed = Quiet.keyed;
  var WAYS = ['trust', 'remind', 'confirm', 'onward', 'bind', 'charge'];
  var NAMES = { trust: 'Cook on the first yes', remind: 'Ask again, cook unless told no', confirm: 'Ask again, cook only on a yes',
    onward: 'Offer the place to a neighbor', bind: 'Hold the guest once cooking starts', charge: 'Charge the guest for waste' };
  var DEFAULTS = { way: 'trust', put: 3, unsettled: 0.4, miss: 0.1, missMore: 0.4, cannot: 0.5, tells: 0.5,
    answers: 0.85, prep: 2, lag: 1, ahead: 0.7, between: 0.5, after: 0.25, deter: 0.3, deterAll: 0, seed: 1 };
  /* put:  quarters of a supper the host adds to the pantry before each occasion. A supper takes 4. The pantry starts with one supper and holds three.
     unsettled: share of guests whose plans often fall through.   miss, missMore: chance a settled or an unsettled guest drops out.
     cannot: share of dropouts who are unable to come. The rest chose not to.   tells: chance a guest who drops out sends word unasked.
     answers: chance a guest answers when asked again.
     prep: days before supper that cooking starts.   lag: days a message takes each way.
     ahead, between, after: chance a neighbor takes the supper when offered before cooking, between cooking and supper, or on the day. With `ahead` at 0 the host offers only what has been cooked.
     deter: chance an unsettled guest declines an invitation that carries a charge.   deterAll: 1 to let settled guests decline at the same rate. Added in round 15; 0 keeps the first behavior. */
  var SHARES = ['unsettled', 'miss', 'missMore', 'cannot', 'tells', 'answers', 'ahead', 'between', 'after', 'deter'];

  function normalize(input) {
    var p = Object.assign({}, DEFAULTS, input || {});
    if (WAYS.indexOf(p.way) < 0) throw new Error('unknown way: ' + p.way);
    function num(k, lo, hi) { var v = p[k] === null || p[k] === '' || !isFinite(Number(p[k])) ? DEFAULTS[k] : Number(p[k]); return Math.max(lo, Math.min(hi, v)); }
    function whole(k, lo, hi) { p[k] = Math.round(num(k, lo, hi)); }
    SHARES.forEach(function (k) { p[k] = num(k, 0, 1); });
    whole('put', 0, 4); whole('deterAll', 0, 1); whole('prep', 1, 4); whole('lag', 0, 2); whole('seed', 0, MAX_SEED);
    return p;
  }

  /* The days of one invitation. Accepted on day 0, supper on day SPAN. */
  function days(p) {
    var cook = SPAN - p.prep, ask = Math.max(0, cook - 2 * p.lag);
    return { cook: cook, ask: ask, reach: ask + p.lag, back: ask + 2 * p.lag };
  }

  /* One guest and every occasion. Nothing here depends on the rule.
     known: the day a guest who drops out learns it, 1 to SPAN.   n: one draw for whether a neighbor says yes. */
  function story(input) {
    var p = normalize(input), k = function (t, e) { return keyed(p.seed, t, 8300 + e); };
    var unsettled = k(0, 0) < p.unsettled, list = [];
    for (var t = 0; t < TIMES; t++) list.push({
      drop: k(t, 1) < (unsettled ? p.missMore : p.miss), cannot: k(t, 2) < p.cannot, known: 1 + Math.floor(k(t, 3) * SPAN),
      tells: k(t, 4) < p.tells, answers: k(t, 5) < p.answers, n: k(t, 6), shy: k(t, 7) < p.deter });
    return { unsettled: unsettled, list: list };
  }

  /* What the host has heard by cooking day. Word arriving on that day is in time. */
  function hears(way, o, p, d) {
    var heard = o.drop && o.tells ? o.known + p.lag : NEVER, asked = false, silent = false;
    if ((way === 'remind' || way === 'confirm') && heard > d.ask) {
      asked = true;
      if (!o.answers) silent = true;
      else if (o.drop && o.known <= d.reach) heard = Math.min(heard, d.back);
    }
    return { heard: heard, asked: asked, silent: silent, off: heard <= d.cook };
  }

  /* short: occasions with too little in the pantry to invite.   shy: invitations declined because of the charge.
     shared: suppers eaten with the guest.   neighbor: suppers eaten by a neighbor.   neighborAhead: of those, invited before cooking began.   wasted: suppers cooked and eaten by nobody.
     spared: dropouts for whom nothing was cooked.   bare: the guest came and nothing had been cooked.
     asked: second questions sent.   offers: offers made to a neighbor.
     pressed: guests who came after choosing not to.   charged: wasted suppers the guest repaid.   chargedCannot: of those, guests unable to come. */
  var FIELDS = ['short', 'shy', 'cooked', 'shared', 'neighbor', 'neighborAhead', 'wasted', 'spared', 'bare', 'asked', 'offers', 'pressed', 'charged', 'chargedCannot'];

  function run(input, trace, given) {
    var p = normalize(input), s = given || story(p), way = p.way, d = days(p), r = { log: [], unsettled: s.unsettled };
    FIELDS.forEach(function (f) { r[f] = 0; });
    var store = ONE;
    function add(f, what) { r[f]++; return what; }
    for (var t = 0; t < s.list.length; t++) {
      var o = s.list[t], what, cook = false, guest = !o.drop, other = false;
      if (t > 0) store = Math.min(CAP, store + p.put);
      if (store < ONE) what = add('short', 'short');
      else if (way === 'charge' && (s.unsettled || p.deterAll) && o.shy) what = add('shy', 'shy');
      else {
        var h = hears(way, o, p, d);
        if (h.asked) r.asked++;
        if (h.off) {
          if (way === 'onward' && p.ahead > 0) { r.offers++; other = o.n < p.ahead; }
          cook = other; if (other) r.neighborAhead++;
          if (!cook) what = add('spared', 'spared');
        } else if (way === 'confirm' && h.silent) what = o.drop ? add('spared', 'spared') : add('bare', 'bare');
        else cook = true;
        if (cook) {
          store -= ONE; r.cooked++;
          if (way === 'bind' && o.drop && !o.cannot) { guest = true; r.pressed++; }
          if (guest) what = add('shared', 'shared');
          else {
            if (way === 'onward' && !other) { r.offers++; other = o.n < (h.heard < SPAN ? p.between : p.after); }
            if (other) what = add('neighbor', 'neighbor');
            else {
              what = add('wasted', 'wasted');
              if (way === 'charge') { r.charged++; if (o.cannot) r.chargedCannot++; store = Math.min(CAP, store + ONE); }
            }
          }
        }
      }
      if (trace) r.log.push({ t: t, what: what, store: store / ONE });
    }
    r.left = store / ONE;
    return r;
  }

  function blank() { var e = { runs: 0, left: 0 }; FIELDS.forEach(function (f) { e[f] = 0; }); return e; }
  function sum(e, r) { e.runs++; e.left += r.left; FIELDS.forEach(function (f) { e[f] += r[f]; }); }
  /* Every rule on the same guests. `fewer` and `more` count guests who shared fewer or more suppers than under `trust`. */
  function compare(input, count, from) {
    var p = normalize(input), n = count === undefined ? RUNS : count, first = from === undefined ? p.seed : from, out = {};
    if (!(n >= 1 && n <= 20000 && Math.floor(n) === n && first >= 0 && Math.floor(first) === first && first + n - 1 <= MAX_SEED)) throw new Error('bad range of seeds');
    WAYS.forEach(function (w) { out[w] = blank(); out[w].fewer = 0; out[w].more = 0; out[w].settled = blank(); out[w].unsettled = blank(); });
    for (var i = 0; i < n; i++) {
      var q = Object.assign({}, p, { seed: first + i }), s = story(q), base = 0;
      WAYS.forEach(function (w) {
        q.way = w; var r = run(q, false, s), e = out[w];
        if (w === 'trust') base = r.shared;
        if (r.shared < base) e.fewer++; if (r.shared > base) e.more++;
        sum(e, r); sum(s.unsettled ? e.unsettled : e.settled, r);
      });
    }
    return out;
  }
  return { RUNS: RUNS, MAX_SEED: MAX_SEED, TIMES: TIMES, SPAN: SPAN, ONE: ONE, CAP: CAP, WAYS: WAYS, NAMES: NAMES, DEFAULTS: DEFAULTS, FIELDS: FIELDS,
    normalize: normalize, days: days, story: story, hears: hears, run: run, compare: compare };
}));
