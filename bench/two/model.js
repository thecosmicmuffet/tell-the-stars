/* The two bench. Rest before you fall, and leave bread behind you.
   One person needs bread every week. One person brings it. There's no field, and nobody else knows.
   Coming is work. Whoever keeps coming without a rest gets more likely to fall ill, and then nobody comes.
   Both of them are counted: the weeks one goes without bread, and the weeks the other is laid up. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('../quiet/model.js'));
  else root.TwoModel = make(root.QuietModel);
}(typeof self !== 'undefined' ? self : this, function (Quiet) {
  'use strict';
  var WEEKS = 104, RUNS = 1000, MAX_SEED = 0x7fffffff, keyed = Quiet.keyed;
  /* rest: takes one week in `every` off.   ahead: leaves a second portion the week before.
     look: 'never', 'after' the first fall, or 'first', from the first week. */
  var WAYS = [
    { id: 'every', name: 'Come every week', rest: false, ahead: false, look: 'never' },
    { id: 'rest', name: 'Rest one week in four', rest: true, ahead: false, look: 'never' },
    { id: 'ahead', name: 'Rest, and leave bread for it', rest: true, ahead: true, look: 'never' },
    { id: 'after', name: 'Look for a third once you’ve fallen', rest: false, ahead: false, look: 'after' },
    { id: 'first', name: 'Look for a third from the start', rest: false, ahead: false, look: 'first' },
    { id: 'both', name: 'Rest, leave bread, and look', rest: true, ahead: true, look: 'first' }
  ];
  /* ill:   chance of falling in any week, however rested.     wear: added for each unit of weariness.
     mend:  weariness lost in a week off.                      load: weariness from carrying a second portion. A visit costs 1.
     seek:  weariness from looking for a third for a week.     find: chance in a week of finding someone they'd both have.
     none:  share of pairs for whom there's nobody to find.    through: spend the weeks off looking, too.
     stop:  give up looking after this many weeks of it. */
  var DEFAULTS = { way: 'ahead', every: 4, ill: 0.01, wear: 0.004, mend: 4, load: 0.5, seek: 0.5, find: 0.1, none: 0.3, through: false, stop: 104, seed: 1 };

  function wayOf(id) { for (var i = 0; i < WAYS.length; i++) if (WAYS[i].id === id) return WAYS[i]; throw new Error('unknown way: ' + id); }
  function normalize(input) {
    var p = Object.assign({}, DEFAULTS, input || {}); wayOf(p.way);
    function num(k, lo, hi, whole) { var v = p[k] === null || p[k] === '' || !isFinite(Number(p[k])) ? DEFAULTS[k] : Number(p[k]); v = Math.max(lo, Math.min(hi, v)); p[k] = whole ? Math.round(v) : v; }
    num('every', 2, 12, true); num('ill', 0, 0.2); num('wear', 0, 0.05); num('mend', 0, 20); num('load', 0, 3); num('seek', 0, 3); num('find', 0, 1); num('none', 0, 1); num('stop', 1, WEEKS, true); num('seed', 0, MAX_SEED, true); p.through = p.through === true;
    return p;
  }

  /* The same luck whatever they do: this week's draw for each person, and how long an illness beginning this week lasts, 4 to 10 weeks. */
  function luck(p, who, w) { return keyed(p.seed, w, 8100 + who); }
  function length(p, who, w) { return 4 + Math.floor(keyed(p.seed, w, 8102 + who) * 7); }

  /* hungry: weeks without bread.   gap: the longest run of them.   long: runs of four weeks or more.
     laid:   weeks the one who comes is laid up.   laid3: the same for the third.   falls, falls3: times each fell ill.
     visits, visits3: visits by each.   spare: second portions carried.   sought: weeks spent looking.   met: 1 if a third was found. */
  var FIELDS = ['hungry', 'long', 'laid', 'laid3', 'falls', 'falls3', 'visits', 'visits3', 'spare', 'sought', 'met'];
  function run(input, trace) {
    var p = normalize(input), way = wayOf(p.way), r = { log: [], gap: 0 }; FIELDS.forEach(function (f) { r[f] = 0; });
    var tired = [0, 0], back = [0, 0], met = false, turn = 0, known = [true, true], shelf = 0, streak = 0;
    var someone = keyed(p.seed, 0, 8104) >= p.none;
    for (var w = 1; w <= WEEKS; w++) {
      var up = [], fell = [false, false], came = -1, extra = 0, looked = false, i;
      for (i = 0; i < 2; i++) {
        if (i === 1 && !met) { up[i] = false; continue; }
        if (w >= back[i] && luck(p, i, w) < p.ill + p.wear * tired[i]) { fell[i] = true; back[i] = w + length(p, i, w); tired[i] = 0; r[i ? 'falls3' : 'falls']++; }
        up[i] = w >= back[i];
        if (!up[i]) r[i ? 'laid3' : 'laid']++;
      }
      // Who sets out. With a third, they take turns. One covers for the other from the week after hearing they're ill.
      var due = 0;
      if (met) { due = turn; if (!known[due] && known[1 - due]) due = 1 - due; turn = 1 - turn; }
      var off = way.rest && !met && w % p.every === 0;
      if (up[due] && !off) {
        came = due; r[due ? 'visits3' : 'visits']++;
        if (way.ahead && !met && (w + 1) % p.every === 0) { extra = 1; r.spare++; }
      }
      var ate = came >= 0 || shelf > 0;
      shelf = extra;                                  // A second portion keeps for one week.
      // Looking for a third is done by the one who comes, on top of coming. Any work in a week off and it isn't one: nothing mends.
      if (!met && up[0] && r.sought < p.stop && !(off && !p.through) && (way.look === 'first' || (way.look === 'after' && r.falls > 0))) { looked = true; r.sought++; }
      for (i = 0; i < 2; i++) {
        var work = (came === i ? 1 + p.load * extra : 0) + (i === 0 && looked ? p.seek : 0);
        tired[i] = work > 0 ? tired[i] + work : Math.max(0, tired[i] - p.mend);
        known[i] = up[i];
      }
      if (looked && someone && keyed(p.seed, w, 8105) < p.find) { met = true; r.met = 1; turn = 1; known[1] = true; }
      if (ate) streak = 0; else { r.hungry++; streak++; if (streak === 4) r.long++; if (streak > r.gap) r.gap = streak; }
      if (trace) r.log.push({ week: w, came: came, off: off, up: up.slice(), fell: fell, ate: ate, extra: extra, looked: looked, met: met, tired: tired.slice() });
    }
    return r;
  }

  function ensemble(input, count, from) {
    var p = normalize(input), n = count === undefined ? RUNS : count, first = from === undefined ? p.seed : from;
    if (!(n >= 1 && Math.floor(n) === n && first >= 0 && Math.floor(first) === first && first + n - 1 <= MAX_SEED)) throw new Error('bad range of seeds');
    var e = { runs: n, gap: 0, alone: { runs: 0, hungry: 0, laid: 0, long: 0 } }; FIELDS.forEach(function (f) { e[f] = 0; });
    for (var i = 0; i < n; i++) {
      var q = Object.assign({}, p, { seed: first + i }), r = run(q); FIELDS.forEach(function (f) { e[f] += r[f]; }); e.gap += r.gap;
      if (keyed(q.seed, 0, 8104) < p.none) { e.alone.runs++; e.alone.hungry += r.hungry; e.alone.laid += r.laid; e.alone.long += r.long; }
    }
    return e;
  }
  return { WEEKS: WEEKS, RUNS: RUNS, MAX_SEED: MAX_SEED, WAYS: WAYS, DEFAULTS: DEFAULTS, FIELDS: FIELDS, normalize: normalize, run: run, ensemble: ensemble, wayOf: wayOf, Quiet: Quiet };
}));
