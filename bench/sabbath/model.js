/* The sabbath bench. Let everyone rest when you do.
   A grower, a hired hand, and a field. All three wear out. Each of them can rest one year in seven.
   The rules differ in who rests, and in whether they rest in the same year. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('../quiet/model.js'));
  else root.SabbathModel = make(root.QuietModel);
}(typeof self !== 'undefined' ? self : this, function (Quiet) {
  'use strict';
  var YEARS = 56, RUNS = 1000, MAX_SEED = 0x7fffffff, keyed = Quiet.keyed;
  /* The year of each seven in which each one rests. 0 for never. While the field rests, anyone who isn't resting hires out elsewhere. */
  var WAYS = [
    { id: 'none', name: 'Nobody rests', grower: 0, hand: 0, field: 0 },
    { id: 'grower', name: 'The grower rests', grower: 7, hand: 0, field: 0 },
    { id: 'field', name: 'The field rests', grower: 0, hand: 0, field: 7 },
    { id: 'apart', name: 'Each rests, in different years', grower: 2, hand: 4, field: 7 },
    { id: 'together', name: 'All rest in the same year', grower: 7, hand: 7, field: 7 }
  ];
  /* best, worn: what the field gives each of two workers in a good year, when it's most rested and when it's worn out.   open: what it gives at first.
     tire, heal: how much of the way it moves toward worn when it's worked, and toward best when it isn't.
     alone: what one worker brings in of what two would.   hire: bread a person earns in a year's work elsewhere.
     ill: chance of being laid up in any year, however rested.   wear: added for each year of weariness.   mend: weariness lost in a year off.
     lean, often: harvest in a lean year against a good one, and how often they come.   cap, rot: most the barn holds, and the share lost each year. */
  var DEFAULTS = { way: 'together', best: 1.7, worn: 1.1, open: 1.6, tire: 0.1, heal: 0.55, alone: 0.6, hire: 0.5, ill: 0.03, wear: 0.02, mend: 4, lean: 0.55, often: 0.2, cap: 6, rot: 0.1, seed: 1 };
  function wayOf(id) { for (var i = 0; i < WAYS.length; i++) if (WAYS[i].id === id) return WAYS[i]; throw new Error('unknown way: ' + id); }
  function normalize(input) {
    var p = Object.assign({}, DEFAULTS, input || {}); wayOf(p.way);
    function num(k, lo, hi, whole) { var v = p[k] === null || p[k] === '' || !isFinite(Number(p[k])) ? DEFAULTS[k] : Number(p[k]); v = Math.max(lo, Math.min(hi, v)); p[k] = whole ? Math.round(v) : v; }
    num('best', 0, 4); num('worn', 0, 4); p.best = Math.max(p.best, p.worn); num('open', p.worn, p.best); num('tire', 0, 1); num('heal', 0, 1); num('alone', 0.5, 1); num('hire', 0, 2);
    num('ill', 0, 0.5); num('wear', 0, 0.2); num('mend', 0, 20); num('lean', 0, 1); num('often', 0, 1); num('cap', 0, 20); num('rot', 0, 0.9); num('seed', 0, MAX_SEED, true);
    // byhand: true if one worker alone wears the field half as much as two. Otherwise a year's work wears it the same, whoever did it.
    p.byhand = p.byhand === true;
    // at: try other years of the seven, as [grower, hand, field], in place of the rule's own.
    if (!(Array.isArray(p.at) && p.at.length === 3)) delete p.at;
    return p;
  }
  /* short: measures of bread the two of them lacked between them. They eat alike.   bare: years they went short.
     laid0, laid1: years the grower and the hand were laid up.   work0, work1: years each worked.   off0, off1: years each rested.
     fallow: years the field wasn't worked.   grown, hired, spilt, rotted, left: measures of bread.   ground: the field's yield, averaged over the years. */
  var FIELDS = ['short', 'bare', 'laid0', 'laid1', 'work0', 'work1', 'off0', 'off1', 'fallow', 'grown', 'hired', 'spilt', 'rotted', 'left', 'ground'];
  function run(input, trace) {
    var p = normalize(input), way = p.at ? { grower: p.at[0], hand: p.at[1], field: p.at[2] } : wayOf(p.way), r = { log: [] }; FIELDS.forEach(function (f) { r[f] = 0; });
    var barn = Math.min(2, p.cap), opening = barn, tired = [0, 0], g = p.open, rests = [way.grower, way.hand];
    for (var y = 1; y <= YEARS; y++) {
      var at = (y - 1) % 7 + 1, lying = way.field === at, lean = keyed(p.seed, y, 8700) < p.often, did = [], i, start = tired.slice(), was = g;
      for (i = 0; i < 2; i++) {
        // The same draw for the same person and year, whatever the rule.
        did[i] = keyed(p.seed, y, 8701 + i) < p.ill + p.wear * tired[i] ? 'ill' : rests[i] === at ? 'rest' : lying ? 'hire' : 'work';
        if (did[i] === 'ill') { r['laid' + i]++; tired[i] = 0; }
        else if (did[i] === 'rest') { r['off' + i]++; tired[i] = Math.max(0, tired[i] - p.mend); }
        else { r['work' + i]++; tired[i]++; }
      }
      var hands = (did[0] === 'work') + (did[1] === 'work'), got = 2 * g * (hands === 2 ? 1 : hands === 1 ? p.alone : 0) * (lean ? p.lean : 1);
      var wage = p.hire * ((did[0] === 'hire') + (did[1] === 'hire')), have = barn + got + wage, ate = Math.min(2, have); have -= ate;
      var spilt = Math.max(0, have - p.cap); have -= spilt; var rotted = have * p.rot; barn = have - rotted;
      g += hands ? p.tire * (p.byhand ? hands / 2 : 1) * (p.worn - g) : p.heal * (p.best - g); if (!hands) r.fallow++;
      r.grown += got; r.hired += wage; r.short += 2 - ate; if (2 - ate > 1e-9) r.bare++; r.spilt += spilt; r.rotted += rotted; r.ground += was;
      if (trace) r.log.push({ year: y, at: at, lean: lean, did: did, tired: start, ground: was, got: got, wage: wage, ate: ate, spilt: spilt, rotted: rotted, barn: barn });
    }
    r.left = barn - opening; r.ground /= YEARS;
    return r;
  }
  function ensemble(input, count, from) {
    var p = normalize(input), n = count === undefined ? RUNS : count, first = from === undefined ? p.seed : from;
    if (!(n >= 1 && Math.floor(n) === n && first >= 0 && Math.floor(first) === first && first + n - 1 <= MAX_SEED)) throw new Error('bad range of seeds');
    var e = { runs: n }; FIELDS.forEach(function (f) { e[f] = 0; });
    for (var i = 0; i < n; i++) { var r = run(Object.assign({}, p, { seed: first + i })); FIELDS.forEach(function (f) { e[f] += r[f]; }); }
    return e;
  }
  return { YEARS: YEARS, RUNS: RUNS, MAX_SEED: MAX_SEED, WAYS: WAYS, DEFAULTS: DEFAULTS, FIELDS: FIELDS, normalize: normalize, run: run, ensemble: ensemble, Quiet: Quiet };
}));
