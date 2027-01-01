/* The glean bench. Grain is transferred; learned capacity is not.
 * Two synthetic growers, one recipient of bread, not a model of health. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('../quiet/model.js'));
  else root.GleanModel = make(root.QuietModel);
}(typeof self !== 'undefined' ? self : this, function (Quiet) {
  'use strict';
  const YEARS = 60, MAX_SEED = 0x7fffffff, keyed = Quiet.keyed;
  const MODES = [
    { id: 'alone', name: 'Keep own grain' },
    { id: 'gift', name: 'Free bread' },
    { id: 'claim', name: 'Claim later surplus' }
  ];
  const DEFAULTS = { seed: 1, keep: 1, cap: 3, rot: 0.1, learn: 0.2, foodLink: 0.65,
    workChance: 0.9, askChance: 1, giftYears: 20, land: 0.9, claimShare: 0.5 };
  function normalize(input) {
    const p = Object.assign({}, DEFAULTS, input || {});
    function num(k, lo, hi, whole) {
      const x = p[k] == null || String(p[k]).trim() === '' || !Number.isFinite(Number(p[k])) ? DEFAULTS[k] : Number(p[k]);
      p[k] = Math.max(lo, Math.min(hi, x)); if (whole) p[k] = Math.round(p[k]);
    }
    num('seed', 0, MAX_SEED, true); num('keep', 0, 6); num('cap', 1, 6); num('rot', 0, 1);
    num('learn', 0, 1); num('foodLink', 0, 1); num('workChance', 0, 1); num('askChance', 0, 1);
    num('giftYears', 0, YEARS, true); num('land', 0, 1.5); num('claimShare', 0, 1);
    return p;
  }
  function years(p) {
    let lean = false;
    return Array.from({ length: YEARS }, (_, i) => {
      lean = lean ? keyed(p.seed, i, 8400) >= 0.4 : keyed(p.seed, i, 8400) < 0.12;
      return { lean, willing: keyed(p.seed, i, 8510) < p.workChance, asks: keyed(p.seed, i, 8511) < p.askChance };
    });
  }
  const FIELDS = ['aShort','bShort','afterShort','afterWork','aHarvest','bHarvest','given','taken','bWork',
    'aSpill','bSpill','aRot','bRot','aEnd','bEnd','strength','presented','unasked'];
  function run(input, mode = 'gift', trace = false, fixed) {
    if (!MODES.some(m => m.id === mode)) throw new Error('unknown mode: ' + mode);
    const p = normalize(input), ys = fixed || years(p);
    let a = Math.min(1.5, p.cap), b = 0.1, strength = 0.65, previousFood = 1, everGiven = false;
    const r = Object.fromEntries(FIELDS.map(k => [k, 0])); r.log = [];
    for (let i = 0; i < ys.length; i++) {
      const d = ys[i], aOpen = a, bOpen = b, startStrength = strength;
      // Work precedes this year's harvest and meals. Only last year's food affects
      // the stipulated time available to B; willingness is independent of the grant.
      const work = d.willing ? 1 - p.foodLink * (1 - previousFood) : 0;
      const weather = d.lean ? 0.35 : 1;
      const aHarvest = 1.97 * weather, bHarvest = strength * p.land * weather * work;
      a += aHarvest; b += bHarvest;
      const aAte = Math.min(1, a); a -= aAte;
      const ownFood = Math.min(1, b); b -= ownFood;
      const need = 1 - ownFood, ask = d.asks ? need : 0;
      const gift = mode !== 'alone' && i < p.giftYears ? Math.min(ask, Math.max(0, a - p.keep)) : 0;
      // Negative control: seize later surplus after own meal, solely because an earlier
      // gift happened. No debt, no agreed claim, no condition on present bread.
      const taken = mode === 'claim' && everGiven ? b * p.claimShare : 0;
      a += taken - gift; b -= taken;
      const ate = ownFood + gift; previousFood = ate;
      if (gift > 0) everGiven = true;
      const aSpill = Math.max(0, a - p.cap), bSpill = Math.max(0, b - p.cap);
      a -= aSpill; b -= bSpill;
      const aRot = a * p.rot, bRot = b * p.rot; a -= aRot; b -= bRot;
      strength += p.learn * (0.65 + (2.2 - 0.65) * work - strength);
      const row = { year: i+1, lean: d.lean, willing: d.willing, aOpen, bOpen, startStrength,
        work, aHarvest, bHarvest, aAte, ownFood, ask, gift, taken, ate, aSpill, bSpill, aRot, bRot,
        aEnd: a, bEnd: b, strength };
      if (trace) r.log.push(row);
      const delta = { aShort: 1-aAte, bShort: 1-ate, afterShort: i >= p.giftYears ? 1-ate : 0,
        afterWork: i >= p.giftYears ? work : 0, aHarvest, bHarvest, given: gift, taken, bWork: work,
        aSpill,bSpill,aRot,bRot,presented: ask,unasked: need-ask };
      for (const k of Object.keys(delta)) r[k] += delta[k];
    }
    Object.assign(r, { aEnd: a, bEnd: b, strength }); return r;
  }
  function batch(input, count = 1000) {
    const p = normalize(input);
    if (!Number.isInteger(count) || count < 1 || count > 10000 || p.seed + count - 1 > MAX_SEED)
      throw new Error('Use 1–10,000 seeds without crossing ' + MAX_SEED);
    const rows = Object.fromEntries(MODES.map(m => [m.id, Object.fromEntries(FIELDS.map(k => [k,0]))]));
    const paired = { lessB: 0, moreB: 0, moreA: 0, moreWork: 0, moreAfterWork: 0 };
    for (let j=0; j<count; j++) {
      const q = Object.assign({},p,{seed:p.seed+j}), ys = years(q);
      const rs = MODES.map(m => run(q,m.id,false,ys));
      for (let k=0;k<MODES.length;k++) for (const f of FIELDS) rows[MODES[k].id][f] += rs[k][f];
      const [a,b] = rs;
      if (b.bShort < a.bShort-1e-9) paired.lessB++;
      if (b.bShort > a.bShort+1e-9) paired.moreB++;
      if (b.aShort > a.aShort+1e-9) paired.moreA++;
      if (b.bWork > a.bWork+1e-9) paired.moreWork++;
      if (b.afterWork > a.afterWork+1e-9) paired.moreAfterWork++;
    }
    for (const r of Object.values(rows)) for (const f of FIELDS) r[f] /= count;
    return { count, rows, paired };
  }
  return { YEARS, MAX_SEED, DEFAULTS, MODES, FIELDS, normalize, run, batch };
}));
