'use strict';

var assert = require('assert');
var model = require('./model.js');

function checkConservation(result, label) {
  var sum = result.delivered + result.released + result.spoiled +
            result.refused + result.remaining;
  assert.strictEqual(
    sum,
    result.generated,
    label + ': conservation failed (' + sum + ' !== ' + result.generated + ')'
  );
  assert.strictEqual(
    result.heatSeries.length,
    result.params.totalTicks,
    label + ': heatSeries length mismatch'
  );
}

// 1. Conservation across all presets
Object.keys(model.PRESETS).forEach(function (name) {
  var out = model.runAll(model.PRESETS[name].params);
  model.POLICIES.forEach(function (policy) {
    checkConservation(out[policy], name + '/' + policy);
  });
});

// 2. Determinism
var runA = model.runAll(model.DEFAULTS);
var runB = model.runAll(model.DEFAULTS);
assert.deepStrictEqual(runA, runB, 'model must be deterministic');

// 3. Sealed policy never voluntarily releases
assert.strictEqual(runA.sealed.released, 0, 'sealed must never release');

// 4. Vented policy avoids choking under default overload (ventThreshold < chokeTemp)
assert.strictEqual(runA.vented.chokedTicks, 0, 'vented should stay below chokeTemp');
assert.ok(
  runA.sealed.chokedTicks >= runA.vented.chokedTicks,
  'sealed should have at least as many choked ticks as vented'
);

// 5. Tight choke: sealed chokes and spoils; vented stays unchoked
var tight = model.runAll(model.PRESETS.tight.params);
assert.ok(tight.sealed.chokedTicks > 0, 'sealed should choke under tight preset');
assert.ok(tight.sealed.spoiled > 0, 'sealed should spoil packets under tight preset');
assert.strictEqual(tight.vented.chokedTicks, 0, 'vented should avoid choking under tight preset');

// 6. Edge case: unknown policy throws
assert.throws(function () {
  model.runPolicy('unknown', model.DEFAULTS);
}, /Unknown policy/);

console.log('bench/flue/test.js: all assertions passed.');