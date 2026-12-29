'use strict';
// The portage bench: assertion suite.
// Run: node bench/portage/test.js

var M = require('./model.js');
var failures = 0, total = 0;

function ok(name, cond, detail) {
  total++;
  if (!cond) { failures++; console.log('FAIL', name, detail === undefined ? '' : detail); }
}
function near(a, b, eps) { return Math.abs(a - b) <= eps; }

var P = M.PRESETS;
var WORLDS = M.WORLDS;
function q(pk, extra) { return Object.assign({}, P[pk], extra || {}); }

// 1. Exact values.
var p0 = M.normalize();
var floor = M.floorOf(p0);
ok('floor value', near(floor, 0.423076923, 1e-9), floor);
ok('forecast 0.35 to floor', M.forecast(0.35, floor, p0) === 27, M.forecast(0.35, floor, p0));
ok('forecast 0.40 to floor', M.forecast(0.40, floor, p0) === 10, M.forecast(0.40, floor, p0));
ok('forecast 0.42 to floor', M.forecast(0.42, floor, p0) === 2, M.forecast(0.42, floor, p0));
ok('forecast at floor', M.forecast(floor, floor, p0) === 0);
ok('forecast above floor', M.forecast(0.9, floor, p0) === 0);

// 2. Keyed draws: deterministic and roughly uniform for both crossing events.
ok('keyed deterministic', M.keyed(27, 100, 0) === M.keyed(27, 100, 0));
var sum0 = 0, sum1 = 0;
for (var i = 0; i < 5000; i++) { sum0 += M.keyed(7, i, 0); sum1 += M.keyed(7, i, 1); }
ok('keyed uniform event 0', near(sum0 / 5000, 0.5, 0.05), (sum0 / 5000).toFixed(3));
ok('keyed uniform event 1', near(sum1 / 5000, 0.5, 0.05), (sum1 / 5000).toFixed(3));

// 3. normalize clamps and validates.
var n1 = M.normalize({ biasA: -5, biasB: 5, startA: 2, seed: 3.7 });
ok('clamp bias', n1.biasA === -0.6 && n1.biasB === 0.6);
ok('clamp start', n1.startA === 0.95);
ok('round seed', n1.seed === 4);
ok('rejects zero gain and loss', (function () {
  try { M.normalize({ gain: 0, loss: 0 }); return false; } catch (e) { return true; }
})());
ok('rejects unknown world', (function () {
  try { M.run('bogus', {}); return false; } catch (e) { return true; }
})());

// 4. Determinism, including the event trace.
var t1 = M.run('spare', { seed: 41 }, true);
var t2 = M.run('spare', { seed: 41 }, true);
ok('determinism with trace', JSON.stringify(t1) === JSON.stringify(t2));
ok('trace recorded', t1.events.length > 100, t1.events.length);

// 5. Grid invariants: 4 presets x 4 worlds x 24 seeds.
var gridOK = true, gridBad = '';
for (var pk in P) {
  for (var w = 0; w < WORLDS.length; w++) {
    var world = WORLDS[w];
    for (var s = 0; s < M.SEEDS.length; s++) {
      var r = M.run(world, q(pk, { seed: M.SEEDS[s] }));
      var label = pk + '/' + world + '/' + M.SEEDS[s];
      if (r.offeredAB !== r.acceptedAB + r.refusedAB ||
          r.offeredBA !== r.acceptedBA + r.refusedBA) {
        gridOK = false; gridBad = label + ' offered split'; break;
      }
      var inA = r.acceptedAB - r.rootedAB - r.rottedAB;
      var inB = r.acceptedBA - r.rootedBA - r.rottedBA;
      // At most two gifts per direction can be airborne (cadence 6, latency 12).
      if (inA < 0 || inA > 2 || inB < 0 || inB > 2) {
        gridOK = false; gridBad = label + ' in-flight ' + inA + ',' + inB; break;
      }
      if (world === 'open' && (r.noes || r.closures || r.withheld)) {
        gridOK = false; gridBad = label + ' open has words'; break;
      }
      if (world !== 'spare' && r.withheld) {
        gridOK = false; gridBad = label + ' withheld outside spare'; break;
      }
      if ((world === 'open' || world === 'voiced') && r.closures) {
        gridOK = false; gridBad = label + ' closures outside keepers'; break;
      }
      if (r.tailA < 0 || r.tailA > r.p.max || r.tailB < 0 || r.tailB > r.p.max) {
        gridOK = false; gridBad = label + ' bounds'; break;
      }
    }
    if (!gridOK) break;
  }
  if (!gridOK) break;
}
ok('grid invariants', gridOK, gridBad);

// 6. Trace protocol on a subgrid: refusals below floor, dates never earlier,
// nothing spoken or sent while bound, FIFO with exact latency. In-flight gifts
// at the horizon are legitimate (due beyond the last tick).
var protoOK = true, protoBad = '';
outer:
for (var pi = 0; pi < 2; pi++) {
  var pk2 = pi === 0 ? 'poorpair' : 'patron';
  for (var w2 = 0; w2 < WORLDS.length; w2++) {
    for (var si = 0; si < 4; si++) {
      var seed2 = [27, 41, 139, 265][si];
      var rr = M.run(WORLDS[w2], q(pk2, { seed: seed2 }), true);
      var wait = { A: 0, B: 0 }, closed = { A: 0, B: 0 };
      var queues = { AB: [], BA: [] };
      for (var e = 0; e < rr.events.length; e++) {
        var ev = rr.events[e];
        if (ev.kind === 'no') {
          if (!(ev.measured < rr.floor)) { protoOK = false; protoBad = pk2 + '/' + WORLDS[w2] + '/' + seed2 + ' no above floor'; break outer; }
          if (ev.tick < wait[ev.from] || ev.tick < closed[ev.from]) { protoOK = false; protoBad = pk2 + '/' + WORLDS[w2] + '/' + seed2 + ' spoke while bound'; break outer; }
          if (ev.until <= wait[ev.from]) { protoOK = false; protoBad = pk2 + '/' + WORLDS[w2] + '/' + seed2 + ' date moved earlier'; break outer; }
          wait[ev.from] = ev.until;
        } else if (ev.kind === 'close') {
          if (ev.until <= closed[ev.who]) { protoOK = false; protoBad = pk2 + '/' + WORLDS[w2] + '/' + seed2 + ' close overlap'; break outer; }
          closed[ev.who] = ev.until;
        } else if (ev.kind === 'send') {
          if (ev.tick < wait[ev.from] || ev.tick < closed[ev.from]) { protoOK = false; protoBad = pk2 + '/' + WORLDS[w2] + '/' + seed2 + ' sent while bound'; break outer; }
          queues[ev.from + ev.to].push(ev.tick);
        } else if (ev.kind === 'land') {
          var sent = queues[ev.from + ev.to].shift();
          if (sent === undefined || ev.tick !== sent + rr.p.latency) { protoOK = false; protoBad = pk2 + '/' + WORLDS[w2] + '/' + seed2 + ' latency/FIFO'; break outer; }
        }
      }
      for (var d = 0; d < 2; d++) {
        var dir = d === 0 ? 'AB' : 'BA';
        for (var f = 0; f < queues[dir].length; f++) {
          if (queues[dir][f] + rr.p.latency <= rr.p.ticks) {
            protoOK = false; protoBad = pk2 + '/' + WORLDS[w2] + '/' + seed2 + ' past-due gift unlanded'; break outer;
          }
        }
      }
    }
  }
}
ok('trace protocol', protoOK, protoBad);

// 7. Prefix identity: open and voiced are mechanically identical up to the first
// refusal. Compare strictly before the first no; divergence at the no tick is the
// expected first behavioral difference. Seeds that never refuse must be identical.
var prefixOK = true, prefixBad = '';
for (var s3 = 0; s3 < M.SEEDS.length; s3++) {
  var a = M.run('open', q('goodpair', { seed: M.SEEDS[s3] }));
  var b = M.run('voiced', q('goodpair', { seed: M.SEEDS[s3] }), true);
  var firstNo = null;
  for (var e3 = 0; e3 < b.events.length; e3++) if (b.events[e3].kind === 'no') { firstNo = b.events[e3]; break; }
  var limit = firstNo ? firstNo.tick : a.seriesA.length + 1;
  for (var i3 = 0; i3 < Math.min(limit - 1, a.seriesA.length); i3++) {
    if (a.seriesA[i3] !== b.seriesA[i3] || a.seriesB[i3] !== b.seriesB[i3]) {
      prefixOK = false; prefixBad = 'seed ' + M.SEEDS[s3] + ' diverges at tick ' + (i3 + 1) +
        ' before first no at ' + (firstNo ? firstNo.tick : 'none'); break;
    }
  }
  if (!prefixOK) break;
}
ok('prefix identity', prefixOK, prefixBad);

// 8. Ensemble medians over the 24 canonical seeds.
function ens(pk, world) { return M.ensemble(world, P[pk]); }

var ePO = ens('poorpair', 'open');
ok('poor open kills both shores', ePO.deadA >= 14 && ePO.deadB >= 14 && ePO.rotted >= 120,
  ePO.deadA + '/' + ePO.deadB + ' rots ' + ePO.rotted);
ok('poor open no words', ePO.noes === 0 && ePO.closures === 0 && ePO.withheld === 0);

var ePV = ens('poorpair', 'voiced');
ok('poor voiced keeps all alive', ePV.deadA + ePV.deadB === 0 && ePV.tailA >= 0.85 && ePV.tailB >= 0.6,
  ePV.tailA + '/' + ePV.tailB);
ok('poor voiced speaks', ePV.noes >= 20 && ePV.rooted >= 70, ePV.noes + ' noes, ' + ePV.rooted + ' rooted');

var ePK = ens('poorpair', 'keepers');
ok('poor keepers quiet and alive', ePK.deadA + ePK.deadB === 0 && ePK.noes <= 8 && ePK.closures >= 3,
  ePK.noes + ' noes, ' + ePK.closures + ' closures');

var ePS = ens('poorpair', 'spare');
ok('poor spare withholds quietly', ePS.deadA + ePS.deadB === 0 && ePS.withheld >= 10 && ePS.noes <= 6,
  ePS.withheld + ' withheld, ' + ePS.noes + ' noes');

var eHV = ens('honestpair', 'voiced');
ok('honest voiced giver equilibrium', eHV.tailB > 0.25 && eHV.tailB < 0.32, eHV.tailB);
ok('honest voiced other shore caps', eHV.tailA >= 0.8, eHV.tailA);
ok('honest voiced delayed first root', eHV.firstRoot >= 35, eHV.firstRoot);
ok('honest voiced speaks', eHV.noes >= 10, eHV.noes);

var eHK = ens('honestpair', 'keepers');
ok('honest keepers cannot see the bleed', eHK.tailB > 0.25 && eHK.tailB < 0.32 && eHK.closures >= 3,
  eHK.tailB + ', ' + eHK.closures + ' closures');

var eHS = ens('honestpair', 'spare');
ok('honest spare lifts the receiver', eHS.tailB >= 0.55 && eHS.withheld >= 40,
  eHS.tailB + ', ' + eHS.withheld + ' withheld');

var ePatO = ens('patron', 'open');
ok('patron open kills both', ePatO.deadA >= 8 && ePatO.deadB >= 14, ePatO.deadA + '/' + ePatO.deadB);

var ePatV = ens('patron', 'voiced');
ok('patron voiced alive, receiver low', ePatV.deadA + ePatV.deadB === 0 && ePatV.tailA >= 0.9 && ePatV.tailB <= 0.3,
  ePatV.tailA + '/' + ePatV.tailB);

var ePatK = ens('patron', 'keepers');
ok('patron keepers rescue the receiver', ePatK.deadA + ePatK.deadB === 0 && ePatK.tailB >= 0.4, ePatK.tailB);

var ePatS = ens('patron', 'spare');
ok('patron spare rescues the receiver', ePatS.deadA + ePatS.deadB === 0 && ePatS.tailB >= 0.8 && ePatS.rooted >= 80,
  ePatS.tailB + ', ' + ePatS.rooted + ' rooted');

var eGO = ens('goodpair', 'open');
ok('good open corrodes full stores', eGO.deadA + eGO.deadB >= 20 && eGO.rotted >= 80,
  eGO.deadA + '/' + eGO.deadB + ' rots ' + eGO.rotted);

var eGV = ens('goodpair', 'voiced');
ok('good voiced keeps all alive', eGV.deadA + eGV.deadB === 0 && eGV.tailA >= 0.85 && eGV.tailB >= 0.8,
  eGV.tailA + '/' + eGV.tailB);
ok('good voiced needs the word', eGV.noes >= 15, eGV.noes);

var eGK = ens('goodpair', 'keepers');
ok('good keepers alive', eGK.deadA + eGK.deadB === 0 && eGK.tailA >= 0.8, eGK.tailA + '/' + eGK.tailB);

var eGS = ens('goodpair', 'spare');
ok('good spare alive', eGS.deadA + eGS.deadB === 0 && eGS.tailA >= 0.7, eGS.tailA + '/' + eGS.tailB);

// 9. Pairwise seed-by-seed counts.
function countPairs(pk, w1, w2, f) {
  var wins = 0;
  for (var s = 0; s < M.SEEDS.length; s++) {
    var a = M.run(w1, q(pk, { seed: M.SEEDS[s] }));
    var b = M.run(w2, q(pk, { seed: M.SEEDS[s] }));
    if (f(a, b)) wins++;
  }
  return wins;
}
var vGTo = countPairs('poorpair', 'voiced', 'open', function (a, b) {
  return a.tailA > b.tailA && a.tailB > b.tailB;
});
ok('poor voiced beats open both tails', vGTo >= 18, vGTo + '/24');
var kLtV = countPairs('poorpair', 'keepers', 'voiced', function (a, b) { return a.noes < b.noes; });
ok('poor keepers quieter than voiced', kLtV >= 18, kLtV + '/24');
var sLtV = countPairs('poorpair', 'spare', 'voiced', function (a, b) { return a.noes < b.noes; });
ok('poor spare quieter than voiced', sLtV >= 18, sLtV + '/24');
var sGTk = countPairs('honestpair', 'spare', 'keepers', function (a, b) { return a.tailB > b.tailB; });
ok('honest spare beats keepers on B', sGTk >= 16, sGTk + '/24');
var psGTv = countPairs('patron', 'spare', 'voiced', function (a, b) { return a.tailB > b.tailB; });
ok('patron spare beats voiced on B', psGTv >= 18, psGTv + '/24');
var asym = 0;
for (var s4 = 0; s4 < M.SEEDS.length; s4++) {
  var rh = M.run('voiced', q('honestpair', { seed: M.SEEDS[s4] }));
  if (rh.tailA - rh.tailB > 0.4) asym++;
}
ok('honest asymmetry wide', asym >= 10, asym + '/24');

// 10. The giver's equilibrium, closed form: fallow - draw*mass/(every*fallowRate).
var eq = p0.fallow - (p0.draw * p0.mass) / (p0.every * p0.fallowRate);
ok('giver equilibrium closed form', near(eq, 0.286667, 1e-4), eq.toFixed(6));
ok('measured matches closed form', near(eHV.tailB, eq, 0.03), eHV.tailB.toFixed(3) + ' vs ' + eq.toFixed(3));

console.log(total + ' assertions, ' + failures + ' failures');
if (failures) process.exitCode = 1;
