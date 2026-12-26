'use strict';

var assert = require('assert');
var model = require('./model.js');

function preset(name, extra) {
  return Object.assign({}, model.PRESETS[name].params, extra || {});
}

// 1. Every packet is accounted for, on every tick, across presets and edge cases.
var cases = Object.keys(model.PRESETS).map(function (k) { return preset(k); });
cases.push(
  preset('quiet', { acks: true }),
  preset('quiet', { fieldAlive: false }),
  preset('falseStillness', { severance: 'dead' }),
  preset('quiet', { consumption: 0, noise: 0, delay: 0 }),
  preset('quiet', { capacity: 1, broadcastRate: 2, consumption: 2 }),
  preset('noisy', { broadcastRate: 0, seed: 7 })
);
cases.forEach(function (c) {
  var all = model.runAll(c);
  model.POLICIES.forEach(function (p) {
    var r = all[p];
    assert.ok(model.conserved(r), p + ': packet conservation failed');
    assert.strictEqual(r.history.length, r.params.totalTicks);
    r.history.forEach(function (h) {
      assert.ok(h.stock >= 0 && h.stock <= r.params.capacity, p + ': stock out of bounds');
      assert.ok(h.observed >= 0 && h.observed <= 1, p + ': pressure out of bounds');
      assert.strictEqual(h.held + h.inFlight + h.rooted + h.wasted, h.tick * r.params.supply,
        p + ': conservation failed at tick ' + h.tick);
    });
    if (!r.params.acks) assert.strictEqual(r.acksReceived, 0);
  });
});

// 2. Determinism, and noise that actually changes the observed signal.
var quiet = model.runAll(preset('quiet'));
assert.deepStrictEqual(quiet, model.runAll(preset('quiet')));
var noisyA = model.runAll(preset('noisy'));
assert.deepStrictEqual(noisyA, model.runAll(preset('noisy')));
var noisyB = model.runAll(preset('noisy', { seed: 27 }));
assert.notDeepStrictEqual(
  noisyA['horizon-reading'].history.map(function (h) { return h.observed; }),
  noisyB['horizon-reading'].history.map(function (h) { return h.observed; })
);

// 3. Receipt-bound stalls when no acknowledgements return, and resumes if they do.
var receipt = quiet['receipt-bound'];
assert.strictEqual(receipt.released, quiet.params.window);
assert.strictEqual(receipt.acksReceived, 0);
assert.ok(receipt.stalledTicks > quiet.params.totalTicks - quiet.params.window - 1);
assert.ok(receipt.history.slice(quiet.params.window).every(function (h) { return h.sent === 0; }));
var acknowledged = model.runPolicy('receipt-bound', preset('quiet', { acks: true }));
assert.ok(acknowledged.acksReceived > 0);
assert.ok(acknowledged.released > receipt.released);

// 4. Quiet harvest: reading the horizon roots more packets and wastes less.
var blind = quiet['blind-broadcast'];
var horizon = quiet['horizon-reading'];
assert.ok(horizon.rooted > receipt.rooted);
assert.ok(horizon.rooted > blind.rooted);
assert.ok(horizon.wasted < blind.wasted);
assert.ok(horizon.efficiency > 0.9);
assert.ok(blind.wasted > blind.released / 3);
assert.ok(horizon.hungryTicks < receipt.hungryTicks);

// 5. False stillness: low pressure no longer means a fed field.
var cut = model.runAll(preset('falseStillness'));
var deceived = cut['horizon-reading'];
var after = deceived.history.filter(function (h) { return h.tick >= cut.params.severedAt; });
assert.ok(deceived.rooted < horizon.rooted);
assert.strictEqual(deceived.stock, 0);
assert.ok(deceived.hungryTicks > horizon.hungryTicks + 20);
assert.ok(deceived.falseSatisfactionTicks > 20);
assert.ok(after.slice(cut.params.delay).every(function (h) { return h.pressure === 0; }));
assert.strictEqual(horizon.falseSatisfactionTicks, 0);

// A full living field and a dead field emit exactly the same ambient pressure.
assert.strictEqual(
  model.ambientPressure(quiet.params.capacity, quiet.params.capacity, true),
  model.ambientPressure(0, quiet.params.capacity, false)
);
var dead = model.runPolicy('horizon-reading', preset('quiet', { fieldAlive: false, noise: 0 }));
assert.strictEqual(dead.rooted, 0);
assert.ok(dead.falseSatisfactionTicks > 0);
var diedLater = model.runPolicy('horizon-reading', preset('falseStillness', { severance: 'dead' }));
assert.ok(diedLater.falseSatisfactionTicks > 0);

// The sender cannot see the difference: identical ambient histories give identical decisions.
var deadA = model.runPolicy('horizon-reading', preset('quiet', { fieldAlive: false }));
var severedA = model.runPolicy('horizon-reading', preset('quiet', { severedAt: 1 }));
assert.deepStrictEqual(
  deadA.history.map(function (h) { return [h.observed, h.sent, h.inferred]; }),
  severedA.history.map(function (h) { return [h.observed, h.sent, h.inferred]; })
);

assert.throws(function () { model.runPolicy('unknown'); }, /Unknown policy/);

Object.keys(model.PRESETS).forEach(function (k) {
  var all = model.runAll(model.PRESETS[k].params);
  console.log(model.PRESETS[k].label + ': ' + model.POLICIES.map(function (p) {
    var r = all[p];
    return p + ' released ' + r.released + ', rooted ' + r.rooted + ', wasted ' + r.wasted;
  }).join(' | '));
});
console.log('bench/horizon/test.js: all assertions passed.');
