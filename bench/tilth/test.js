/**
 * Tests for the tilth bench. Run: node test.js
 *
 * These check the engine's arithmetic and the claims the page makes. A claim
 * quoted on the page that is not asserted here is a claim nobody is guarding.
 */
'use strict';
var M = require('./model.js');

var failures = 0, checks = 0;
function ok(name, cond, detail) {
  checks++;
  if (!cond) { failures++; console.error('  FAIL  ' + name + (detail ? '  [' + detail + ']' : '')); }
}
function near(a, b, tol) { return Math.abs(a - b) <= tol; }
function mean(list) { var s = 0; for (var i = 0; i < list.length; i++) s += list[i]; return s / list.length; }

/* average a metric over seeds, so no assertion rests on one lucky field */
function overSeeds(policy, over, pick, n) {
  n = n || 24;
  var got = [], missing = 0;
  for (var k = 0; k < n; k++) {
    var o = {}; for (var key in over) o[key] = over[key];
    o.seed = 27 + k * 7;
    var v = pick(M.runPolicy(policy, o));
    if (v === null || v === undefined) missing++; else got.push(v);
  }
  return { mean: got.length ? mean(got) : null, missing: missing, n: n };
}

/* --- the engine --- */
(function determinism() {
  var a = M.runPolicy('playful', {}), b = M.runPolicy('playful', {});
  ok('same parameters give the same run', JSON.stringify(a.trace) === JSON.stringify(b.trace));
  var c = M.runPolicy('playful', { seed: 99 });
  ok('a different seed gives a different run', JSON.stringify(a.trace) !== JSON.stringify(c.trace));
})();

(function normalization() {
  var p = M.normalize({ tilth0: 99, probeLatency: -4, totalTicks: 1e9, cargoMass: 'x' });
  ok('out-of-range values are clamped, not trusted',
     p.tilth0 === 0.95 && p.probeLatency === 1 && p.totalTicks === 2000,
     'tilth0=' + p.tilth0 + ' latency=' + p.probeLatency + ' ticks=' + p.totalTicks);
  ok('an unparseable value falls back to its default', p.cargoMass === M.DEFAULTS.cargoMass);
  var q = M.normalize({});
  for (var k in M.DEFAULTS) ok('default survives normalization: ' + k, q[k] === M.DEFAULTS[k], k + '=' + q[k]);
  ok('tick counts are whole numbers', Number.isInteger(M.normalize({ probeInterval: 3.7 }).probeInterval));
})();

(function breakEvenArithmetic() {
  /* Below the break-even readiness, the expected change from sowing is
     negative; above it, positive. Mass cancels, so it cannot move the line. */
  var p = M.normalize({});
  var be = M.breakEven(p);
  ok('break-even is (loss + draw) / (gain + loss)',
     near(be, (p.lossPerRot + p.drawPerMass) / (p.gainPerRoot + p.lossPerRot), 1e-12), 'be=' + be);
  function expected(t, mass) {
    return t * p.gainPerRoot * mass - (1 - t) * p.lossPerRot * mass - p.drawPerMass * mass;
  }
  ok('sowing below break-even is expected to degrade the ground', expected(be - 0.1, 6) < 0);
  ok('sowing above break-even is expected to improve it', expected(be + 0.1, 6) > 0);
  ok('mass does not move the break-even point',
     near(expected(be, 1), 0, 1e-12) && near(expected(be, 20), 0, 1e-12));
  ok('mass is leverage: it scales the same sign',
     expected(be + 0.2, 20) > expected(be + 0.2, 1) && expected(be - 0.2, 20) < expected(be - 0.2, 1));
})();

/* --- the claims the page makes --- */
/* Every figure quoted in the page's prose is asserted here, over the same
   number of fields the prose names. The bench published a yield claim from one
   seed and had it withdrawn in review; nothing single-seeded is asserted below
   except where the prose says it is one field. */

(function theHorizonIsNotCapped() {
  /* model.js clamped totalTicks to 400, so every figure the prose quoted "by
     tick 500" was a tick-400 figure. The cap is the first thing to guard. */
  ok('a 500-tick run runs 500 ticks', M.normalize({ totalTicks: 500 }).totalTicks === 500);
  ok('and a 1000-tick run runs 1000', M.normalize({ totalTicks: 1000 }).totalTicks === 1000);
  ok('the trace is as long as the run', M.runPolicy('playful', { totalTicks: 500 }).trace.length === 500);
  ok('the horizon is still bounded', M.normalize({ totalTicks: 1e9 }).totalTicks === 2000);
})();

(function sightIsWhatTheProbeBuys() {
  /* The strongest claims on the page: medians over 24 fields, no exclusions. */
  var want = { blind: 42, interrogating: 30, playful: 18 };
  M.POLICIES.forEach(function (pol) {
    var r = M.sweep(pol, { tilth0: 0.70, severedAt: 60, totalTicks: 400 }, 24);
    ok('median ticks to call a severed field dead, ' + pol + ': ' + want[pol],
       Math.abs(r.severed.median - want[pol]) <= 2, 'median ' + r.severed.median);
    ok('and every field gets there, ' + pol, r.severedNever === 0, r.severedNever + ' never');
  });
  var order = M.POLICIES.map(function (p) {
    return M.sweep(p, { tilth0: 0.70, severedAt: 60, totalTicks: 400 }, 24).severed.median;
  });
  ok('the light prober sees it first and blind sending last',
     order[2] < order[1] && order[1] < order[0], order.join(' / '));

  var wantRec = { blind: 14, interrogating: 8, playful: 4 };
  M.POLICIES.forEach(function (pol) {
    var r = M.sweep(pol, { tilth0: 0.70, erasedAt: 70, totalTicks: 400 }, 24);
    ok('median ticks to recover an erased estimate, ' + pol + ': ' + wantRec[pol],
       Math.abs(r.recovered.median - wantRec[pol]) <= 2, 'median ' + r.recovered.median);
    ok('and every field recovers, ' + pol, r.recoveredNever === 0, r.recoveredNever + ' never');
  });
})();

(function theYieldClaimIsWithdrawn() {
  /* What the page now says about poor ground, and what it no longer says. */
  var d = M.duel('blind', 'playful', { totalTicks: 500 }, 24);
  ok('across 24 fields at 500 ticks, blind sending delivers more in 17',
     Math.abs(d.aWins - 17) <= 2, d.aWins + '/24');
  ok('so the withdrawn claim does not hold across fields', d.aWins > d.bWins);
  var b = M.sweep('blind', { totalTicks: 500 }, 24), p = M.sweep('playful', { totalTicks: 500 }, 24);
  ok('with medians of 17 cargo against 2',
     Math.abs(b.cargo.median - 17) <= 3 && p.cargo.median <= 4,
     b.cargo.median + ' vs ' + p.cargo.median);
  ok('but seed 27 alone really does read 70 against 9, which is why it was quoted',
     M.runPolicy('playful', { totalTicks: 500 }).cargoRooted > 60 &&
     M.runPolicy('blind', { totalTicks: 500 }).cargoRooted < 15,
     M.runPolicy('playful', { totalTicks: 500 }).cargoRooted + ' vs ' +
     M.runPolicy('blind', { totalTicks: 500 }).cargoRooted);
})();

(function theOutcomeIsBimodal() {
  /* The claim that replaced it: policy is a weak lever on which side of the
     threshold a field lands, and a strong lever on what happens on each side. */
  function split(pol) {
    var hi = [], lo = [];
    for (var k = 0; k < 24; k++) {
      var x = M.runPolicy(pol, { seed: 27 + k * 7, totalTicks: 500 });
      (x.tilthEnd > 0.50 ? hi : lo).push(x.cargoRooted);
    }
    return { hi: hi, lo: lo, hiMean: mean(hi.length ? hi : [0]), loMean: mean(lo.length ? lo : [0]) };
  }
  var b = split('blind'), p = split('playful');
  ok('blind crosses the threshold in about 11 fields of 24', Math.abs(b.hi.length - 11) <= 2, b.hi.length);
  ok('the light prober in about 12', Math.abs(p.hi.length - 12) <= 2, p.hi.length);
  ok('so policy barely moves the odds of crossing', Math.abs(b.hi.length - p.hi.length) <= 3);
  ok('in the fields that cross, blind delivers more',
     b.hiMean > p.hiMean, b.hiMean.toFixed(0) + ' vs ' + p.hiMean.toFixed(0));
  ok('and by about 66 against 51',
     Math.abs(b.hiMean - 66) <= 8 && Math.abs(p.hiMean - 51) <= 8,
     b.hiMean.toFixed(1) + ' / ' + p.hiMean.toFixed(1));
  ok('in the fields that do not, blind still delivers about 11 into dying ground',
     Math.abs(b.loMean - 11) <= 4, b.loMean.toFixed(1));
  ok('and the light prober declines to send, delivering under one',
     p.loMean < 1, p.loMean.toFixed(2));
})();

(function cadenceNotGerminationSpeed() {
  function rec(interval, latency) {
    return M.sweep('playful', {
      tilth0: 0.70, erasedAt: 70, totalTicks: 400,
      probeInterval: interval, probeLatency: latency
    }, 24).recovered.mean;
  }
  var fastOften = rec(1, 1), slowOften = rec(1, 12);
  var fastRare = rec(12, 1), slowRare = rec(12, 12);
  ok('sown every tick, recovery is about 2.5 ticks however slowly it germinates',
     Math.abs(fastOften - 2.5) < 1 && Math.abs(slowOften - 2.5) < 1.5,
     fastOften.toFixed(1) + ' and ' + slowOften.toFixed(1));
  ok('sown every twelfth tick it takes about 40 even when it germinates at once',
     Math.abs(fastRare - 40) < 6, fastRare.toFixed(1));
  ok('and about 51 when it does not', Math.abs(slowRare - 51) < 8, slowRare.toFixed(1));
  ok('so cadence dominates germination speed by an order of magnitude',
     fastRare / fastOften > 8, (fastRare / fastOften).toFixed(1) + 'x');
  ok('and speed only registers once the cadence is slow',
     (slowRare - fastRare) > (slowOften - fastOften),
     'rare ' + (slowRare - fastRare).toFixed(1) + ' vs often ' + (slowOften - fastOften).toFixed(1));
})();

(function groundOutlivesLedger() {
  var want = { blind: 1.76, interrogating: 1.47, playful: 2.38 };
  M.POLICIES.forEach(function (pol) {
    var kept = M.sweep(pol, { tilth0: 0.70, erasedAt: 70, erasureUproots: 0, totalTicks: 400 }, 24);
    var torn = M.sweep(pol, { tilth0: 0.70, erasedAt: 70, erasureUproots: 1, totalTicks: 400 }, 24);
    var ratio = torn.recovered.mean / kept.recovered.mean;
    ok('the ground remembers what the ledger forgot (' + pol + ')', ratio > 1,
       kept.recovered.mean.toFixed(1) + ' -> ' + torn.recovered.mean.toFixed(1));
    ok('and uprooting costs ' + pol + ' a factor of ' + want[pol],
       Math.abs(ratio - want[pol]) < 0.25, ratio.toFixed(2) + 'x');
  });
  var r = M.POLICIES.map(function (pol) {
    var a = M.sweep(pol, { tilth0: 0.70, erasedAt: 70, totalTicks: 400 }, 24).recovered.mean;
    var c = M.sweep(pol, { tilth0: 0.70, erasedAt: 70, erasureUproots: 1, totalTicks: 400 }, 24).recovered.mean;
    return c / a;
  });
  ok('the light prober suffers most, having depended most on the ground',
     r[2] > r[0] && r[2] > r[1], r.map(function (x) { return x.toFixed(2); }).join(' / '));
  ok('and is still the fastest to recover even with the ground torn up',
     M.sweep('playful', { tilth0: 0.70, erasedAt: 70, erasureUproots: 1, totalTicks: 400 }, 24).recovered.mean <
     M.sweep('blind', { tilth0: 0.70, erasedAt: 70, erasureUproots: 1, totalTicks: 400 }, 24).recovered.mean);
})();

(function sweepReportsHonestly() {
  /* The machinery the claims above rest on. A mean that silently drops its
     non-finishers is how an earlier recovery figure read twice as good as it was. */
  var r = M.sweep('playful', { tilth0: 0.70, severedAt: 0, erasedAt: 0, totalTicks: 100 }, 12);
  ok('a sweep reports how many fields never reached a milestone',
     r.severedNever === 12 && r.severed.n === 0, r.severedNever + ' never, ' + r.severed.n + ' sampled');
  ok('and does not invent a mean for them', r.severed.mean === null);
  ok('a sweep runs the number of fields it says it ran', r.seeds === 12);
  var s1 = M.sweep('blind', { totalTicks: 200 }, 8), s2 = M.sweep('blind', { totalTicks: 200 }, 8);
  ok('and is deterministic', JSON.stringify(s1) === JSON.stringify(s2));
  var d = M.duel('blind', 'playful', { totalTicks: 200 }, 10);
  ok('a duel pairs the policies on the same fields',
     d.aWins + d.bWins + d.ties === 10, d.aWins + '+' + d.bWins + '+' + d.ties);
  ok('the median of an even sample is the midpoint of the middle two',
     M.stat([1, 2, 3, 4]).median === 2.5);
  ok('and of an odd sample the middle one', M.stat([1, 2, 3]).median === 2);
})();

(function estimateIsHonest() {
  /* The sender must not be able to see the ground directly, and must not claim
     an estimate it has not earned. */
  var x = M.runPolicy('playful', { minSamples: 5, probeInterval: 20, totalTicks: 30 });
  var early = x.trace.filter(function (s) { return s.reports < 5; });
  ok('with too few reports the sender holds no estimate',
     early.every(function (s) { return s.est === null; }), early.length + ' early ticks');
  var y = M.runPolicy('playful', { window: 4, totalTicks: 200 });
  ok('the window never grows past its bound',
     y.trace.every(function (s) { return s.reports <= 4; }));
  var z = M.runPolicy('blind', { severedAt: 10, totalTicks: 200, tilth0: 0.9 });
  ok('a cumulative average is not used: a dead field eventually reads dead',
     z.trace[z.trace.length - 1].est === 0 || z.severedDetectedAt !== null);
})();

(function entryPointsAgree() {
  var direct = M.runAll({ seed: 5 });
  var sandbox = { self: {} };
  var src = require('fs').readFileSync(require('path').join(__dirname, 'model.js'), 'utf8');
  require('vm').runInNewContext(src, sandbox);
  ok('the browser global and the Node module are the same engine',
     !!sandbox.self.TilthModel &&
     JSON.stringify(sandbox.self.TilthModel.runAll({ seed: 5 })) === JSON.stringify(direct));
})();

if (failures) {
  console.error('\nbench/tilth/test.js: ' + failures + ' of ' + checks + ' checks failed.');
  process.exit(1);
}
console.log('bench/tilth/test.js: all ' + checks + ' assertions passed.');
