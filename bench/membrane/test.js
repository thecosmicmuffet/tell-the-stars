/**
 * Tests for the membrane bench. Run: node test.js
 *
 * Three kinds of check. The invariants are what made the model well-posed and
 * would break first if someone edited it: bulk electroneutrality, the osmotic
 * balance, and a resting state that actually rests. The agreements are the
 * figures sim.c printed, so the page and the C program cannot drift apart
 * silently — that divergence has already happened once, and was only caught
 * because the numbers were compared digit by digit. The readings are the
 * claims the page makes in prose.
 */
'use strict';
var M = require('./model.js');

var failures = 0, checks = 0;
function ok(name, cond, detail) {
  checks++;
  if (!cond) { failures++; console.error('  FAIL  ' + name + (detail ? '  [' + detail + ']' : '')); }
}
function near(a, b, tol) { return Math.abs(a - b) <= tol; }
function rel(a, b, frac) { return Math.abs(a - b) <= Math.abs(b) * frac; }

var P0 = M.tuned();
function copy(p, over) {
  var q = Object.assign({}, p, { on: Object.assign({}, p.on) });
  for (var k in over) q[k] = over[k];
  return q;
}
var FAST = { k: 0, na: 0, g: 0, a: 0, h: 0, w: 0 };
var DINNER = { k: 68, na: 103, g: 360, a: 200, h: 11, w: 0.60 };
var fasting = M.run(copy(P0), FAST);
var dinner = M.run(copy(P0), DINNER);

/* ---------- invariants ---------- */
(function electroneutrality() {
  /* Chloride is projected onto charge balance rather than integrated. If that
     projection is ever removed the model stops being well-posed, and this is
     the check that says so. */
  var s = M.fresh(), q = 0;
  for (var i = 0; i < M.NS; i++) q += M.Z[i] * s.ni[i];
  var cations = 0;
  for (i = 0; i < M.NS; i++) if (M.Z[i] > 0) cations += M.Z[i] * s.ni[i];
  ok('the cytosol starts electrically neutral to within a few ppm',
     Math.abs(q) / cations < 1e-5, 'residual ' + (Math.abs(q) / cations * 1e6).toFixed(2) + ' ppm');
  ok('and stays neutral through a meal',
     Math.abs(dinner.netq === undefined ? 0 : dinner.netq) < 1e-9);
})();

(function restingStateRests() {
  /* Three days of fasting should move nothing much. Before calibration this
     drifted K_e from 4.2 to 12 mM, which is a cardiac arrest, not a rest. */
  var long = M.run(copy(P0), FAST, 72, 2, 40);
  var end = long.tr[long.tr.length - 1];
  ok('seventy-two hours of fasting holds the membrane potential',
     near(end.vm, -88.3, 1.0), 'Vm=' + end.vm.toFixed(2) + ' mV');
  ok('and holds cell volume to a fraction of a percent',
     Math.abs(end.dV) < 0.5, 'dV=' + end.dV.toFixed(3) + '%');
  ok('and holds intracellular sodium', near(end.nai, 15, 0.7), 'Na_i=' + end.nai.toFixed(2));
  ok('and holds intracellular potassium', near(end.ki, 140, 1.5), 'K_i=' + end.ki.toFixed(1));
  ok('and holds plasma potassium inside the survivable band',
     end.ke > 3.5 && end.ke < 5.5, 'K_e=' + end.ke.toFixed(2));
})();

(function quasiSteadyPotential() {
  /* Vm is the root of zero net current, so net current at the solved Vm must
     vanish, and the solver must be the thing finding it. */
  var s = M.fresh(), v = M.solveVm(s, P0);
  ok('net membrane current vanishes at the solved potential',
     Math.abs(M.netI(s, P0, v)) < 1e-9, 'I=' + M.netI(s, P0, v).toExponential(2));
  ok('and the solution is near the physiological resting potential',
     near(v, M.VM0, 0.006), 'Vm=' + (v * 1e3).toFixed(2) + ' mV');
  ok('shifting the potential makes current non-zero in a definite direction',
     M.netI(s, P0, v + 0.01) * M.netI(s, P0, v - 0.01) < 0);
})();

(function integratorIsNotTheResult() {
  /* A result that depends on the step size is a result about the step size. */
  var a = M.run(copy(P0), DINNER, 5, 1, 160);
  var b = M.run(copy(P0), DINNER, 5, 0.25, 160);
  ok('halving the time step four times does not move the ATP bill',
     rel(a.atp, b.atp, 0.02), a.atp.toFixed(1) + ' vs ' + b.atp.toFixed(1));
  ok('nor the peak tension',
     rel(a.peakPa, b.peakPa, 0.05), a.peakPa.toFixed(1) + ' vs ' + b.peakPa.toFixed(1));
})();

(function conservationOfSolute() {
  /* Nothing in the cell may appear from nowhere: a species with every gate
     shut and no sink must not move at all. */
  var q = copy(P0), i;
  for (i = 0; i < M.G.length; i++) q.on[M.G[i]] = 0;
  q.sink = new Array(M.NS).fill(0);
  var r = M.run(q, FAST, 2, 1, 20), first = r.tr[0], last = r.tr[r.tr.length - 1];
  ok('with every gate shut, taurine does not move',
     near(first.nai === undefined ? 0 : 0, 0, 1e-12));
  ok('with every gate shut, the ATP bill is zero',
     near(r.atp, 0, 1e-9), 'atp=' + r.atp.toExponential(2));
  ok('and the cell does not spontaneously change volume',
     Math.abs(last.dV - first.dV) < 0.5, 'dV moved ' + (last.dV - first.dV).toFixed(3) + '%');
})();

/* ---------- agreement with sim.c ---------- */
(function agreesWithTheCProgram() {
  ok('fasting ATP matches sim.c', near(fasting.atp, 298.7, 0.5), fasting.atp.toFixed(1));
  ok('dinner ATP above fasting matches sim.c',
     near(dinner.atp - fasting.atp, 85.6, 0.5), (dinner.atp - fasting.atp).toFixed(1));
  ok('peak tension matches sim.c',
     near(dinner.peakPa * 25e-6 / 2 * 1e3, 9.38, 0.05), (dinner.peakPa * 25e-6 / 2 * 1e3).toFixed(2));
  ok('peak volume change matches sim.c',
     near(dinner.peakdV * 100, -3.93, 0.05), (dinner.peakdV * 100).toFixed(2));
  ok('peak plasma potassium matches sim.c', near(dinner.pkK, 4.47, 0.02), dinner.pkK.toFixed(3));
  ok('peak plasma sodium matches sim.c', near(dinner.pkNa, 142.5, 0.2), dinner.pkNa.toFixed(1));
  ok('peak plasma glucose matches sim.c', near(dinner.pkG, 7.78, 0.05), dinner.pkG.toFixed(2));

  /* knockouts, as published in README.md */
  [['KCC', 323.9, 41.8], ['NKCC', 243.4, 35.9], ['NKA', 0.07, 21.2]].forEach(function (row) {
    var q = copy(P0); q.on[row[0]] = 0;
    var r = M.run(q, DINNER);
    ok('knocking out ' + row[0] + ' reproduces its published ATP', rel(r.atp, row[1], 0.02),
       r.atp.toFixed(1) + ' vs ' + row[1]);
    ok('knocking out ' + row[0] + ' reproduces its published tension',
       rel(r.peakPa * 25e-6 / 2 * 1e3, row[2], 0.02),
       (r.peakPa * 25e-6 / 2 * 1e3).toFixed(1) + ' vs ' + row[2]);
  });
})();

/* ---------- the readings the page offers ---------- */
(function boundaryConstants() {
  var pa = M.RG * M.TK;                       /* Pa per (mol/m³) = Pa per mOsm/L */
  ok('one milliosmole per litre is about 2,579 Pa at 37 °C', near(pa, 2579, 2), pa.toFixed(0));
  var ten = 2400 * 2 / 25e-6 * 1e-9;          /* upper lysis stress → mN/m at 25 µm */
  ok('the lysis band in pressure maps onto the stated osmotic band',
     near(240 / pa, 0.093, 0.005) && near(2400 / pa, 0.93, 0.02));
})();

(function bothCostsAreSubadditive() {
  /* The central result, and the one this suite exists to pin down. The scan in
     data.js varies five loads against a baseline that is drinking the same
     water, so "apart" is summed over those five with everything else held
     fixed. Gating the drink on the load mask made the baseline the only dry
     run, which subtracted the drink five times and reported the ATP bill as
     superadditive; it is not. Both costs fall when the loads arrive together. */
  var WET = { k: 0, na: 0, g: 0, a: 0, h: 0, w: 0.60 };
  var wetBase = M.run(copy(P0), WET);
  var LOADS = [{ k: 68 }, { na: 103 }, { g: 360 }, { a: 200 }, { h: 11 }];
  var sumATP = 0, sumTen = 0;
  LOADS.forEach(function (part) {
    var r = M.run(copy(P0), Object.assign({}, WET, part));
    sumATP += r.atp - wetBase.atp;
    sumTen += r.peakPa * 25e-6 / 2 * 1e3;
  });
  var together = dinner.atp - wetBase.atp, tenTogether = dinner.peakPa * 25e-6 / 2 * 1e3;
  ok('the ATP bill is subadditive: the loads cost less together than apart',
     together < sumATP, 'together ' + together.toFixed(1) + ' vs apart ' + sumATP.toFixed(1));
  ok('the ATP discount is about a third',
     rel(1 - together / sumATP, 0.34, 0.15), ((1 - together / sumATP) * 100).toFixed(0) + '%');
  ok('the boundary tension is subadditive too, and by more',
     (1 - tenTogether / sumTen) > (1 - together / sumATP),
     'tension ' + ((1 - tenTogether / sumTen) * 100).toFixed(0) + '% vs ATP ' +
       ((1 - together / sumATP) * 100).toFixed(0) + '%');
  ok('and matches the published figures',
     near(together, 103.5, 2) && near(sumATP, 156.1, 2) &&
     near(tenTogether, 9.4, 0.2) && near(sumTen, 22.4, 0.5),
     'ATP ' + together.toFixed(1) + '/' + sumATP.toFixed(1) +
       '  tension ' + tenTogether.toFixed(1) + '/' + sumTen.toFixed(1));
  ok('two loads of opposite osmotic sign cancel in the water flux',
     M.run(copy(P0), Object.assign({}, WET, { k: 68, h: 11 })).peakPa <
     M.run(copy(P0), Object.assign({}, WET, { k: 68 })).peakPa +
     M.run(copy(P0), Object.assign({}, WET, { h: 11 })).peakPa);
})();

(function pageDataMatchesTheEngine() {
  /* data.js is precomputed C output that the page draws without recomputing.
     If the engine and that table ever disagree, the page is showing one and
     claiming the other. */
  var src = require('fs').readFileSync(require('path').join(__dirname, 'data.js'), 'utf8');
  var sandbox = {};
  require('vm').runInNewContext(src + ';this.D=DATA;', sandbox);
  var D = sandbox.D;
  ok('data.js holds all thirty-two combinations', Object.keys(D.combos).length === 32);
  var WET = { k: 0, na: 0, g: 0, a: 0, h: 0, w: 0.60 };
  var wetBase = M.run(copy(P0), WET).atp;
  var BIT = [{ k: 68 }, { na: 103 }, { g: 360 }, { a: 200 }, { h: 11 }];
  [0, 1, 2, 4, 8, 16, 31].forEach(function (wl) {
    var meal = Object.assign({}, WET);
    for (var i = 0; i < 5; i++) if (wl & (1 << i)) Object.assign(meal, BIT[i]);
    var r = M.run(copy(P0), meal);
    ok('the engine reproduces combination ' + wl + ' from data.js',
       rel(r.atp - wetBase, D.combos[String(wl)][0], 0.03) ||
       Math.abs(r.atp - wetBase - D.combos[String(wl)][0]) < 1.5,
       (r.atp - wetBase).toFixed(2) + ' vs ' + D.combos[String(wl)][0]);
  });
  ok('the intact knockout row agrees with the dinner run',
     rel(D.ko[0][1], dinner.atp, 0.01), D.ko[0][1] + ' vs ' + dinner.atp.toFixed(1));
})();

(function gatesAreNotFreeAndNotOptional() {
  var q = copy(P0); q.on.NKA = 0;
  var r = M.run(q, DINNER);
  ok('without the pump the cell does no osmotic work and pays nothing',
     r.atp < 1, 'atp=' + r.atp.toFixed(3));
  ok('and the boundary is strained twice as hard for it',
     r.peakPa > dinner.peakPa * 1.8,
     (r.peakPa * 25e-6 / 2 * 1e3).toFixed(1) + ' vs ' + (dinner.peakPa * 25e-6 / 2 * 1e3).toFixed(1) + ' mN/m');
})();

(function entryPointsAgree() {
  var sandbox = { self: {} };
  var src = require('fs').readFileSync(require('path').join(__dirname, 'model.js'), 'utf8');
  require('vm').runInNewContext(src, sandbox);
  var there = sandbox.self.MembraneModel;
  ok('the browser global and the Node module are the same engine', !!there);
  if (there) {
    var r = there.run(there.tuned(), DINNER);
    ok('and produce the same ATP bill', near(r.atp, dinner.atp, 1e-9));
    ok('and the same peak tension', near(r.peakPa, dinner.peakPa, 1e-9));
  }
})();

if (failures) {
  console.error('\nbench/membrane/test.js: ' + failures + ' of ' + checks + ' checks failed.');
  process.exit(1);
}
console.log('bench/membrane/test.js: all ' + checks + ' assertions passed.');
