'use strict';

var assert = require('assert');
var model = require('./model.js');

var SEEDS = model.SEEDS;
var WORLDS = model.WORLDS;

function median(a) { return model.median(a); }
function mean(a) { return a.reduce(function (x, y) { return x + y; }, 0) / a.length; }

// 1. Determinism
var runA = model.runWorld({ world: 'refused', policy: 'blind', senders: 2, seed: 41 });
var runB = model.runWorld({ world: 'refused', policy: 'blind', senders: 2, seed: 41 });
assert.deepStrictEqual(runA, runB, 'model must be deterministic');

// 2. Unknown world or policy throws
assert.throws(function () { model.runWorld({ world: 'nope', policy: 'blind' }); }, /Unknown world/);
assert.throws(function () { model.runWorld({ world: 'silent', policy: 'nope' }); }, /Unknown policy/);

// 3. Conservation and the refusal invariant across the full grid
var grid = [];
[model.PRESETS.blindgift, model.PRESETS.blindpair, model.PRESETS.careful, model.PRESETS.goodground]
  .forEach(function (preset) {
    WORLDS.forEach(function (world) {
      SEEDS.forEach(function (seed) {
        grid.push(model.runWorld({
          world: world, policy: preset.policy, senders: preset.senders,
          startTilth: preset.startTilth, seed: seed
        }));
      });
    });
  });
grid.forEach(function (r) {
  var label = r.world + '/' + r.policy + '/s' + r.senders + '/seed' + r.params.seed;
  assert.strictEqual(r.ag.root + r.ag.rot + r.pendingCargo, r.ag.sown,
    label + ': cargo not conserved');
  assert.strictEqual(r.ag.proot + r.ag.prot + r.pendingProbe, r.ag.psown,
    label + ': probes not conserved');
  r.refusalTilths.forEach(function (tv) {
    assert.ok(tv < r.params.breakEven,
      label + ': refusal at or above break-even (' + tv + ')');
  });
});

// 4. The dated no: projection arithmetic
assert.strictEqual(model.dateFromTilth(0.35, model.DEFAULTS), 68, 'date from 0.35');
assert.strictEqual(model.dateFromTilth(0.45, model.DEFAULTS), 29, 'date from 0.45');
assert.strictEqual(model.dateFromTilth(0.49, model.DEFAULTS), 7, 'date from 0.49');

// 5. Good ground, careful sender: the three grounds are the same ground.
SEEDS.forEach(function (seed) {
  var all = model.runAll({ policy: 'playful', senders: 1, startTilth: 0.70, seed: seed });
  assert.deepStrictEqual(all.silent.tilthSeries, all.refused.tilthSeries,
    'good ground must be identical across worlds (seed ' + seed + ')');
  assert.deepStrictEqual(all.refused.tilthSeries, all.wouldfill.tilthSeries,
    'good ground must be identical across worlds (seed ' + seed + ')');
  assert.strictEqual(all.refused.refusals, 0,
    'no refusal should fire on good ground for the careful sender (seed ' + seed + ')');
});

// 6. The headline, over 24 fields, poor ground, the blind sender alone.
var sil = [], ref = [], wld = [];
SEEDS.forEach(function (seed) {
  sil.push(model.runWorld({ world: 'silent', policy: 'blind', senders: 1, startTilth: 0.35, seed: seed }));
  ref.push(model.runWorld({ world: 'refused', policy: 'blind', senders: 1, startTilth: 0.35, seed: seed }));
  wld.push(model.runWorld({ world: 'wouldfill', policy: 'blind', senders: 1, startTilth: 0.35, seed: seed }));
});
var silDead = sil.filter(function (r) { return r.meanTail < 0.05; }).length;
var refDead = ref.filter(function (r) { return r.meanTail < 0.05; }).length;
var refCap = ref.filter(function (r) { return r.reachedCap; }).length;
assert.ok(silDead >= 14, 'silence should kill most blind fields (died ' + silDead + '/24)');
assert.strictEqual(refDead, 0, 'a voice should kill no blind fields (died ' + refDead + '/24)');
assert.strictEqual(refCap, 24, 'every refused-world field should reach capacity');
var refBeats = 0;
for (var i = 0; i < 24; i++) {
  assert.ok(ref[i].ag.rot < sil[i].ag.rot, 'refusal must rot less, seed ' + SEEDS[i]);
  assert.ok(ref[i].refusals >= 1 && ref[i].refusals <= 16,
    'bare refusals out of range, seed ' + SEEDS[i] + ': ' + ref[i].refusals);
  if (ref[i].meanTail > sil[i].meanTail) refBeats++;
}
assert.ok(refBeats >= 20, 'refused-world end state should beat silent in most fields (' + refBeats + '/24)');
wld.forEach(function (r, i) {
  assert.ok(r.refusals <= 3, 'the dated no should speak once or twice, seed ' + SEEDS[i] + ': ' + r.refusals);
});
assert.ok(median(wld.map(function (r) { return r.firstAccepted; })) >= 55,
  'the dated no should hold the appointment (first accepted '
  + median(wld.map(function (r) { return r.firstAccepted; })) + ')');

// 7. The careful sender: the no costs a little delay and buys back rots.
var pSil = [], pRef = [];
SEEDS.forEach(function (seed) {
  pSil.push(model.runWorld({ world: 'silent', policy: 'playful', senders: 1, startTilth: 0.35, seed: seed }));
  pRef.push(model.runWorld({ world: 'refused', policy: 'playful', senders: 1, startTilth: 0.35, seed: seed }));
});
var pSilCap = pSil.filter(function (r) { return r.reachedCap; }).length;
var pRefCap = pRef.filter(function (r) { return r.reachedCap; }).length;
assert.ok(pRefCap >= pSilCap, 'refusal should not cost the careful sender capacity');
assert.ok(median(pRef.map(function (r) { return r.ag.rot; }))
  <= median(pSil.map(function (r) { return r.ag.rot; })),
  'refusal should not increase the careful sender\'s rots');
assert.ok(median(pRef.map(function (r) { return r.firstAccepted; }))
  > median(pSil.map(function (r) { return r.firstAccepted; })),
  'the no should delay the careful sender\'s first cargo');

// 8. The bias floor: over a dead field the reports still read one in four.
var dead = model.runWorld({ world: 'silent', policy: 'blind', senders: 1, startTilth: 0.35, seed: 41 });
assert.ok(dead.meanTail < 0.05, 'seed 41 silent blind should end dead, tail ' + dead.meanTail);
assert.strictEqual(dead.ag.rot, 47, 'seed 41 silent blind should rot 47 cargos, got ' + dead.ag.rot);
var estTail = dead.estSeries[0].slice(-50);
var estMean = mean(estTail);
assert.ok(estMean > 0.10 && estMean < 0.30,
  'the estimate should sit near the bias floor over a dead field, got ' + estMean.toFixed(3));

// 9. Good ground, blind sender: even there, silence can kill what a voice saves.
var gSilDead = 0, gRefDead = 0;
SEEDS.forEach(function (seed) {
  var a = model.runWorld({ world: 'silent', policy: 'blind', senders: 1, startTilth: 0.70, seed: seed });
  var b = model.runWorld({ world: 'refused', policy: 'blind', senders: 1, startTilth: 0.70, seed: seed });
  if (a.meanTail < 0.05) gSilDead++;
  if (b.meanTail < 0.05) gRefDead++;
});
assert.ok(gSilDead >= 1, 'good ground should kill at least one silent blind field (' + gSilDead + '/24)');
assert.strictEqual(gRefDead, 0, 'a voice should save every good-ground blind field');

// 10. Exact figures quoted in the refusal page's prose.
function quoted(rs, f) { return median(rs.map(f)); }
function countDead(rs) { return rs.filter(function (r) { return r.meanTail < 0.05; }).length; }
function worst(rs) { return Math.min.apply(null, rs.map(function (r) { return r.meanTail; })); }
function field(world, policy, startTilth, senders) {
  return SEEDS.map(function (seed) {
    return model.runWorld({ world: world, policy: policy, startTilth: startTilth, senders: senders || 1, seed: seed });
  });
}
var rot = function (r) { return r.ag.rot; };
var refusalsOf = function (r) { return r.refusals; };
var firstOf = function (r) { return r.firstAccepted; };
var tailOf = function (r) { return r.meanTail; };

assert.strictEqual(SEEDS.length, 24);
assert.strictEqual(silDead, 17, 'silent blind gift: 17 of 24 dead');
assert.strictEqual(quoted(sil, tailOf).toFixed(3), '0.018', 'silent blind gift: end state');
assert.strictEqual(quoted(sil, rot), 45, 'silent blind gift: 45 cargos rotted');
assert.strictEqual(quoted(sil, firstOf), 6, 'silent blind gift: first cargo at tick 6');
assert.strictEqual(quoted(ref, rot), 5, 'bare no: 5 rotted');
assert.strictEqual(quoted(ref, refusalsOf), 3, 'bare no: 3 refusals');
assert.strictEqual(Math.min.apply(null, ref.map(refusalsOf)), 2, 'bare no: at least 2 refusals');
assert.strictEqual(Math.max.apply(null, ref.map(refusalsOf)), 14, 'bare no: at most 14 refusals');
assert.strictEqual(quoted(ref, firstOf), 36, 'bare no: first cargo at tick 36');
assert.strictEqual(quoted(wld, refusalsOf), 1, 'dated no: 1 refusal');
assert.strictEqual(Math.max.apply(null, wld.map(refusalsOf)), 2, 'dated no: never more than 2 refusals');
assert.strictEqual(quoted(wld, firstOf), 66, 'dated no: first cargo at tick 66');
assert.strictEqual(quoted(wld, rot), 3.5, 'dated no: 3.5 rotted');

var pairSil = field('silent', 'blind', 0.35, 2);
var pairRef = field('refused', 'blind', 0.35, 2);
assert.strictEqual(quoted(pairSil, rot), 92, 'two blind friends, silence: 92 rotted');
assert.strictEqual(quoted(pairRef, rot), 10.5, 'two blind friends, bare no: 10.5 rotted');
assert.strictEqual(Math.round(quoted(pairSil, rot) / quoted(sil, rot)), 2, 'company roughly doubles silent waste');
assert.strictEqual(Math.round(quoted(pairRef, rot) / quoted(ref, rot)), 2, 'company roughly doubles waste under a bare no');

assert.strictEqual(quoted(pSil, rot), 8, 'careful, silence: 8 rotted');
assert.strictEqual(quoted(pRef, rot), 5, 'careful, bare no: 5 rotted');
assert.strictEqual(pSilCap, 22, 'careful, silence: 22 of 24 at capacity');
assert.strictEqual(pRefCap, 24, 'careful, bare no: 24 of 24 at capacity');
assert.strictEqual(quoted(pSil, firstOf), 24, 'careful, silence: first cargo at tick 24');
assert.strictEqual(quoted(pRef, firstOf), 36, 'careful, bare no: first cargo at tick 36');
assert.strictEqual(quoted(pRef, firstOf) - quoted(pSil, firstOf), 12, 'the no costs the careful sender twelve ticks');
assert.strictEqual(worst(pSil).toFixed(3), '0.123', 'careful, silence: worst field');
assert.strictEqual(worst(pRef).toFixed(3), '0.885', 'careful, bare no: worst field');

assert.strictEqual(gSilDead, 1, 'good ground, blind, silence: 1 of 24 dead');
['refused', 'wouldfill'].forEach(function (world) {
  var spoken = field(world, 'blind', 0.70).filter(function (r) { return r.refusals > 0; });
  assert.deepStrictEqual(spoken.map(function (r) { return r.params.seed; }), [139, 265],
    world + ': good ground speaks in two fields');
  assert.strictEqual(spoken.reduce(function (sum, r) { return sum + r.refusals; }, 0),
    world === 'refused' ? 14 : 3, world + ': total refusals on good ground');
});

assert.strictEqual(estMean.toFixed(2), '0.18', 'seed 41: the estimate stays near 0.18');
assert.strictEqual(dead.meanTail.toFixed(2), '0.01', 'seed 41: the ground sits at 0.01');

// 11. Parameters and exceptions stated on the page.
assert.strictEqual(model.DEFAULTS.breakEven, 0.50);
assert.strictEqual(model.DEFAULTS.maxTilth, 0.95);
assert.strictEqual(model.DEFAULTS.refusalCost, 0.002);
assert.strictEqual(model.DEFAULTS.probeBias, 0.25);
assert.strictEqual(model.DEFAULTS.probeMass, 1);
grid.forEach(function (r) {
  assert.strictEqual(r.ag.psown, 100 * r.params.senders, 'every probe is admitted, including below break-even');
});

// With no cargo, a probe still takes its carrying cost and then changes the ground.
// Use a playful sender: it sends no cargo before six germination reports.
var probeOnly = model.runWorld({
  world: 'refused', policy: 'playful', senders: 1, startTilth: 0.35,
  fallowRate: 0, totalTicks: 10, seed: 27
});
assert.strictEqual(probeOnly.ag.sown, 0);
assert.strictEqual(probeOnly.tilthSeries[1], 0.35);
assert.ok(Math.abs(probeOnly.tilthSeries[2] - (0.35 - 0.004 * model.DEFAULTS.probeMass)) < 1e-12,
  'a probe pays its carrying cost');

assert.strictEqual(model.dateFromTilth(0.35, model.normalize({ fallow: 0.40 })), 300,
  'nonfinite recovery falls back to the length of the run');
assert.strictEqual(model.dateFromTilth(0.35, model.normalize({ fallowRate: 0 })), 300,
  'no fallow recovery also falls back to the length of the run');

console.log('bench/refusal/test.js: all assertions passed.');
