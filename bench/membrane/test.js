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
     dinner.maxq < 1e-5, 'worst residual ' + (dinner.maxq * 1e6).toFixed(2) + ' ppm');
  ok('and through three days of fasting',
     M.run(copy(P0), FAST, 72, 2, 40).maxq < 1e-5);
  ok('the projection is doing work, not sitting idle',
     dinner.maxq > 0, 'residual ' + dinner.maxq.toExponential(2));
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
  ok('with every gate shut, intracellular sodium does not move',
     near(last.nai, first.nai, 1e-9),
     first.nai.toFixed(6) + ' -> ' + last.nai.toFixed(6));
  ok('nor intracellular potassium',
     near(last.ki, first.ki, 1e-9), first.ki.toFixed(6) + ' -> ' + last.ki.toFixed(6));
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

(function theATPBillIsSubadditive() {
  /* ATP is extensive: with a baseline that is drinking the same water in every
     run, the five loads can be summed and compared with the combination. This
     is the one summed comparison on this page that is valid. */
  var WET = { k: 0, na: 0, g: 0, a: 0, h: 0, w: 0.60 };
  var wetBase = M.run(copy(P0), WET);
  var LOADS = [{ k: 68 }, { na: 103 }, { g: 360 }, { a: 200 }, { h: 11 }];
  var sumATP = 0;
  LOADS.forEach(function (part) {
    sumATP += M.run(copy(P0), Object.assign({}, WET, part)).atp - wetBase.atp;
  });
  var together = dinner.atp - wetBase.atp;
  ok('the ATP bill is subadditive: the loads cost less together than apart',
     together < sumATP, 'together ' + together.toFixed(1) + ' vs apart ' + sumATP.toFixed(1));
  ok('the ATP discount is about a third',
     rel(1 - together / sumATP, 0.34, 0.15), ((1 - together / sumATP) * 100).toFixed(0) + '%');
  ok('and both figures match the page', near(together, 103.5, 2) && near(sumATP, 156.1, 2),
     together.toFixed(1) + ' / ' + sumATP.toFixed(1));
})();

(function theGreySeriesIsUnsignedAndThisIsWhy() {
  /* The council read model.js and found what three rounds of prose had missed:
     peakPa is built from Math.abs(Jv)/Lp, so a cell losing water fast and one
     gaining water fast report the same number. Two stories were fitted to this
     table on the assumption that a bigger bar meant a bigger strain of the same
     kind. These assertions pin the DIRECTION, so the sign cannot silently flip
     under a future edit and no fourth story can be told without tripping one. */
  var ten = function (r) { return r.peakPa * 25e-6 / 2 * 1e3; };
  var WET = { k: 0, na: 0, g: 0, a: 0, h: 0, w: 0.60 };
  function probe(o, water) {
    var meal = Object.assign({}, WET, o);
    if (water !== undefined) meal.w = water;
    var r = M.run(copy(P0), meal, 5, 1, 300), best = null, lo = 0, hi = 0;
    for (var i = 0; i < r.tr.length; i++) {
      var x = r.tr[i];
      if (!best || x.ten > best.ten) best = x;
      if (x.dV < lo) lo = x.dV;
      if (x.dV > hi) hi = x.dV;
    }
    return { ten: best.ten, t: best.t, dVatPeak: best.dV, lo: lo, hi: hi };
  }

  /* the metric is a magnitude: assert that directly, so the claim is testable */
  var swell = probe({}), shrink = probe({ k: 68, na: 103, g: 360, a: 200, h: 11 });
  ok('the drink alone drives water INTO the cell',
     swell.hi > 2 && swell.dVatPeak > 0, 'dV range [' + swell.lo.toFixed(2) + ', ' + swell.hi.toFixed(2) + ']');
  ok('and swells it to about +2.82%', near(swell.hi, 2.82, 0.1), swell.hi.toFixed(2) + '%');
  ok('the whole meal drives water OUT of it',
     shrink.lo < -3 && shrink.dVatPeak < 0, 'dV range [' + shrink.lo.toFixed(2) + ', ' + shrink.hi.toFixed(2) + ']');
  ok('and shrinks it to about -3.93%', near(shrink.lo, -3.93, 0.1), shrink.lo.toFixed(2) + '%');
  ok('so two opposite directions of flux report as two positive peaks',
     swell.ten > 0 && shrink.ten > 0 && swell.hi > 0 && shrink.lo < 0);

  /* the drink buffers the meal rather than stressing the boundary */
  var dry = probe({ k: 68, na: 103, g: 360, a: 200, h: 11 }, 0);
  ok('without the drink the same meal peaks higher, not lower',
     dry.ten > shrink.ten, dry.ten.toFixed(2) + ' vs ' + shrink.ten.toFixed(2));
  ok('and at 13.57 mN/m with the cell down to -4.77%',
     near(dry.ten, 13.57, 0.1) && near(dry.lo, -4.77, 0.1),
     dry.ten.toFixed(2) + ' / ' + dry.lo.toFixed(2) + '%');

  /* sodium: suppresses swelling in four subsets, deepens shrinkage in twelve */
  var ga = probe({ g: 360, a: 200 }), naga = probe({ na: 103, g: 360, a: 200 });
  ok('adding sodium to glucose and amino acids DEEPENS the peak',
     naga.ten > ga.ten, ga.ten.toFixed(2) + ' -> ' + naga.ten.toFixed(2));
  ok('and deepens the shrinkage with it',
     naga.lo < ga.lo, ga.lo.toFixed(2) + '% -> ' + naga.lo.toFixed(2) + '%');
  ok('by the published amounts', near(ga.ten, 4.68, 0.05) && near(naga.ten, 10.01, 0.05),
     ga.ten.toFixed(2) + ' / ' + naga.ten.toFixed(2));

  /* the 1.605 result, correctly scoped */
  var L = { k: 68, na: 103, g: 360, a: 200, h: 11 }, keys = ['k', 'na', 'g', 'a', 'h'];
  var flat = [], raised = [];
  for (var m = 0; m < 32; m++) {
    if (!(m & 2)) continue;                       /* sodium present */
    var o = {};
    for (var i = 0; i < 5; i++) if (m & (1 << i)) o[keys[i]] = L[keys[i]];
    var p = probe(o);
    (Math.abs(p.ten - 1.605) < 0.01 ? flat : raised).push({ m: m, p: p });
  }
  ok('exactly four sodium subsets sit flat at 1.605', flat.length === 4, flat.length + ' of 16');
  ok('and they are exactly the ones with neither glucose nor amino acids',
     flat.every(function (e) { return !(e.m & 4) && !(e.m & 8); }));
  ok('each of those peaks at t = 0, meaning no excursion from rest at all',
     flat.every(function (e) { return e.p.t < 1e-9; }));
  ok('the other twelve are raised, between 4.0 and 10.1',
     raised.length === 12 &&
     raised.every(function (e) { return e.p.ten > 4.0 && e.p.ten < 10.1; }),
     raised.length + ' raised');
  ok('and every one of the twelve is the cell shrinking',
     raised.every(function (e) { return e.p.lo < -1; }));
  ok('sodium alone shrinks the cell too, to about -1.21%',
     near(probe({ na: 103 }).lo, -1.21, 0.05), probe({ na: 103 }).lo.toFixed(2) + '%');

  /* and the mechanism the third story claimed, asserted false */
  ok('glucose and amino acids together do NOT swell the cell, as was once claimed here',
     ga.lo < 0 && Math.abs(ga.lo) > ga.hi, 'dV range [' + ga.lo.toFixed(2) + ', ' + ga.hi.toFixed(2) + ']');
})();




(function pageDataMatchesTheEngine() {
  /* data.js is precomputed C output that the page draws without recomputing.
     Every row, every column the page uses — not a sample of them: the two
     faults this bench has already published both lived in figures that were
     drawn but never recomputed. */
  var src = require('fs').readFileSync(require('path').join(__dirname, 'data.js'), 'utf8');
  var sandbox = {};
  require('vm').runInNewContext(src + ';this.D=DATA;', sandbox);
  var D = sandbox.D;
  ok('data.js holds all thirty-two combinations', Object.keys(D.combos).length === 32);

  var WET = { k: 0, na: 0, g: 0, a: 0, h: 0, w: 0.60 };
  var wetBase = M.run(copy(P0), WET).atp;
  var BIT = [{ k: 68 }, { na: 103 }, { g: 360 }, { a: 200 }, { h: 11 }];
  var worst = { atp: 0, ten: 0, dv: 0, ke: 0, na: 0, g: 0, at: -1 };
  for (var wl = 0; wl < 32; wl++) {
    var meal = Object.assign({}, WET);
    for (var i = 0; i < 5; i++) if (wl & (1 << i)) Object.assign(meal, BIT[i]);
    var r = M.run(copy(P0), meal), row = D.combos[String(wl)];
    var got = [r.atp - wetBase, r.peakPa * 25e-6 / 2 * 1e3, r.peakdV * 100, r.pkK, r.pkNa, r.pkG];
    var keys = ['atp', 'ten', 'dv', 'ke', 'na', 'g'];
    for (i = 0; i < 6; i++) {
      var d = Math.abs(got[i] - row[i]) / Math.max(1e-6, Math.abs(row[i]));
      if (d > worst[keys[i]]) { worst[keys[i]] = d; if (d > worst.atp) worst.at = wl; }
    }
    ok('combination ' + wl + ': ATP matches data.js',
       Math.abs(got[0] - row[0]) < 1.5, got[0].toFixed(2) + ' vs ' + row[0]);
    ok('combination ' + wl + ': tension matches data.js',
       Math.abs(got[1] - row[1]) < 0.15, got[1].toFixed(2) + ' vs ' + row[1]);
    ok('combination ' + wl + ': volume, plasma K, Na and glucose match data.js',
       Math.abs(got[2] - row[2]) < 0.15 && Math.abs(got[3] - row[3]) < 0.02 &&
       Math.abs(got[4] - row[4]) < 0.2 && Math.abs(got[5] - row[5]) < 0.05,
       'dV ' + got[2].toFixed(2) + '/' + row[2] + '  K ' + got[3].toFixed(3) + '/' + row[3] +
       '  Na ' + got[4].toFixed(1) + '/' + row[4] + '  G ' + got[5].toFixed(2) + '/' + row[5]);
  }

  /* the knockout table, every row of it */
  ok('data.js holds a knockout row for the intact cell and every gate',
     D.ko.length === M.G.length + 1, D.ko.length + ' rows for ' + M.G.length + ' gates');
  ok('the intact knockout row agrees with the dinner run',
     rel(D.ko[0][1], dinner.atp, 0.01), D.ko[0][1] + ' vs ' + dinner.atp.toFixed(1));
  for (i = 1; i < D.ko.length; i++) {
    var q = copy(P0); q.on[M.G[i - 1]] = 0;
    var kr = M.run(q, DINNER);
    ok('knocking out ' + M.GN[i - 1] + ' reproduces its published ATP',
       Math.abs(kr.atp - D.ko[i][1]) < Math.max(1.5, Math.abs(D.ko[i][1]) * 0.02),
       kr.atp.toFixed(1) + ' vs ' + D.ko[i][1]);
    ok('knocking out ' + M.GN[i - 1] + ' reproduces its published tension',
       Math.abs(kr.peakPa * 25e-6 / 2 * 1e3 - D.ko[i][4]) < Math.max(0.2, Math.abs(D.ko[i][4]) * 0.02),
       (kr.peakPa * 25e-6 / 2 * 1e3).toFixed(2) + ' vs ' + D.ko[i][4]);
  }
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
