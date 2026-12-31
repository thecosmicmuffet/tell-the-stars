'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const M = require('./model.js');
const Ret = require('../return/model.js');

const ROBUST = process.env.DOMAIN_ROBUST === '1';
let passed = 0;

function check(name, fn) {
  fn();
  passed++;
}

function near(a, b, tol, msg) {
  assert.ok(Math.abs(a - b) <= tol, (msg || '') + ' expected ' + b + ', got ' + a + ' (diff ' + Math.abs(a - b) + ')');
}

function assertConservation(w, label) {
  near(w.budgetError, 0, 1e-11, (label || w.mode) + ' budget conservation');
  assert.strictEqual(w.careServed + w.careMissed, w.config.ticks, (label || w.mode) + ' care partition');
  assert.strictEqual(w.berthServed + w.berthMissed + w.berthWaived, w.config.ticks, (label || w.mode) + ' berth partition');
  const sumAcc = w.accountableTicks.reduce(function (a, b) { return a + b; }, 0);
  assert.strictEqual(sumAcc + w.unownedTicks + w.commonsTicks, w.config.ticks, (label || w.mode) + ' tick partition');
  assert.strictEqual(w.debtEvents, 0, (label || w.mode) + ' zero debt events in commons');
  for (let i = 0; i < w.config.shores; i++) {
    assert.ok(w.final[i] >= -1e-12 && w.final[i] <= M.MAX_STORE + 1e-12, (label || w.mode) + ' store bounds');
  }
}

check('keyed hash matches Return model on 10,000 draws', function () {
  for (let i = 0; i < 10000; i++) {
    const s = 1 + (i * 19) % 50000;
    const t = i % 600;
    const e = i % 40;
    assert.strictEqual(M.keyed(s, t, e), Ret.keyed(s, t, e));
  }
});

check('analytical floor and ring ceiling match canonical values', function () {
  near(M.FLOOR, 11 / 26, 1e-15);
  near(M.LOSS / (M.GAIN + M.LOSS), M.FLOOR, 1e-15);
  near(M.ringCeiling(M.DEFAULT_CONFIG), 4 * 0.012 * (0.62 - 11 / 26), 1e-15);
  near(M.ringCeiling(M.DEFAULT_CONFIG), 0.009452307692307692, 1e-15);
});

check('Reclaim world matches Return model Reclaim on 100 default seeds', function () {
  for (let i = 0; i < 100; i++) {
    const seed = 41 + i;
    const a = M.runWorld('reclaim', Object.assign({}, M.DEFAULT_CONFIG, { seed: seed }), false);
    const b = Ret.runWorld('reclaim', Object.assign({}, Ret.DEFAULT_CONFIG, { seed: seed }), false);
    near(a.minTail, b.minTail, 1e-12, 'seed ' + seed + ' minTail');
    assert.strictEqual(a.careMissed, b.careMissed, 'seed ' + seed + ' careMissed');
    assert.strictEqual(a.unownedTicks, b.unownedTicks, 'seed ' + seed + ' unownedTicks');
    assert.strictEqual(a.reclaims, b.reclaims, 'seed ' + seed + ' reclaims');
    assert.strictEqual(a.handoffs, b.handoffs, 'seed ' + seed + ' handoffs');
  }
});

check('conservation and zero-debt across all four worlds and six presets', function () {
  Object.keys(M.PRESETS).forEach(function (pk) {
    const cfg = Object.assign({}, M.PRESETS[pk], { seed: 41 });
    M.MODES.forEach(function (mode) {
      const w = M.runWorld(mode, cfg, true);
      assertConservation(w, pk + '/' + mode);
      assert.strictEqual(w.series.length, w.config.ticks);
    });
  });
});

check('commons never creates debt: no shore pays below reserve while in commons', function () {
  ['tight', 'thin', 'sustainable'].forEach(function (pk) {
    ['commons', 'copyable'].forEach(function (mode) {
      for (let s = 41; s < 65; s++) {
        const w = M.runWorld(mode, Object.assign({}, M.PRESETS[pk], { seed: s }), true);
        assert.strictEqual(w.debtEvents, 0, pk + '/' + mode + '/seed ' + s);
        assert.ok(w.commonsTicks > 0, 'enters commons on ' + pk + '/' + mode + '/seed ' + s);
      }
    });
  });
});

check('missed care and missed berth remain visible in the commons on the thin ring', function () {
  const thin = Object.assign({}, M.PRESETS.thin, { seed: 41 });
  const c = M.runWorld('commons', thin, false);
  assertConservation(c, 'thin/commons');
  assert.ok(c.careMissed > 500, 'missed care stays visible: ' + c.careMissed);
  assert.ok(c.berthMissed > 400, 'missed berth stays visible: ' + c.berthMissed);
  assert.ok(c.allReady50, 'shores stay above reserve rather than forced into drain');
});

check('copyable commons collapses identically into rival commons when copyCost exceeds surplus', function () {
  const hi = Object.assign({}, M.DEFAULT_CONFIG, { seed: 41, copyCost: 0.25 });
  const r1 = M.runWorld('commons', hi, false);
  const r2 = M.runWorld('copyable', hi, false);
  assert.strictEqual(r2.liveCopies, 1);
  assert.strictEqual(r2.copiesMade, 0);
  assert.strictEqual(r2.berthWaived, 0);
  near(r1.minTail, r2.minTail, 1e-12);
  assert.strictEqual(r1.careMissed, r2.careMissed);
  assert.strictEqual(r1.careFree, r2.careFree);
  assert.strictEqual(r1.berthServed, r2.berthServed);
});

check('free copying (c = 0) on default tight berth copies to all four shores and waives berth', function () {
  const cfg = Object.assign({}, M.PRESETS.freecopy, { seed: 41 });
  const r = M.runWorld('copyable', cfg, false);
  assertConservation(r, 'freecopy/copyable');
  assert.strictEqual(r.liveCopies, 4);
  assert.strictEqual(r.copiesMade, 3);
  assert.strictEqual(r.copyCostPaid, 0);
  assert.strictEqual(r.berthWaived, r.commonsTicks);
  assert.ok(r.careFree > 500);
});

check('with zero willing shores in commons, all commons care is missed and zero debt occurs', function () {
  const cfg = Object.assign({}, M.DEFAULT_CONFIG, { seed: 41, willing: 0, canRefuse: true });
  ['commons', 'copyable'].forEach(function (mode) {
    const r = M.runWorld(mode, cfg, false);
    assertConservation(r, 'willing0/' + mode);
    assert.strictEqual(r.careFree, 0);
    assert.strictEqual(r.careMissed, 600);
    assert.strictEqual(r.copiesMade, 0);
  });
});

check('per-shore payment accounting sums exactly to totalCostPaid', function () {
  const cfg = Object.assign({}, M.DEFAULT_CONFIG, { seed: 41 });
  M.MODES.forEach(function (mode) {
    const r = M.runWorld(mode, cfg, false);
    const sum = function (arr) { return arr.reduce(function (a, b) { return a + b; }, 0); };
    const byShore = sum(r.berthPaidBy) + sum(r.servicePaidBy) + sum(r.noticePaidBy) + sum(r.answerPaidBy) + sum(r.copyPaidBy);
    near(byShore, r.totalCostPaid, 1e-12, mode + ' per-shore sum');
    assert.strictEqual(sum(r.freeCareBy), r.careFree, mode + ' freeCareBy sum');
  });
});

check('copyCost sweep is monotone in careMissed on 24 default fields', function () {
  const sw = M.sweepCopyCost(M.DEFAULT_CONFIG, [0, 0.008, 0.03, 0.08, 0.16], 24);
  assert.strictEqual(sw.length, 5);
  assert.ok(sw[0].avgCareMissed <= sw[2].avgCareMissed);
  assert.ok(sw[2].avgCareMissed <= sw[3].avgCareMissed);
  assert.ok(sw[3].avgCareMissed <= sw[4].avgCareMissed);
  assert.ok(sw[0].avgLiveCopies >= sw[4].avgLiveCopies);
});

check('deterministic repeatability across identical seeds', function () {
  const a = M.runAll(M.DEFAULT_CONFIG, false);
  const b = M.runAll(M.DEFAULT_CONFIG, false);
  assert.deepStrictEqual(a, b);
});

check('berth-off, no-waiver, storage, Walkaway parity, and lapse diagnostics hold', function () {
  const d24 = M.runDiagnostics(M.PRESETS.tight, 24);
  const byId = Object.fromEntries(d24.map(function (r) { return [r.id, r]; }));
  assert.ok(byId.rival_berth_off.avgCareMissed < 5, 'berth-off Rival drops missed care');
  assert.ok(byId.copy_no_waiver.avgCareMissed > 150, 'no-waiver Copyable loses most gain');
  assert.ok(byId.copy_s00100.avgCareMissed > byId.copy_s00050.avgCareMissed);
  assert.ok(byId.copy_s00050.avgCareMissed > byId.copy_s00025.avgCareMissed);
  for (let s = 41; s < 65; s++) {
    const wk = M.runWorld('walkaway', Object.assign({}, M.PRESETS.tight, { seed: s, walkawayReserveBerth: true }));
    const rv = M.runWorld('commons', Object.assign({}, M.PRESETS.tight, { seed: s }));
    assert.strictEqual(wk.careMissed, rv.careMissed);
    assert.ok(Math.abs(wk.minTail - rv.minTail) < 1e-12);
    assert.strictEqual(rv.unaccountedTicks, rv.unownedTicks + rv.commonsTicks);
  }
});

check('page is self-contained, names Z_LAPSE_AS_ABANDONMENT, and uses revised council labels', function () {
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  assert.ok(html.includes('<meta name="viewport" content="width=device-width, initial-scale=1">'));
  assert.ok(html.includes('<script src="model.js"></script>'));
  assert.ok(html.includes('window.DomainModel'));
  assert.ok(html.includes('Z_LAPSE_AS_ABANDONMENT'));
  assert.ok(html.includes('Ideas don'));
  assert.ok(html.includes('Commons-funded care'));
  assert.ok(html.includes('No-custodian ticks'));
  assert.ok(!html.includes('unbiased'));
  assert.ok(!html.includes('<script src="http'));
});

if (ROBUST) {
  check('default 1,000 fields (seeds 41..1040) match published headline figures', function () {
    const b = M.runBatch(M.DEFAULT_CONFIG, 1000);
    near(b.modes.walkaway.avgMinTail, 0.2909, 0.0002, 'walkaway tail');
    assert.strictEqual(b.modes.walkaway.drained50, 1000);
    near(b.modes.walkaway.avgCareMissed, 117.47, 0.05, 'walkaway careMissed');

    near(b.modes.reclaim.avgMinTail, 0.3404, 0.0002, 'reclaim tail');
    assert.strictEqual(b.modes.reclaim.drained50, 570);
    near(b.modes.reclaim.avgCareMissed, 171.67, 0.05, 'reclaim careMissed');

    near(b.modes.commons.avgMinTail, 0.4274, 0.0002, 'commons tail');
    assert.strictEqual(b.modes.commons.allReady50, 1000);
    assert.strictEqual(b.modes.commons.drained50, 0);
    near(b.modes.commons.avgCareMissed, 219.29, 0.05, 'commons careMissed');
    near(b.modes.commons.avgCareFree, 316.3, 0.2, 'commons careFree');

    near(b.modes.copyable.avgMinTail, 0.4552, 0.0002, 'copyable tail');
    assert.strictEqual(b.modes.copyable.allReady50, 1000);
    assert.strictEqual(b.modes.copyable.drained50, 0);
    near(b.modes.copyable.avgCareMissed, 1.91, 0.05, 'copyable careMissed');
    near(b.modes.copyable.avgLiveCopies, 4.00, 0.01, 'copyable copies');
  });

  check('below ceiling 1,000 fields: zero care missed in all four worlds', function () {
    const b = M.runBatch(M.PRESETS.sustainable, 1000);
    M.MODES.forEach(function (m) {
      assert.strictEqual(b.modes[m].avgCareMissed, 0, m + ' zero missed');
    });
    assert.strictEqual(b.modes.walkaway.drained50, 1000);
    assert.strictEqual(b.modes.reclaim.drained50, 184);
    assert.strictEqual(b.modes.commons.allReady50, 1000);
    assert.strictEqual(b.modes.copyable.allReady50, 1000);
    near(b.modes.copyable.avgMinTail, 0.5169, 0.0002);
  });

  check('thin ring 1,000 fields: commons preserves shores while leaving unmet care visible', function () {
    const b = M.runBatch(M.PRESETS.thin, 1000);
    assert.strictEqual(b.modes.walkaway.drained50, 1000);
    assert.strictEqual(b.modes.reclaim.drained50, 1000);
    assert.strictEqual(b.modes.commons.allReady50, 1000);
    assert.strictEqual(b.modes.copyable.allReady50, 1000);
    assert.ok(b.modes.commons.avgCareMissed > 590);
    assert.ok(b.modes.copyable.avgCareMissed > 590);
  });

  check('copy-cost threshold on 1,000 tight-berth fields crosses Walkaway near c=0.082 and Reclaim near c=0.102', function () {
    const sw = M.sweepCopyCost(M.DEFAULT_CONFIG, [0.008, 0.080, 0.085, 0.100, 0.105, 0.160], 1000);
    assert.ok(sw[1].avgCareMissed < 117.47 && sw[2].avgCareMissed > 117.47, 'crosses Walkaway between 0.080 and 0.085');
    assert.ok(sw[3].avgCareMissed < 171.67 && sw[4].avgCareMissed > 171.67, 'crosses Reclaim between 0.100 and 0.105');
    near(sw[5].avgCareMissed, 219.29, 0.05, 'collapses to Rival commons at 0.160');
    near(sw[5].avgLiveCopies, 1.00, 0.001);
  });

  check('four fresh 1,000-field blocks confirm the qualitative signs', function () {
    [7001, 23001, 51001, 91001].forEach(function (startSeed) {
      const b = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, { seed: startSeed }), 1000);
      assert.strictEqual(b.modes.commons.allReady50, 1000);
      assert.strictEqual(b.modes.copyable.allReady50, 1000);
      assert.ok(b.modes.commons.avgCareMissed > b.modes.reclaim.avgCareMissed);
      assert.ok(b.modes.reclaim.avgCareMissed > b.modes.walkaway.avgCareMissed);
      assert.ok(b.modes.copyable.avgCareMissed < 5);
      assert.ok(b.modes.copyable.avgMinTail > b.modes.commons.avgMinTail);
    });
  });

  check('1,000-field diagnostic controls and lapse counts match council verification', function () {
    const bT = M.runBatch(M.PRESETS.tight, 1000);
    assert.strictEqual(bT.modes.commons.yesSentInLapseTerm, 827);
    assert.strictEqual(bT.modes.commons.exactInFlightAtLapse, 548);
    const bS = M.runBatch(M.PRESETS.sustainable, 1000);
    assert.strictEqual(bS.modes.commons.yesSentInLapseTerm, 1000);
    assert.strictEqual(bS.modes.commons.exactInFlightAtLapse, 831);
    const d = Object.fromEntries(M.runDiagnostics(M.PRESETS.tight, 1000).map(function (r) { return [r.id, r]; }));
    assert.ok(Math.abs(d.rival_berth_off.avgCareMissed - 1.94) < 0.05);
    assert.ok(Math.abs(d.copy_no_waiver.avgCareMissed - 181.03) < 0.1);
    assert.ok(Math.abs(d.copy_s00025.avgCareMissed - 2.74) < 0.05);
    assert.ok(Math.abs(d.copy_s00050.avgCareMissed - 51.24) < 0.1);
    assert.ok(Math.abs(d.copy_s00100.avgCareMissed - 179.71) < 0.1);
    assert.ok(Math.abs(d.walkaway_res.avgCareMissed - 219.29) < 0.05);
  });

  check('100 deterministic fuzz configurations conserve budget with zero debt', function () {
    for (let k = 0; k < 100; k++) {
      const cfg = {
        seed: 500 + k * 13,
        ticks: 120 + (k % 5) * 60,
        shores: 3 + (k % 4),
        cost: 0.002 + (k % 7) * 0.002,
        berthCost: (k % 5) * 0.002,
        remoteCost: (k % 3) * 0.001,
        copyCost: (k % 6) * 0.025,
        willing: k % 5
      };
      M.MODES.forEach(function (mode) {
        const w = M.runWorld(mode, cfg, false);
        assertConservation(w, 'fuzz/' + k + '/' + mode);
      });
    }
  });
}

console.log('bench/domain: ' + passed + ' checks passed' + (ROBUST ? ' (robust)' : '') + '.');
