'use strict';

var assert = require('assert');
var path = require('path');
var fs = require('fs');
var model = require('./model.js');

var SEEDS = model.SEEDS;

function ensemble(o) {
  return SEEDS.map(function (seed) { return model.runWorld(Object.assign({ seed: seed }, o)); });
}
function dead(rs) { return rs.filter(function (r) { return r.meanTail < 0.05; }).length; }
function cap(rs) { return rs.filter(function (r) { return r.reachedCap; }).length; }
function med(rs, f) { return model.median(rs.map(f)); }

// 1. Determinism
assert.deepStrictEqual(
  model.runWorld({ world: 'carried', voice: 'dated', policy: 'blind', senders: 2, lag: 9, seed: 41 }),
  model.runWorld({ world: 'carried', voice: 'dated', policy: 'blind', senders: 2, lag: 9, seed: 41 }),
  'model must be deterministic');

// 2. Unknown world or policy throws
assert.throws(function () { model.runWorld({ world: 'nope', policy: 'blind' }); }, /Unknown world/);
assert.throws(function () { model.runWorld({ world: 'heard', policy: 'nope' }); }, /Unknown policy/);

// 3. Conservation, and the door only closes below break-even, across the grid
var grid = [];
[model.PRESETS.blindgift, model.PRESETS.blindpair, model.PRESETS.careful, model.PRESETS.goodground]
  .forEach(function (preset) {
    model.VOICES.forEach(function (voice) {
      model.WORLDS.forEach(function (world) {
        [1, 6, 24].forEach(function (lag) {
          SEEDS.forEach(function (seed) {
            grid.push(model.runWorld({
              world: world, voice: voice, lag: lag, policy: preset.policy, senders: preset.senders,
              startTilth: preset.startTilth, seed: seed
            }));
          });
        });
      });
    });
  });
grid.forEach(function (r) {
  var label = r.world + '/' + r.voice + '/' + r.policy + '/s' + r.senders + '/seed' + r.params.seed;
  assert.strictEqual(r.ag.root + r.ag.rot + r.pendingCargo, r.ag.sown, label + ': cargo not conserved');
  assert.strictEqual(r.ag.proot + r.ag.prot + r.pendingProbe, r.ag.psown, label + ': probes not conserved');
  r.refusalTilths.forEach(function (tv) {
    assert.ok(tv < r.params.breakEven, label + ': refusal at or above break-even (' + tv + ')');
  });
  if (r.world === 'silent') assert.strictEqual(r.refusals, 0, label + ': silence has no door');
  if (r.world === 'unheard') assert.strictEqual(r.delivered, 0, label + ': an unheard word was delivered');
});

// 4. With no carrier in the way, this is the refusal bench, bit for bit.
var refusalPath = path.join(__dirname, '..', 'refusal', 'model.js');
if (fs.existsSync(refusalPath)) {
  var R = require(refusalPath);
  var same = 0, total = 0;
  [1, 2].forEach(function (senders) {
    ['blind', 'playful'].forEach(function (policy) {
      [0.35, 0.70].forEach(function (st) {
        SEEDS.forEach(function (seed) {
          [['bare', 'refused'], ['dated', 'wouldfill']].forEach(function (pair) {
            var a = model.runWorld({ world: 'heard', voice: pair[0], policy: policy, senders: senders, startTilth: st, seed: seed });
            var b = R.runWorld({ world: pair[1], policy: policy, senders: senders, startTilth: st, seed: seed });
            total++;
            if (JSON.stringify(a.tilthSeries) === JSON.stringify(b.tilthSeries) && a.refusals === b.refusals) same++;
          });
          var c = model.runWorld({ world: 'silent', policy: policy, senders: senders, startTilth: st, seed: seed });
          var d = R.runWorld({ world: 'silent', policy: policy, senders: senders, startTilth: st, seed: seed });
          total++;
          if (JSON.stringify(c.tilthSeries) === JSON.stringify(d.tilthSeries)) same++;
        });
      });
    });
  });
  assert.strictEqual(total, 576, 'comparison grid size');
  assert.strictEqual(same, 576, 'heard and silent must reproduce the refusal bench (' + same + '/' + total + ')');
}

// 5. The headline: the blind gift, alone, poor ground, a bare no.
var base = { policy: 'blind', senders: 1, startTilth: 0.35, voice: 'bare', lag: 6 };
var sil = ensemble(Object.assign({ world: 'silent' }, base));
var heard = ensemble(Object.assign({ world: 'heard' }, base));
var carried = ensemble(Object.assign({ world: 'carried' }, base));
var unheard = ensemble(Object.assign({ world: 'unheard' }, base));

assert.strictEqual(dead(sil), 17, 'silence kills 17 of 24 blind fields, got ' + dead(sil));
assert.strictEqual(med(sil, function (r) { return r.ag.rot; }), 45, 'silence rots 45 cargos');

assert.strictEqual(dead(heard), 0, 'heard: no field dies');
assert.strictEqual(cap(heard), 24, 'heard: 24 of 24 reach capacity');
assert.strictEqual(med(heard, function (r) { return r.refusals; }), 3, 'heard: 3 refusals');
assert.strictEqual(med(heard, function (r) { return r.ag.rot; }), 5, 'heard: 5 rotted');

assert.strictEqual(dead(carried), 0, 'carried by 6 ticks: no field dies');
assert.strictEqual(cap(carried), 24, 'carried by 6 ticks: 24 of 24 reach capacity');
assert.strictEqual(med(carried, function (r) { return r.refusals; }), 2.5, 'carried by 6 ticks: 2.5 refusals');

assert.strictEqual(dead(unheard), 0, 'unheard: no field dies, got ' + dead(unheard));
assert.strictEqual(cap(unheard), 22, 'unheard: 22 of 24 reach capacity, got ' + cap(unheard));
assert.strictEqual(med(unheard, function (r) { return r.refusals; }), 6, 'unheard: 6 refusals');
assert.strictEqual(med(unheard, function (r) { return r.ag.rot; }), 6, 'unheard: 6 rotted');
assert.strictEqual(med(unheard, function (r) { return r.meanTail; }).toFixed(3), '0.945', 'unheard end state');
var short = unheard.filter(function (r) { return !r.reachedCap; }).map(function (r) { return r.params.seed; });
assert.deepStrictEqual(short, [223, 265], 'the two unheard fields short of capacity are seeds 223 and 265');
var unheardBeats = 0;
unheard.forEach(function (r, i) {
  assert.ok(r.meanTail >= sil[i].meanTail, 'an unheard door never ends below silence, seed ' + SEEDS[i]);
  if (r.meanTail > sil[i].meanTail) unheardBeats++;
});
assert.strictEqual(unheardBeats, 21, 'unheard ends above silence in 21 of 24, tied in 3, got ' + unheardBeats);

// 6. A word that never arrives cannot say whether it was bare or dated.
SEEDS.forEach(function (seed) {
  [1, 2].forEach(function (senders) {
    var a = model.runWorld({ world: 'unheard', voice: 'bare', policy: 'blind', senders: senders, seed: seed });
    var b = model.runWorld({ world: 'unheard', voice: 'dated', policy: 'blind', senders: senders, seed: seed });
    assert.deepStrictEqual(a.tilthSeries, b.tilthSeries, 'unheard bare and dated are one world, seed ' + seed);
  });
});

// 7. Two blind friends.
var pair = { policy: 'blind', senders: 2, startTilth: 0.35, voice: 'bare', lag: 6 };
var pSil = ensemble(Object.assign({ world: 'silent' }, pair));
var pHeard = ensemble(Object.assign({ world: 'heard' }, pair));
var pCarried = ensemble(Object.assign({ world: 'carried' }, pair));
var pUnheard = ensemble(Object.assign({ world: 'unheard' }, pair));
assert.strictEqual(dead(pSil), 16, 'two friends in silence: 16 of 24 dead');
assert.strictEqual(med(pSil, function (r) { return r.ag.rot; }), 92, 'two friends in silence: 92 rotted');
assert.strictEqual(med(pHeard, function (r) { return r.refusals; }), 5, 'two friends, heard: 5 refusals');
assert.strictEqual(med(pCarried, function (r) { return r.refusals; }), 4, 'two friends, carried by 6: 4 refusals');
assert.strictEqual(dead(pUnheard), 0, 'two friends, unheard: none dead');
assert.strictEqual(cap(pUnheard), 24, 'two friends, unheard: 24 of 24 at capacity');
assert.strictEqual(med(pUnheard, function (r) { return r.refusals; }), 9, 'two friends, unheard: 9 refusals');

// 8. The dated no carried intact keeps its appointment through a short lag.
var dHeard = ensemble({ world: 'heard', voice: 'dated', policy: 'blind', senders: 1, startTilth: 0.35 });
var dCarried = ensemble({ world: 'carried', voice: 'dated', policy: 'blind', senders: 1, startTilth: 0.35, lag: 6 });
assert.strictEqual(med(dHeard, function (r) { return r.refusals; }), 1, 'dated, heard: 1 refusal');
assert.strictEqual(med(dCarried, function (r) { return r.refusals; }), 1, 'dated, carried by 6: 1 refusal');
assert.strictEqual(cap(dCarried), 24, 'dated, carried by 6: 24 at capacity');

// 9. Lag scan: delay costs the ground repetitions, not the field.
var scan = model.lagScan({ voice: 'bare', policy: 'blind', senders: 1, startTilth: 0.35 }, [1, 6, 12, 24, 48]);
scan.forEach(function (row) {
  assert.strictEqual(row.dead, 0, 'lag ' + row.lag + ': no field dies');
  assert.strictEqual(row.cap, 24, 'lag ' + row.lag + ': 24 at capacity');
});
assert.deepStrictEqual(scan.map(function (row) { return row.refusals; }), [2.5, 2.5, 3, 4, 6],
  'lag scan refusals, got ' + scan.map(function (row) { return row.refusals; }).join(', '));
var dscan = model.lagScan({ voice: 'dated', policy: 'blind', senders: 1, startTilth: 0.35 }, [1, 6, 12, 24, 48]);
assert.deepStrictEqual(dscan.map(function (row) { return row.refusals; }), [1, 1, 2, 4, 6],
  'dated lag scan refusals, got ' + dscan.map(function (row) { return row.refusals; }).join(', '));
dscan.forEach(function (row) { assert.strictEqual(row.dead, 0, 'dated lag ' + row.lag + ': no field dies'); });

// 10. Good ground, careful sender: nothing to carry, and every world is the same ground.
var ident = 0;
SEEDS.forEach(function (seed) {
  var all = model.runAll({ policy: 'playful', senders: 1, startTilth: 0.70, seed: seed, lag: 6 });
  var ok = ['heard', 'carried', 'unheard'].every(function (w) {
    return JSON.stringify(all[w].tilthSeries) === JSON.stringify(all.silent.tilthSeries) && all[w].refusals === 0;
  });
  if (ok) ident++;
});
assert.strictEqual(ident, 24, 'good ground: all four worlds identical with no refusal, got ' + ident);

// 11. Message conservation: every refusal becomes a delivered, lost, or still travelling word.
var lossy = [];
model.VOICES.forEach(function (voice) {
  [true, false].forEach(function (obeyStale) {
    [0.5, 1].forEach(function (loss) {
      lossy = lossy.concat(ensemble({
        world: 'carried', voice: voice, obeyStale: obeyStale, loss: loss,
        policy: 'blind', senders: 2, startTilth: 0.35, lag: 24
      }));
    });
  });
});
// End a short run while its first carried word is still travelling.
var interrupted = model.runWorld({
  world: 'carried', voice: 'bare', policy: 'blind', senders: 1,
  startTilth: 0.35, seed: 27, lag: 24, totalTicks: 10
});
assert.strictEqual(interrupted.inFlightAtEnd, 1, 'short run ends with one word in flight');
lossy.push(interrupted);

var totals = { lost: 0, inFlight: 0 };
grid.concat(lossy).forEach(function (r) {
  var label = r.world + '/' + r.voice + '/seed' + r.params.seed;
  assert.strictEqual(r.refusals, r.delivered + r.lost + r.inFlightAtEnd, label + ': messages not conserved');
  assert.strictEqual(r.delivered, r.deliveryTicks.length, label + ': delivered counter');
  if (r.world === 'heard') assert.strictEqual(r.delivered, r.refusals, label + ': same-tick words count as delivered');
});
grid.concat(lossy).forEach(function (r) {
  totals.lost += r.lost;
  totals.inFlight += r.inFlightAtEnd;
});
assert.ok(totals.lost > 0 && totals.inFlight > 0, 'the conservation checks include both lost and in-flight words');

// 12. The dated voice also reaches capacity in every field at each quoted lag.
dscan.forEach(function (row) {
  assert.strictEqual(row.cap, 24, 'dated lag ' + row.lag + ': 24 at capacity');
});

function outcome(r) {
  var copy = Object.assign({}, r);
  delete copy.params;
  return copy;
}
// 13. obeyStale: false is an experimental control that discards stale words.
var staleYes = ensemble(Object.assign({}, base, { world: 'carried', obeyStale: true }));
var staleNo = ensemble(Object.assign({}, base, { world: 'carried', obeyStale: false }));
var bareChanged = 0;
staleYes.forEach(function (r, i) {
  if (JSON.stringify(r.tilthSeries) !== JSON.stringify(staleNo[i].tilthSeries)) bareChanged++;
  if (r.stale === 0) {
    assert.deepStrictEqual(outcome(staleNo[i]), outcome(r), 'no stale words: obeyStale changes nothing, seed ' + SEEDS[i]);
  }
});
assert.strictEqual(bareChanged, 9, 'discarding stale bare words changes 9 of 24 fields');
assert.strictEqual(med(staleYes, function (r) { return r.refusals; }), 2.5);
assert.strictEqual(med(staleNo, function (r) { return r.refusals; }), 3);
assert.strictEqual(dead(staleNo), 0, 'the door still holds when stale words are discarded');
assert.strictEqual(cap(staleNo), 24);

// A dated copy delayed well beyond its appointment has nothing to add,
// whether or not the experimental control discards stale words.
SEEDS.forEach(function (seed) {
  var o = { world: 'carried', voice: 'dated', policy: 'blind', senders: 1, startTilth: 0.35, seed: seed, lag: 120 };
  assert.deepStrictEqual(outcome(model.runWorld(o)), outcome(model.runWorld(Object.assign({}, o, { obeyStale: false }))),
    'expired dated words change nothing, seed ' + seed);
});

// 14. Documented fallback for a dated return time that cannot be computed.
assert.strictEqual(model.dateFromTilth(0.35, model.normalize({ fallow: 0.40 })), 300);
assert.strictEqual(model.dateFromTilth(0.35, model.normalize({ fallowRate: 0 })), 300);

console.log('bench/relay/test.js: all assertions passed.');
