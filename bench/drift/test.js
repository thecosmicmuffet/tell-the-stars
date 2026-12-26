'use strict';

var assert = require('assert');
var model = require('./model.js');

// 1. Conservation, the landing rule, and series length across all presets
Object.keys(model.PRESETS).forEach(function (name) {
  var run = model.runAll(model.PRESETS[name].params);
  model.POLICIES.forEach(function (policy) {
    var r = run[policy];
    var sum = r.delivered + r.rooted + r.shaded + r.spoiled +
              r.refused + r.held + r.aloft;
    assert.strictEqual(
      sum,
      r.generated,
      name + '/' + policy + ': conservation failed (' + sum + ' !== ' + r.generated + ')'
    );
    assert.strictEqual(
      r.heatSeries.length,
      r.params.totalTicks,
      name + '/' + policy + ': heatSeries length mismatch'
    );
    r.rootedDists.forEach(function (d) {
      assert.ok(
        d >= r.params.goodGround,
        name + '/' + policy + ': rooted below goodGround at ' + d
      );
    });
    r.shadedDists.forEach(function (d) {
      assert.ok(
        d < r.params.goodGround,
        name + '/' + policy + ': shaded at or beyond goodGround at ' + d
      );
    });
  });
});

// 2. Determinism
var runA = model.runAll(model.DEFAULTS);
var runB = model.runAll(model.DEFAULTS);
assert.deepStrictEqual(runA, runB, 'model must be deterministic');

// 3. Sealed policy never releases
assert.strictEqual(runA.sealed.releases, 0, 'sealed must never release');
assert.strictEqual(runA.sealed.rooted, 0, 'sealed must never root');
assert.strictEqual(runA.sealed.shaded, 0, 'sealed must never shade');

// 4. Overload: sealed chokes and spoils, eager sheds but never delivers,
//    patient delivers and roots
var overload = model.runAll(model.PRESETS.overload.params);
assert.ok(overload.sealed.chokedTicks > 0, 'sealed should choke under overload');
assert.ok(overload.sealed.spoiled > 0, 'sealed should spoil packets under overload');
assert.strictEqual(overload.eager.delivered, 0, 'eager should never deliver');
assert.ok(overload.eager.shaded > 0, 'eager should ground packets in the shade');
assert.ok(overload.patient.delivered > overload.sealed.delivered,
  'patient should deliver more than sealed under overload');
assert.ok(overload.patient.rooted > 0, 'patient should root released packets');
assert.ok(overload.patient.shaded < overload.eager.shaded,
  'patient should shade fewer packets than eager under overload');

// 5. Hot box: patient pays for waiting in shaded vents
var hotbox = model.runAll(model.PRESETS.hotbox.params);
assert.ok(hotbox.patient.shaded > 0, 'patient should vent into still air when hot');

// 6. Gusty wind: frequent strong drafts vindicate the eager sender
var gusty = model.runAll(model.PRESETS.gusty.params);
assert.ok(gusty.eager.rooted > gusty.eager.shaded,
  'eager should root more than it shades when the wind is gusty');

// 7. Edge case: unknown policy throws
assert.throws(function () {
  model.runPolicy('unknown', model.DEFAULTS);
}, /Unknown policy/);

console.log('bench/drift/test.js: all assertions passed.');
