/* The errand bench. Somebody needs looking after for longer than any one steward
   stays. What should each steward leave for the next?

   The person has one lasting need, 0 to 5. Each day has its own weather, 0 to 5,
   which everyone can see. The right thing to do is (need + weather) mod 6, and every
   steward knows that much. Only the need has to be learned or handed on. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('../quiet/model.js'));
  else root.ErrandModel = make(root.QuietModel);
}(typeof self !== 'undefined' ? self : this, function (Quiet) {
  'use strict';

  var NOTES = ['nothing', 'errand', 'reason', 'both'];
  var DEFAULTS = { note: 'both', turns: 0.2, speaks: 0.25, misheard: 0.1, telling: 1, listens: true, mistaken: false, stays: false, seed: 1 };
  var KINDS = 6, STEWARDS = 6, DAYS = 10, RUNS = 4000;
  var keyed = Quiet.keyed;

  function normalize(input) {
    var p = Object.assign({}, DEFAULTS, input || {});
    if (NOTES.indexOf(p.note) < 0) throw new Error('unknown note: ' + p.note);
    function num(k, lo, hi, whole) { var v = p[k] === null || p[k] === '' || !isFinite(Number(p[k])) ? DEFAULTS[k] : Number(p[k]); v = Math.max(lo, Math.min(hi, v)); p[k] = whole ? Math.round(v) : v; }
    num('turns', 0, 1); num('speaks', 0, 1); num('misheard', 0, 1); num('telling', 0, 4, true); num('seed', 0, 0x7ffffff, true);
    p.listens = p.listens !== false; p.stays = p.stays === true; p.mistaken = p.mistaken === true;
    return p;
  }
  function right(need, weather) { return (need + weather) % KINDS; }
  function other(x, u) { return (x + 1 + Math.floor(u * (KINDS - 1))) % KINDS; }

  // What nobody's note can change: the need, the weather, and the days on which the person says how it was.
  function world(p) {
    var need = Math.floor(keyed(p.seed, 0, 1000) * KINDS), weather = [], speaks = [], w = Math.floor(keyed(p.seed, 0, 1001) * KINDS);
    for (var d = 0; d < STEWARDS * DAYS; d++) {
      if (d && keyed(p.seed, d, 1002) < p.turns) w = other(w, keyed(p.seed, d, 1003));
      weather.push(w); speaks.push(keyed(p.seed, d, 1004) < p.speaks);
    }
    return { need: need, weather: weather, speaks: speaks };
  }

  /* The first steward found the person and knows the need, or is sure of the wrong one if `mistaken`.
     A steward holds a list of needs it still thinks possible, and acts on the first.
     An errand names the thing to do and not the need. Its steward does just that, every day, until the person says it's wrong.
     When the person says how it was, a listening steward learns: a yes settles the need, and a no strikes one need off.
     The last `telling` days of a stay go to explaining, if a reason is given. Nothing is done for the person on those days.
     With both, the next steward checks whether the reason gives the errand in today's weather, and if it doesn't, hears both again. That takes one more day, from the newcomer. */
  function run(input, trace) {
    var p = normalize(input), W = world(p), out = { days: STEWARDS * DAYS, right: 0, wrong: 0, telling: 0, corrected: 0, thanked: 0, carried: 0, caught: 0, byStay: [], startsRight: 0 };
    var log = [], maybe = [W.need], errand = null, busy = 0;
    if (p.mistaken) { var bad0 = other(W.need, keyed(p.seed, 0, 1005)); maybe = [bad0].concat([0, 1, 2, 3, 4, 5].filter(function (x) { return x !== bad0; }).sort(function (a, b) { return keyed(p.seed, a, 1200) - keyed(p.seed, b, 1200); })); }
    for (var s = 0; s < STEWARDS; s++) {
      var good = 0;
      if (s && !p.stays) {
        var day0 = s * DAYS, u = function (k) { return keyed(p.seed, s, 1100 + k); };
        // Everyone's own order for guessing, the same under every note.
        var guess = [0, 1, 2, 3, 4, 5].sort(function (a, b) { return keyed(p.seed, s * 8 + a, 1200) - keyed(p.seed, s * 8 + b, 1200); });
        var toldNeed = maybe[0], told = errandOf(maybe, errand, W.weather[day0 - 1]), last = W.weather[day0 - 1];
        maybe = guess; errand = null; busy = 0;
        var heardNeed = u(1) < p.misheard ? other(toldNeed, u(2)) : toldNeed, heardErrand = u(3) < p.misheard ? other(told, u(4)) : told;
        if (p.note === 'errand') errand = heardErrand;
        if (p.note === 'both') for (var again = 1; right(heardNeed, last) !== heardErrand && again <= 20; again++) {
          out.caught++; busy++;
          heardNeed = u(10 * again + 1) < p.misheard ? other(toldNeed, u(10 * again + 2)) : toldNeed; heardErrand = u(10 * again + 3) < p.misheard ? other(told, u(10 * again + 4)) : told;
        }
        if (p.note === 'reason' || p.note === 'both') { maybe = [heardNeed].concat(guess.filter(function (x) { return x !== heardNeed; })); if (heardNeed !== W.need) out.carried++; }
        if (errandOf(maybe, errand, W.weather[day0]) === right(W.need, W.weather[day0])) out.startsRight++;
      }
      for (var k = 0; k < DAYS; k++) {
        var d = s * DAYS + k, w = W.weather[d], explains = (p.note === 'reason' || p.note === 'both') && !p.stays && s < STEWARDS - 1 && k >= DAYS - p.telling;
        if (busy > 0 || explains) { if (busy > 0) busy--; out.telling++; if (trace) log.push({ day: d, steward: s, weather: w, did: null, right: null, said: null }); continue; }
        var act = errandOf(maybe, errand, w), ok = act === right(W.need, w), said = null;
        if (ok) { out.right++; good++; } else out.wrong++;
        if (W.speaks[d] && p.listens) {
          said = ok ? 'yes' : 'no';
          if (ok) { out.thanked++; maybe = [(act - w + KINDS) % KINDS]; }
          else { out.corrected++; var bad = (act - w + KINDS) % KINDS; maybe = maybe.filter(function (x) { return x !== bad; }); }
          errand = null;
        } else if (W.speaks[d] && !ok) { out.corrected++; said = 'no, and nobody listened'; }
        if (trace) log.push({ day: d, steward: s, weather: w, did: act, right: ok, said: said });
      }
      out.byStay.push(good);
    }
    if (trace) { out.log = log; out.need = W.need; }
    return out;
  }
  function errandOf(maybe, errand, w) { return errand !== null ? errand : right(maybe[0], w); }

  // Totals over many people.
  function ensemble(input, count, from) {
    var p = normalize(input), n = count || RUNS, e = { runs: n, byStay: [0, 0, 0, 0, 0, 0] }, K = ['days', 'right', 'wrong', 'telling', 'corrected', 'thanked', 'carried', 'caught', 'startsRight'];
    K.forEach(function (k) { e[k] = 0; });
    for (var i = 0; i < n; i++) { var r = run(Object.assign({}, p, { seed: (from === undefined ? 1 : from) + i })); K.forEach(function (k) { e[k] += r[k]; }); r.byStay.forEach(function (x, s) { e.byStay[s] += x; }); }
    return e;
  }
  return { NOTES: NOTES, DEFAULTS: DEFAULTS, KINDS: KINDS, STEWARDS: STEWARDS, DAYS: DAYS, RUNS: RUNS, normalize: normalize, world: world, right: right, run: run, ensemble: ensemble, Quiet: Quiet };
}));
