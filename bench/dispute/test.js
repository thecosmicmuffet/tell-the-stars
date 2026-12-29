'use strict';

var assert = require('assert');
var D = require('./model.js');
var P = require('../portage/model.js');

var passed = 0;
function check(name, fn) {
  fn();
  passed++;
}
function near(a, b, eps, msg) {
  assert(Math.abs(a - b) <= eps, (msg || '') + ' expected ' + b + ', got ' + a);
}

// 1. Exact bit-for-bit parity with bench/portage/model.js on voiced world.
check('voiced reproduces bench/portage voiced bit for bit across 96 runs', function () {
  var presets = ['poorpair', 'honestpair', 'patron', 'goodpair'];
  for (var i = 0; i < presets.length; i++) {
    var pp = P.PRESETS[presets[i]];
    for (var j = 0; j < P.SEEDS.length; j++) {
      var seed = P.SEEDS[j];
      var rp = P.run('voiced', Object.assign({}, pp, { seed: seed }));
      var rd = D.run('voiced', Object.assign({}, pp, { seed: seed }));
      assert.strictEqual(rd.tailA, rp.tailA, presets[i] + ' seed ' + seed + ' tailA');
      assert.strictEqual(rd.tailB, rp.tailB, presets[i] + ' seed ' + seed + ' tailB');
      assert.strictEqual(rd.rooted, rp.rooted, presets[i] + ' seed ' + seed + ' rooted');
      assert.strictEqual(rd.rotted, rp.rotted, presets[i] + ' seed ' + seed + ' rotted');
      assert.strictEqual(rd.noes, rp.noes, presets[i] + ' seed ' + seed + ' noes');
      assert.strictEqual(rd.disputes, 0);
    }
  }
});

// 2. Basic math and invariants.
check('floor at canon masses is loss/(gain+loss) = 0.4231', function () {
  near(D.floorOf(D.DEFAULTS), 0.022 / 0.052, 1e-12);
});

check('deterministic replay and trace logging', function () {
  var a = D.run('petition', Object.assign({}, D.PRESETS.pessimistic, { seed: 27 }), true);
  var b = D.run('petition', Object.assign({}, D.PRESETS.pessimistic, { seed: 27 }), true);
  assert.strictEqual(a.tailA, b.tailA);
  assert.strictEqual(a.tailB, b.tailB);
  assert.strictEqual(a.disputes, b.disputes);
  assert(a.events.length > 0);
});

check('jurisdiction invariant: petition and relentless never record overrides', function () {
  var pnames = Object.keys(D.PRESETS);
  for (var i = 0; i < pnames.length; i++) {
    var r1 = D.run('petition', Object.assign({}, D.PRESETS[pnames[i]], { seed: 27 }));
    var r2 = D.run('relentless', Object.assign({}, D.PRESETS[pnames[i]], { seed: 27 }));
    assert.strictEqual(r1.overrides, 0);
    assert.strictEqual(r2.overrides, 0);
  }
});

// 3. Canonical 24-seed figures quoted on the page.
check('24-seed figures: pessimistic pair', function () {
  var v = D.ensemble('voiced', D.PRESETS.pessimistic, D.SEEDS);
  var o = D.ensemble('override', D.PRESETS.pessimistic, D.SEEDS);
  var p = D.ensemble('petition', D.PRESETS.pessimistic, D.SEEDS);
  var r = D.ensemble('relentless', D.PRESETS.pessimistic, D.SEEDS);

  near(v.tailA, 0.606, 0.001); near(v.tailB, 0.606, 0.001);
  assert.strictEqual(v.rooted, 0); assert.strictEqual(v.noes, 94); assert.strictEqual(v.split, 0);

  near(o.tailA, 0.910, 0.001); near(o.tailB, 0.278, 0.001);
  assert.strictEqual(o.rooted, 91); assert.strictEqual(o.split, 21); assert.strictEqual(o.disputes, 18.5);

  assert.strictEqual(p.tailA, o.tailA); assert.strictEqual(p.tailB, o.tailB);
  assert.strictEqual(p.rooted, o.rooted); assert.strictEqual(p.split, o.split);
  assert.strictEqual(p.disputes, o.disputes);

  assert.strictEqual(r.disputes, 102); near(r.drainMean, 1.11, 0.01);
});

check('24-seed figures: optimistic pair', function () {
  var v = D.ensemble('voiced', D.PRESETS.optimistic, D.SEEDS);
  var o = D.ensemble('override', D.PRESETS.optimistic, D.SEEDS);
  var p = D.ensemble('petition', D.PRESETS.optimistic, D.SEEDS);
  var r = D.ensemble('relentless', D.PRESETS.optimistic, D.SEEDS);

  assert.strictEqual(v.rooted, 91); assert.strictEqual(v.noes, 35); assert.strictEqual(v.split, 21);
  assert.strictEqual(o.noes, 62); assert.strictEqual(o.disputes, 62); assert.strictEqual(o.split, 24);
  assert.strictEqual(p.noes, 8.5); assert.strictEqual(p.disputes, 8.5); assert.strictEqual(p.split, 20);
  assert.strictEqual(r.disputes, 98); near(r.drainMean, 1.12, 0.01);
});

check('24-seed figures: honest pair', function () {
  var v = D.ensemble('voiced', D.PRESETS.honest, D.SEEDS);
  var o = D.ensemble('override', D.PRESETS.honest, D.SEEDS);
  var p = D.ensemble('petition', D.PRESETS.honest, D.SEEDS);
  var r = D.ensemble('relentless', D.PRESETS.honest, D.SEEDS);

  assert.strictEqual(v.split, 22); near(v.gapMed, 0.649, 0.001);
  assert.strictEqual(o.split, 20); near(o.gapMed, 0.656, 0.001);
  assert.strictEqual(p.split, 20); near(p.gapMed, 0.661, 0.001);
  assert.strictEqual(r.split, 21); assert.strictEqual(r.disputes, 122);
});

check('24-seed figures: steadfast will', function () {
  var v = D.ensemble('voiced', D.PRESETS.steadfast, D.SEEDS);
  var o = D.ensemble('override', D.PRESETS.steadfast, D.SEEDS);
  var p = D.ensemble('petition', D.PRESETS.steadfast, D.SEEDS);
  var r = D.ensemble('relentless', D.PRESETS.steadfast, D.SEEDS);

  near(v.tailA, 0.606, 0.001); assert.strictEqual(v.rooted, 0);
  assert.strictEqual(o.rooted, 91); assert.strictEqual(o.split, 21);
  near(p.tailA, 0.572, 0.001); assert.strictEqual(p.rooted, 0); assert.strictEqual(p.disputes, 56);
  near(r.tailA, 0.478, 0.001); assert.strictEqual(r.rooted, 0); assert.strictEqual(r.disputes, 200);
  near(r.drainMean, 2.00, 0.01);
});

// 4. 1,000-seed sweep (seeds 1..1000) quoted on the page, ring, and Gemara.
var SEEDS_1000 = [];
for (var s = 1; s <= 1000; s++) SEEDS_1000.push(s);

check('1,000-seed sweep: pessimistic pair', function () {
  var v = D.ensemble('voiced', D.PRESETS.pessimistic, SEEDS_1000);
  var o = D.ensemble('override', D.PRESETS.pessimistic, SEEDS_1000);
  var p = D.ensemble('petition', D.PRESETS.pessimistic, SEEDS_1000);
  var r = D.ensemble('relentless', D.PRESETS.pessimistic, SEEDS_1000);

  assert.strictEqual(v.split, 0); near(v.rootedMean, 0, 1e-9);
  assert.strictEqual(o.split, 888); near(o.rootedMean, 88.7, 0.1); near(o.gapMean, 0.583, 0.001);
  assert.strictEqual(p.split, 888); near(p.rootedMean, 88.7, 0.1); near(p.disputesMean, 24.0, 0.1);
  assert.strictEqual(r.split, 728); near(r.disputesMean, 123.6, 0.1); near(r.drainMean, 1.24, 0.01);
});

check('1,000-seed sweep: optimistic pair', function () {
  var v = D.ensemble('voiced', D.PRESETS.optimistic, SEEDS_1000);
  var o = D.ensemble('override', D.PRESETS.optimistic, SEEDS_1000);
  var p = D.ensemble('petition', D.PRESETS.optimistic, SEEDS_1000);
  var r = D.ensemble('relentless', D.PRESETS.optimistic, SEEDS_1000);

  assert.strictEqual(v.split, 786); near(v.rootedMean, 87.4, 0.1);
  assert.strictEqual(o.split, 906); near(o.rootedMean, 80.1, 0.1);
  near(o.disputesMean, 52.7, 0.1); near(o.overridesMean, 0, 1e-9); near(o.drainMean, 0.53, 0.01);
  assert.strictEqual(p.split, 763); near(p.rootedMean, 87.4, 0.1);
  near(p.disputesMean, 8.2, 0.1); near(p.longerMean, 8.2, 0.1); near(p.drainMean, 0.08, 0.01);
  assert.strictEqual(r.split, 866); near(r.rootedMean, 71.7, 0.1); near(r.disputesMean, 111.4, 0.1);
});

check('1,000-seed sweep: honest pair (asymmetry persists)', function () {
  var v = D.ensemble('voiced', D.PRESETS.honest, SEEDS_1000);
  var o = D.ensemble('override', D.PRESETS.honest, SEEDS_1000);
  var p = D.ensemble('petition', D.PRESETS.honest, SEEDS_1000);
  var r = D.ensemble('relentless', D.PRESETS.honest, SEEDS_1000);

  assert.strictEqual(v.split, 935); near(v.rootedMean, 76.4, 0.1); near(v.gapMean, 0.606, 0.001);
  assert.strictEqual(o.split, 914); near(o.rootedMean, 72.4, 0.1); near(o.gapMean, 0.601, 0.001);
  assert.strictEqual(p.split, 909); near(p.rootedMean, 74.4, 0.1); near(p.gapMean, 0.596, 0.001);
  assert.strictEqual(r.split, 837); near(r.rootedMean, 57.7, 0.1); near(r.disputesMean, 132.7, 0.1);
});

check('1,000-seed sweep: steadfast will (attrition without override)', function () {
  var v = D.ensemble('voiced', D.PRESETS.steadfast, SEEDS_1000);
  var o = D.ensemble('override', D.PRESETS.steadfast, SEEDS_1000);
  var p = D.ensemble('petition', D.PRESETS.steadfast, SEEDS_1000);
  var r = D.ensemble('relentless', D.PRESETS.steadfast, SEEDS_1000);

  near(v.meanA, 0.606, 0.001); assert.strictEqual(v.split, 0);
  assert.strictEqual(o.split, 888); near(o.rootedMean, 88.7, 0.1);
  near(p.meanA, 0.572, 0.001); near(p.disputesMean, 56.0, 0.1); near(p.drainMean, 0.56, 0.01);
  near(r.meanA, 0.478, 0.001); near(r.disputesMean, 200.0, 0.1); near(r.drainMean, 2.00, 0.01);
  assert.strictEqual(r.deadAny, 0);
});

// 5. Council polish: at most one dispute per giver per offering occasion, and the
//    pessimistic both-shores-at-or-above-0.5 counts quoted on the page.
check('relentless charges at most one dispute per offering occasion (1,000 seeds, all presets)', function () {
  var pnames = Object.keys(D.PRESETS);
  for (var i = 0; i < pnames.length; i++) {
    for (var s = 1; s <= 1000; s++) {
      var r = D.run('relentless', Object.assign({}, D.PRESETS[pnames[i]], { seed: s }), true);
      var seen = {};
      for (var k = 0; k < r.events.length; k++) {
        var e = r.events[k];
        if (['keep', 'amend-shorter', 'amend-longer', 'amend-open'].indexOf(e.kind) === -1) continue;
        var key = e.tick + '|' + e.from;
        assert(!seen[key], pnames[i] + ' seed ' + s + ' double dispute at ' + key);
        seen[key] = true;
      }
    }
  }
});

check('pessimistic pair: both shores at or above 0.5 in 1,000 fields voiced, 40 under petition', function () {
  function both(w) {
    return D.ensemble(w, D.PRESETS.pessimistic, SEEDS_1000).runs.filter(function (r) {
      return r.tailA >= 0.5 && r.tailB >= 0.5;
    }).length;
  }
  assert.strictEqual(both('voiced'), 1000);
  assert.strictEqual(both('petition'), 40);
  assert.strictEqual(both('override'), 40);
});

console.log('dispute bench: ' + passed + ' checks passed');
