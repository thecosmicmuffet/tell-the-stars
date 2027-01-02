/* The craft bench. Let the help be known beforehand, and let it follow.
   A person lives by field work. Some of them would rather take up a craft, which takes years to learn
   and brings in little meanwhile. A giver sets aside the same amount of grain for each person, and the rules
   differ in how it is handed over. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('../quiet/model.js'));
  else root.CraftModel = make(root.QuietModel);
}(typeof self !== 'undefined' ? self : this, function (Quiet) {
  'use strict';

  var YEARS = 40, RUNS = 1000, MAX_SEED = 0x7ffffff, EPS = 1e-9, keyed = Quiet.keyed;
  var WAYS = ['none', 'unsaid', 'field', 'promise', 'ahead', 'tied'];
  var NAMES = { none: 'Nothing given', unsaid: 'Fill gaps, nothing promised', field: 'Promise, for field years only',
    promise: 'Promise to fill gaps', ahead: 'Hand it over at the start', tied: 'Hand it over only to those who begin' };
  /* purse:  measures set aside for each person. A measure is a year's bread.
     until:  years for which gaps are filled.   field: middle good-year harvest in the field; each person is within a fifth of it.
     wish:   share of people who would rather do the craft.
     learn:  middle number of years to learn it; each person is within two of it.   early: what a year of learning brings in.
     low, high: range of what the learned craft brings in, in a good year.   heed: share of those who wish who give the wish up if the craft pays less than their field.
     lean:   harvest in a lean year against a good one.   rot: share lost each year, in the barn and in what is set aside alike.
     cap:    most a barn holds.   bear: shortage in a year that a learner bears; beyond it they go back to the field and start over later.
     back:   hungry years in the learned craft after which they return to the field for good, if the field pays better. 0 for never.
     anyBack: 1 to let them return even from a craft that pays at least as well as the field, as this bench first did.
     accept: share of those content in the field who take up the craft when that is the only way to get the grain.
     margin: extra measures a person wants in view before beginning. */
  var DEFAULTS = { way: 'promise', purse: 3, until: 12, field: 1.25, wish: 0.6, learn: 4, early: 0.3, low: 0.9, high: 1.7, heed: 0,
    lean: 0.4, rot: 0.08, cap: 6, bear: 0.25, back: 4, accept: 0.5, margin: 0, anyBack: 0, seed: 1 };

  function normalize(input) {
    var p = Object.assign({}, DEFAULTS, input || {});
    if (WAYS.indexOf(p.way) < 0) throw new Error('unknown way: ' + p.way);
    function num(k, lo, hi, whole) { var v = p[k] === null || p[k] === '' || !isFinite(Number(p[k])) ? DEFAULTS[k] : Number(p[k]); v = Math.max(lo, Math.min(hi, v)); p[k] = whole ? Math.round(v) : v; }
    num('purse', 0, 8); num('until', 0, YEARS, true); num('field', 0.5, 2.5); num('wish', 0, 1); num('learn', 1, 10, true); num('early', 0, 1);
    num('low', 0, 3); num('high', 0, 3); p.high = Math.max(p.high, p.low); num('heed', 0, 1); num('lean', 0, 1); num('rot', 0, 0.5);
    num('cap', 1, 12); num('bear', 0, 1); num('back', 0, YEARS, true); num('accept', 0, 1); num('margin', 0, 4); num('anyBack', 0, 1, true); num('seed', 0, MAX_SEED, true);
    return p;
  }

  /* One person and their weather. Nothing here depends on the rule. */
  function story(input) {
    var p = normalize(input), k = function (t, e) { return keyed(p.seed, t, 8600 + e); }, lean = false, ys = [];
    for (var y = 0; y < YEARS; y++) { lean = lean ? k(y, 0) >= 0.4 : k(y, 0) < 0.12; ys.push(lean); }
    var field = p.field * (0.8 + 0.4 * k(0, 1)), craft = p.low + (p.high - p.low) * k(0, 2), wish = k(0, 3) < p.wish;
    if (wish && craft < field && k(0, 4) < p.heed) wish = false;
    return { lean: ys, field: field, craft: craft, wish: wish, learn: Math.max(1, p.learn - 2 + Math.floor(k(0, 5) * 5)), start: k(0, 6), accepts: k(0, 7) < p.accept };
  }

  /* What a person expects to need, beyond what learning brings in, to get through the years of learning left. They plan on good years. */
  function cost(left, p) { return left * (1 - p.early) + p.margin; }

  /* short: measures the person lacked.   late: of those, after year `until`.   given, grown, eaten, lost, left: measures in the person's books.
     unused: measures set aside and never handed over, rot on them included.
     began: 1 if they ever began to learn.   learned: 1 if they finished.   stayed: 1 if they are in the craft at the end.   returned: 1 if they left it after finishing.
     stopped: times a learner went back to the field.   dropped: years of learning lost that way.
     chosen: years spent in the work they would rather do, learning included.   pressed: 1 if they took up the craft only to get the grain. */
  var FIELDS = ['short', 'late', 'given', 'unused', 'grown', 'eaten', 'lost', 'left', 'began', 'learned', 'stayed', 'returned', 'stopped', 'dropped', 'chosen', 'pressed'];

  function run(input, trace, given) {
    var p = normalize(input), way = p.way, s = given || story(p), r = { log: [] }; FIELDS.forEach(function (f) { r[f] = 0; });
    var gaps = way === 'unsaid' || way === 'field' || way === 'promise';
    var wants = s.wish || (way === 'tied' && s.accepts && p.purse > 0);
    var barn = Math.min(p.cap, s.start), pot = way === 'none' ? 0 : p.purse, state = 'field', done = 0, hungry = 0, over = false;
    for (var y = 0; y < s.lean.length; y++) {
      var gift = 0, open = y < p.until, left = s.learn - done;
      if (way === 'ahead' && y === 0) { gift = pot; barn += gift; pot = 0; }
      var work = state;
      if (state === 'field' && wants && !over) {
        // An open promise is counted on only for the gaps it would fill in the years it covers. Tied grain is counted on in full.
        var hope = way === 'promise' ? Math.min(pot, Math.max(0, Math.min(left, p.until - y)) * (1 - p.early)) : way === 'tied' ? pot : 0;
        if (barn + hope >= cost(left, p) - EPS) {
          work = 'learn'; r.began = 1; if (!s.wish) r.pressed = 1;
          if (way === 'tied') { gift = pot; barn += gift; pot = 0; }
        }
      }
      var got = (work === 'field' ? s.field : work === 'learn' ? p.early : s.craft) * (s.lean[y] ? p.lean : 1);
      barn += got; r.grown += got;
      var ate = Math.min(1, barn); barn -= ate;
      if (gaps && open && (way !== 'field' || work === 'field')) { var fill = Math.min(pot, 1 - ate); pot -= fill; ate += fill; gift += fill; }
      var lack = 1 - ate;
      r.given += gift; r.eaten += ate; r.short += lack; if (!open) r.late += lack;
      if ((work !== 'field') === !!s.wish) r.chosen++;
      state = work;
      if (work === 'learn') {
        done++;
        if (done >= s.learn) { state = 'craft'; r.learned = 1; }
        else if (lack > p.bear + EPS) { state = 'field'; r.stopped++; r.dropped += done; done = 0; }
      } else if (work === 'craft' && lack > p.bear + EPS) {
        hungry++;
        if (p.back && hungry >= p.back && (p.anyBack || s.craft < s.field)) { state = 'field'; over = true; r.returned = 1; }
      }
      var keep = Math.min(barn, p.cap) * (1 - p.rot); r.lost += barn - keep; barn = keep; pot *= 1 - p.rot;
      if (trace) r.log.push({ year: y + 1, lean: s.lean[y], work: work, gift: gift, lack: lack, barn: barn });
    }
    r.left = barn; r.stayed = state === 'craft' ? 1 : 0; r.unused = way === 'none' ? 0 : p.purse - r.given;
    return r;
  }

  function blank() { var e = { runs: 0 }; FIELDS.forEach(function (f) { e[f] = 0; }); return e; }
  function sum(e, r) { e.runs++; FIELDS.forEach(function (f) { e[f] += r[f]; }); }
  /* Every rule on the same people. `worse` and `better` count people who went more or less short than with nothing given.
     `wished` and `content` split by what the person wanted. */
  function compare(input, count, from) {
    var p = normalize(input), n = count === undefined ? RUNS : count, first = from === undefined ? p.seed : from, out = {};
    if (!(n >= 1 && n <= 20000 && Math.floor(n) === n && first >= 0 && Math.floor(first) === first && first + n - 1 <= MAX_SEED)) throw new Error('bad range of seeds');
    WAYS.forEach(function (w) { out[w] = blank(); out[w].worse = 0; out[w].better = 0; out[w].wished = blank(); out[w].content = blank(); });
    for (var i = 0; i < n; i++) {
      var q = Object.assign({}, p, { seed: first + i }), s = story(q), base = 0;
      WAYS.forEach(function (w) {
        q.way = w; var r = run(q, false, s), e = out[w];
        if (w === 'none') base = r.short;
        if (r.short > base + EPS) e.worse++; if (r.short < base - EPS) e.better++;
        sum(e, r); sum(s.wish ? e.wished : e.content, r);
      });
    }
    return out;
  }
  return { YEARS: YEARS, RUNS: RUNS, MAX_SEED: MAX_SEED, WAYS: WAYS, NAMES: NAMES, DEFAULTS: DEFAULTS, FIELDS: FIELDS,
    normalize: normalize, story: story, cost: cost, run: run, compare: compare };
}));
