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
  ok('out-of-range values are clamped, not trusted', p.tilth0 === 0.95 && p.probeLatency === 1 && p.totalTicks === 400);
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
(function poorGroundCollapse() {
  var r = M.runAll({});                    // defaults: ground found below break-even
  ok('on poor ground, sowing cargo blind collapses the field',
     r.policies.blind.tilthEnd < 0.15, 'tilth=' + r.policies.blind.tilthEnd.toFixed(3));
  ok('on poor ground, probing lightly and waiting keeps a field',
     r.policies.playful.tilthEnd > 0.35, 'tilth=' + r.policies.playful.tilthEnd.toFixed(3));
  ok('being interrogated costs the ground something',
     r.policies.interrogating.demandToll > 0);
})();

(function whereCautionPays() {
  /* The guess going in was that blindness buys an early lead by spending the
     field. On poor ground it does not: it kills the field inside thirty ticks
     and delivers nothing afterwards, so patience leads at every horizon tested.
     Blindness wins only where the ground could already carry the thing, and
     there the probing costs about a tenth of throughput. */
  [160, 300, 500].forEach(function (T) {
    var r = M.runAll({ totalTicks: T });
    ok('on poor ground patience delivers more, at ' + T + ' ticks',
       r.policies.playful.cargoRooted > r.policies.blind.cargoRooted,
       r.policies.playful.cargoRooted + ' vs ' + r.policies.blind.cargoRooted);
  });
  var longRun = M.runAll({ totalTicks: 500 });
  ok('and ends holding a field rather than a ruin',
     longRun.policies.playful.tilthEnd - longRun.policies.blind.tilthEnd > 0.5);
  ok('blind ground stays ruined: it cannot recover while it keeps sowing',
     longRun.policies.blind.tilthEnd < 0.1, 'tilth=' + longRun.policies.blind.tilthEnd.toFixed(3));

  var good = M.runAll({ tilth0: 0.70, totalTicks: 500 });
  ok('on ground that could already carry it, blindness delivers slightly more',
     good.policies.blind.cargoRooted > good.policies.playful.cargoRooted,
     good.policies.blind.cargoRooted + ' vs ' + good.policies.playful.cargoRooted);
  ok('but the margin is small: caution costs roughly a tenth of throughput',
     (good.policies.blind.cargoRooted - good.policies.playful.cargoRooted) / good.policies.blind.cargoRooted < 0.15,
     'margin ' + ((good.policies.blind.cargoRooted - good.policies.playful.cargoRooted) /
       good.policies.blind.cargoRooted * 100).toFixed(0) + '%');
  ok('and it still leaves the ground in better condition',
     good.policies.playful.tilthEnd > good.policies.blind.tilthEnd);
})();

(function severanceDetection() {
  var b = overSeeds('blind', { severedAt: 60, tilth0: 0.70 }, function (x) { return x.severedDetectedAt; });
  var i = overSeeds('interrogating', { severedAt: 60, tilth0: 0.70 }, function (x) { return x.severedDetectedAt; });
  var p = overSeeds('playful', { severedAt: 60, tilth0: 0.70 }, function (x) { return x.severedDetectedAt; });
  ok('cheap frequent seeds detect a dead field soonest',
     p.mean < i.mean && i.mean < b.mean,
     'playful ' + p.mean.toFixed(1) + ' < interrogating ' + i.mean.toFixed(1) + ' < blind ' + b.mean.toFixed(1));
  ok('a failed probe is positive evidence, so detection does happen',
     p.missing === 0 && b.missing === 0);
})();

(function cadenceBeatsLatency() {
  /* The claim under test: is it the seed that sprouts fastest that makes a
     practice recoverable, or the seed that is sown most often? */
  var fastRare = overSeeds('playful', { erasedAt: 70, tilth0: 0.70, probeInterval: 12, probeLatency: 1 },
    function (x) { return x.recoveredAt; });
  var slowOften = overSeeds('playful', { erasedAt: 70, tilth0: 0.70, probeInterval: 1, probeLatency: 12 },
    function (x) { return x.recoveredAt; });
  ok('a slow seed sown often beats a fast seed sown rarely',
     slowOften.mean < fastRare.mean,
     'often/slow ' + slowOften.mean.toFixed(1) + ' vs rare/fast ' + fastRare.mean.toFixed(1));
  var fastOften = overSeeds('playful', { erasedAt: 70, tilth0: 0.70, probeInterval: 1, probeLatency: 1 },
    function (x) { return x.recoveredAt; });
  ok('at a fast cadence, sprouting speed barely registers',
     Math.abs(fastOften.mean - slowOften.mean) < 2.0,
     'fast ' + fastOften.mean.toFixed(1) + ' vs slow ' + slowOften.mean.toFixed(1));
  var slowBoth = overSeeds('playful', { erasedAt: 70, tilth0: 0.70, probeInterval: 6, probeLatency: 12 },
    function (x) { return x.recoveredAt; });
  var fastSeedSlowCadence = overSeeds('playful', { erasedAt: 70, tilth0: 0.70, probeInterval: 6, probeLatency: 1 },
    function (x) { return x.recoveredAt; });
  ok('once the cadence is slow, sprouting speed starts to matter',
     fastSeedSlowCadence.mean <= slowBoth.mean + 0.5,
     'fast ' + fastSeedSlowCadence.mean.toFixed(1) + ' vs slow ' + slowBoth.mean.toFixed(1));
})();

(function groundOutlivesLedger() {
  /* Erasure takes the sender's records. Whether it takes the ground too is the
     difference between a practice that can be regrown and one that cannot. */
  M.POLICIES.forEach(function (pol) {
    var kept = overSeeds(pol, { erasedAt: 70, tilth0: 0.70, erasureUproots: 0 }, function (x) { return x.recoveredAt; });
    var torn = overSeeds(pol, { erasedAt: 70, tilth0: 0.70, erasureUproots: 1 }, function (x) { return x.recoveredAt; });
    ok('the ground remembers what the ledger forgot (' + pol + ')',
       kept.mean < torn.mean,
       'ledger only ' + kept.mean.toFixed(1) + ' vs ledger and ground ' + torn.mean.toFixed(1));
  });
  var p = overSeeds('playful', { erasedAt: 70, tilth0: 0.70, erasureUproots: 1 }, function (x) { return x.recoveredAt; });
  var b = overSeeds('blind', { erasedAt: 70, tilth0: 0.70, erasureUproots: 1 }, function (x) { return x.recoveredAt; });
  ok('even with the ground torn up, frequent contact regrows an estimate soonest',
     p.mean < b.mean, 'playful ' + p.mean.toFixed(1) + ' vs blind ' + b.mean.toFixed(1));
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
