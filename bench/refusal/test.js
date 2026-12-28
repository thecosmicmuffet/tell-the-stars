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

console.log('bench/refusal/test.js: all assertions passed.');
