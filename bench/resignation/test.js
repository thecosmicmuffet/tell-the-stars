'use strict';

const assert = require('assert');
const M = require('./model.js');

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
}

function near(a, b, eps, msg) {
  assert.ok(Math.abs(a - b) <= eps, (msg || 'expected near') + ': ' + a + ' vs ' + b);
}

function stripMode(world) {
  const copy = Object.assign({}, world);
  delete copy.mode;
  return copy;
}

function sum(a) {
  return a.reduce((acc, x) => acc + x, 0);
}

// 1. Canonical floor and replenishment ceiling
check('floor is 11/26', () => {
  near(M.FLOOR, 11 / 26, 1e-12);
});

check('ringCeiling matches 4 * 0.012 * (0.62 - 11/26) on default', () => {
  const expected = 4 * 0.012 * (0.62 - 11 / 26);
  near(M.ringCeiling(M.DEFAULT_CONFIG), expected, 1e-12);
});

check('ringCeiling reflects uneven lastFallow', () => {
  const expected = 3 * 0.012 * (0.62 - 11 / 26) + 0.012 * (0.40 - 11 / 26);
  near(M.ringCeiling({ lastFallow: 0.40 }), expected, 1e-12);
});

// 2. Shared keyed hash sanity
check('keyed is deterministic, bounded in [0, 1), and unbiased over 10,000 draws', () => {
  let total = 0;
  for (let i = 0; i < 10000; i++) {
    const a = M.keyed(41 + (i % 100), Math.floor(i / 100), 12);
    const b = M.keyed(41 + (i % 100), Math.floor(i / 100), 12);
    assert.strictEqual(a, b);
    assert.ok(a >= 0 && a < 1);
    total += a;
  }
  const mean = total / 10000;
  near(mean, 0.5, 0.02, 'keyed mean should be near 0.5');
});

// 3. normalizeConfig preserves explicit zeros and false booleans
check('normalizeConfig preserves explicit zeros and false', () => {
  const c = M.normalizeConfig({
    seed: 0,
    start: 0,
    startSpread: 0,
    fallowRate: 0,
    reserve: 0,
    willing: 0,
    cost: 0,
    berthCost: 0,
    remoteCost: 0,
    noticeCost: 0,
    term: 0,
    noticeLead: 0,
    resignBelow: 0,
    canRefuse: false
  });
  assert.strictEqual(c.seed, 0);
  assert.strictEqual(c.start, 0);
  assert.strictEqual(c.startSpread, 0);
  assert.strictEqual(c.fallowRate, 0);
  assert.strictEqual(c.reserve, 0);
  assert.strictEqual(c.willing, 0);
  assert.strictEqual(c.cost, 0);
  assert.strictEqual(c.berthCost, 0);
  assert.strictEqual(c.remoteCost, 0);
  assert.strictEqual(c.noticeCost, 0);
  assert.strictEqual(c.term, 0);
  assert.strictEqual(c.noticeLead, 0);
  assert.strictEqual(c.resignBelow, 0);
  assert.strictEqual(c.canRefuse, false);
});

// 4. Analytical fallow curve with zero costs
check('zero-cost ground follows exact fallow relaxation', () => {
  const ticks = 100;
  const res = M.runWorld('bound', {
    ticks: ticks,
    start: 0.20,
    startSpread: 0,
    fallow: 0.62,
    lastFallow: 0.62,
    fallowRate: 0.012,
    cost: 0,
    berthCost: 0,
    remoteCost: 0,
    noticeCost: 0
  }, true);
  const expected = 0.62 - 0.42 * Math.pow(1 - 0.012, ticks);
  res.final.forEach((v) => near(v, expected, 1e-12));
  assert.strictEqual(res.berthServed, ticks);
  assert.strictEqual(res.berthMissed, 0);
  assert.strictEqual(res.careServed + res.careMissed, ticks);
  near(res.budgetError, 0, 1e-12);
});

// 5. Cross-world exact equivalences
check('priced equals free when noticeCost=0', () => {
  const res = M.runAll({ noticeCost: 0, seed: 41 }, true);
  assert.deepStrictEqual(stripMode(res.priced), stripMode(res.free));
});

check('sponsored equals priced when berthCost=0', () => {
  const res = M.runAll({ berthCost: 0, seed: 41 }, true);
  assert.deepStrictEqual(stripMode(res.sponsored), stripMode(res.priced));
});

check('walkaway equals priced when canRefuse=false (zero refusals/overstays/walkaways)', () => {
  const res = M.runAll({ canRefuse: false, seed: 41 }, true);
  assert.deepStrictEqual(stripMode(res.walkaway), stripMode(res.priced));
  assert.strictEqual(res.priced.handoffsRefused, 0);
  assert.strictEqual(res.priced.overstayTicks, 0);
  assert.strictEqual(res.walkaway.walkaways, 0);
  assert.strictEqual(res.walkaway.unownedTicks, 0);
});

check('bound, free, priced, walkaway are identical when term=0', () => {
  const res = M.runAll({ term: 0, seed: 41 }, true);
  const base = stripMode(res.bound);
  ['free', 'priced', 'walkaway'].forEach((m) => {
    assert.deepStrictEqual(stripMode(res[m]), base);
  });
  assert.strictEqual(res.bound.noticesPublished, 0);
  assert.strictEqual(res.bound.handoffs, 0);
});

// 6. Hand-traced refusal, overstay, unfunded notice, and walkaway
// ticks=20, start=0.20, fallowRate=0, reserve=0.50, cost=0, berthCost=0.01, noticeCost=0.02, term=5, noticeLead=3, retryGap=4.
check('hand-traced refusal, overstay, unfunded notice, and walkaway', () => {
  const res = M.runAll({
    ticks: 20,
    shores: 4,
    start: 0.20,
    startSpread: 0,
    fallow: 0.20,
    lastFallow: 0.20,
    fallowRate: 0,
    reserve: 0.50,
    willing: 4,
    cost: 0,
    berthCost: 0.01,
    remoteCost: 0,
    noticeCost: 0.02,
    term: 5,
    noticeLead: 3,
    retryGap: 4,
    canRefuse: true,
    serviceLease: 1
  }, true);

  // priced: notices at t=6 (refused t=9), t=13 (refused t=16), unfunded at t=20; berth paid 16, missed 4.
  const pr = res.priced;
  assert.strictEqual(pr.noticesPublished, 2);
  assert.strictEqual(pr.noticesUnfunded, 1);
  assert.strictEqual(pr.handoffs, 0);
  assert.strictEqual(pr.handoffsRefused, 2);
  assert.strictEqual(pr.candidateRefusals, 6);
  assert.strictEqual(pr.berthServed, 16);
  assert.strictEqual(pr.berthMissed, 4);
  assert.strictEqual(pr.overstayTicks, 12);
  assert.strictEqual(pr.noticePendingTicks, 6);
  assert.strictEqual(pr.unownedTicks, 0);
  assert.strictEqual(pr.accountable, 0);
  near(pr.final[0], 0, 1e-12);
  near(pr.budgetError, 0, 1e-12);

  // free: notices at t=6, t=13, t=20 (0 fee); berth paid all 20.
  const fr = res.free;
  assert.strictEqual(fr.noticesPublished, 3);
  assert.strictEqual(fr.noticesUnfunded, 0);
  assert.strictEqual(fr.handoffsRefused, 2);
  assert.strictEqual(fr.berthServed, 20);
  assert.strictEqual(fr.berthMissed, 0);
  assert.strictEqual(fr.overstayTicks, 12);
  near(fr.noticeCostPaid, 0, 1e-12);
  near(fr.final[0], 0, 1e-12);

  // walkaway: notice at t=6, refused at t=9 -> accountable=-1; host 0 pays berth t=1..18, missed t=19..20.
  const wa = res.walkaway;
  assert.strictEqual(wa.noticesPublished, 1);
  assert.strictEqual(wa.walkaways, 1);
  assert.strictEqual(wa.handoffsRefused, 1);
  assert.strictEqual(wa.unownedTicks, 12);
  assert.strictEqual(wa.overstayTicks, 0);
  assert.strictEqual(wa.berthServed, 18);
  assert.strictEqual(wa.berthMissed, 2);
  assert.strictEqual(wa.berthSponsored, 0);
  assert.strictEqual(wa.accountable, -1);
  near(wa.final[0], 0, 1e-12);
});

// 7. Hand-traced detached sponsor pays berth without authority to resign
check('hand-traced detached sponsor pays berth without holding accountability', () => {
  const res = M.runAll({
    ticks: 10,
    shores: 4,
    start: 0.70,
    startSpread: 0,
    fallow: 0.70,
    lastFallow: 0.70,
    fallowRate: 0,
    reserve: 0.40,
    willing: 4,
    cost: 0,
    berthCost: 0.02,
    remoteCost: 0,
    noticeCost: 0.01,
    term: 50,
    noticeLead: 2,
    canRefuse: true
  }, true);

  const sp = res.sponsored;
  assert.strictEqual(sp.accountable, 0);
  assert.strictEqual(sp.noticesPublished, 0);
  assert.strictEqual(sp.berthSponsored, 10);
  assert.strictEqual(sp.berthServed, 10);
  near(sp.berthPaidBy[0], 0, 1e-12);
  near(sp.berthPaidBy[1], 0.08, 1e-12);
  near(sp.berthPaidBy[2], 0.06, 1e-12);
  near(sp.berthPaidBy[3], 0.06, 1e-12);

  const pr = res.priced;
  assert.strictEqual(pr.berthSponsored, 0);
  near(pr.berthPaidBy[0], 0.20, 1e-12);
  near(pr.berthPaidBy[1], 0, 1e-12);
});

// 8. Hand-traced successful handoff
check('hand-traced successful handoff transfers accountability and matches walkaway', () => {
  const res = M.runAll({
    ticks: 12,
    shores: 4,
    start: 0.70,
    startSpread: 0,
    fallow: 0.70,
    lastFallow: 0.70,
    fallowRate: 0,
    reserve: 0.40,
    willing: 4,
    cost: 0.01,
    berthCost: 0.01,
    remoteCost: 0,
    noticeCost: 0.01,
    term: 4,
    noticeLead: 2,
    canRefuse: true,
    serviceLease: 1
  }, true);

  const pr = res.priced;
  assert.strictEqual(pr.noticesPublished, 2);
  assert.strictEqual(pr.handoffs, 1);
  assert.strictEqual(pr.handoffsRefused, 0);
  assert.strictEqual(pr.accountable, 1);
  assert.deepStrictEqual(pr.accountableTicks, [6, 6, 0, 0]);
  assert.strictEqual(pr.noticePendingTicks, 4);
  assert.deepStrictEqual(stripMode(res.walkaway), stripMode(pr));
});

// 9. Zero willing shores leaves all care missed
check('zero willing shores leaves all care missed', () => {
  const res = M.runWorld('priced', { willing: 0, ticks: 100 }, false);
  assert.strictEqual(res.careMissed, 100);
  assert.strictEqual(res.careServed, 0);
  assert.strictEqual(res.maxGap, 100);
});

// 10. Full determinism
check('runAll is strictly deterministic', () => {
  const r1 = M.runAll(M.DEFAULT_CONFIG, true);
  const r2 = M.runAll(M.DEFAULT_CONFIG, true);
  assert.deepStrictEqual(r1, r2);
});

// 11. Per-preset exact conservation, bounds, and signed rate identity
Object.keys(M.PRESETS).forEach((presetKey) => {
  const res = M.runAll(M.PRESETS[presetKey], true);
  M.MODES.forEach((mode) => {
    const w = res[mode];
    const p = w.config;

    check(presetKey + '/' + mode + ': exact budget, tick, and cost conservation', () => {
      assert.strictEqual(w.location, 0);
      near(w.budgetError, 0, 1e-9);
      assert.strictEqual(sum(w.accountableTicks) + w.unownedTicks, p.ticks);
      assert.strictEqual(w.careServed + w.careMissed, p.ticks);
      assert.strictEqual(w.berthServed + w.berthMissed, p.ticks);
      assert.strictEqual(
        w.handoffs + w.handoffsRefused + (w.pendingAtEnd ? 1 : 0),
        w.noticesPublished
      );
      near(w.serviceCostPaid, w.careServed * p.cost, 1e-9);
      near(w.remoteCostPaid, w.careRemote * p.remoteCost, 1e-9);
      near(w.berthCostPaid, w.berthServed * p.berthCost, 1e-9);
      near(w.noticeCostPaid, mode === 'free' ? 0 : w.noticesPublished * p.noticeCost, 1e-9);
      near(sum(w.servicePaidBy), w.serviceCostPaid + w.remoteCostPaid, 1e-9);
      near(sum(w.berthPaidBy), w.berthCostPaid, 1e-9);
      near(sum(w.noticePaidBy), w.noticeCostPaid, 1e-9);
      if (mode !== 'walkaway') {
        assert.strictEqual(w.unownedTicks, 0);
        assert.strictEqual(w.walkaways, 0);
      }
      if (mode === 'bound') {
        assert.strictEqual(w.accountable, 0);
        assert.strictEqual(w.noticesPublished, 0);
      }
      if (mode !== 'sponsored') {
        assert.strictEqual(w.berthSponsored, 0);
      }
    });

    check(presetKey + '/' + mode + ': series bounds and signed rate identity', () => {
      assert.strictEqual(w.series.length, p.ticks);
      for (let i = 0; i < w.series.length; i++) {
        const row = w.series[i];
        const prevHost = i === 0 ? w.initial[0] : w.series[i - 1].hostStore;
        const prevMean = i === 0 ? sum(w.initial) / p.shores : w.series[i - 1].meanStore;
        assert.ok(row.minStore >= 0 && row.minStore <= M.MAX_STORE);
        assert.ok(row.hostStore >= 0 && row.hostStore <= M.MAX_STORE);
        near(row.rateHost, row.hostStore - prevHost, 1e-12);
        near(row.rateMean, row.meanStore - prevMean, 1e-12);
      }
    });
  });
});

// 12. Batch runner sanity
check('runBatch aggregates 24 fields with valid counts', () => {
  const batch = M.runBatch(M.DEFAULT_CONFIG, 24);
  assert.strictEqual(batch.count, 24);
  M.MODES.forEach((m) => {
    const a = batch.modes[m];
    assert.ok(a.allReady50 >= 0 && a.allReady50 <= 24);
    assert.ok(a.drained50 >= 0 && a.drained50 <= 24);
    assert.ok(a.allReady50 + a.drained50 <= 24);
    assert.ok(Number.isFinite(a.avgMinTail));
  });
});

// 13. Unknown mode throws
check('unknown mode throws', () => {
  assert.throws(() => M.runWorld('unknown', M.DEFAULT_CONFIG), /Unknown resignation mode/);
});

console.log('bench/resignation: ' + passed + ' checks passed.');
