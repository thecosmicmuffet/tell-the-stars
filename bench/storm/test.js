/* The storm bench: node test.js
   Burst length 1 against the missed bench, the weather, the asking policies,
   and the gap between an independence claim and the error inside a storm.
   STORM_ROBUST=1 adds fresh stories and more roads. */
'use strict';
var M = require('./model.js');
var Missed = require('../missed/model.js');
var pass = 0, bad = [];
function ok(what, cond, got) { if (cond) pass++; else bad.push(what + (got === undefined ? '' : '  [got ' + got + ']')); }
function is(what, got, want) { ok(what + ' = ' + want, got === want, got); }
function pc(x) { return (100 * Math.max(0, x)).toFixed(1); }
function pc2(x) { return (100 * Math.max(0, x)).toFixed(2); }
function near(what, got, want, by) { ok(what, Math.abs(got - want) < by, got); }

(function rules() {
  ['asks', 'written', 'story'].forEach(function (k) { var o = {}, threw = false; o[k] = 'mercy'; try { M.run(o); } catch (e) { threw = true; } ok('an unknown ' + k + ' throws', threw); });
  var badLossThrew = false;
  try { M.run({ loss: 0.9, burst: 3 }); } catch (e) { badLossThrew = true; }
  ok('loss exceeding burst/(burst+1) throws', badLossThrew);
  var longProbe = M.probe({ burst: 20, gap: 40, k: 4 }, 100);
  ok('probe beyond tick 99 generates weather to the last send tick', longProbe.n === 100 && longProbe.actual >= 0);

  var truth = true, clear = true;
  M.ASKS.forEach(function (a) {
    M.BURSTS.forEach(function (b) {
      for (var seed = 1; seed <= 40; seed++) {
        ['signs', 'declines', 'nothing'].forEach(function (st) {
          var r = M.run({ asks: a, written: 'either', story: st, burst: b, seed: seed }, true);
          if (st === 'signs' && r.settled && r.settled !== 'yes') truth = false;
          if (st === 'declines' && r.settled && r.settled !== 'no') truth = false;
          if (st === 'nothing' && r.settled !== null) truth = false;
        });
        var z = M.run({ asks: a, written: 'either', story: 'signs', burst: b, seed: seed, loss: 0 });
        if (z.settled !== 'yes' || z.learned > z.decidesAt + M.ROAD_MAX) clear = false;
      }
    });
  });
  ok('the door never believes a move that did not happen (signs, declines, nothing)', truth);
  ok('with nothing lost, every policy hears the move within one road lag', clear);
})();

(function burstOne() {
  var map = { nobody: 'nobody', door: 'door', fixed: 'times', writer: 'writer' };
  var want = { 'nobody yes': '27.8 25.6 100.0 2.0 1.0 0.0', 'nobody either': '27.8 25.6 14.6 2.0 2.0 0.0', 'door yes': '2.2 12.8 100.0 2.7 5.2 0.0', 'door either': '2.2 12.8 2.2 2.7 2.3 0.0',
    'fixed yes': '0.0 8.7 100.0 3.3 7.5 12.0', 'fixed either': '0.0 8.7 0.0 3.3 3.0 20.5', 'writer yes': '0.0 8.6 100.0 5.1 2.5 0.0', 'writer either': '0.0 8.6 0.0 5.1 5.1 0.0' };
  Object.keys(map).forEach(function (a) { M.WRITTEN.forEach(function (w) {
    var s = M.ensemble({ asks: a, written: w, burst: 1 }), d = M.ensemble({ asks: a, written: w, story: 'declines', burst: 1 }), q = M.ensemble({ asks: a, written: w, story: 'nothing', burst: 1 });
    var got = [pc(1 - s.answer), s.late.toFixed(1), pc(1 - d.answer), s.letters.toFixed(1), d.letters.toFixed(1), q.letters.toFixed(1)].join(' ');
    is(a + ', ' + w + ', burst 1', got, want[a + ' ' + w]);
    var ms = Missed.ensemble({ asks: map[a], written: w }), md = Missed.ensemble({ asks: map[a], written: w, story: 'declines' }), mq = Missed.ensemble({ asks: map[a], written: w, story: 'nothing' });
    is(a + ', ' + w + ', matches missed', got, [pc(1 - ms.answer), ms.late.toFixed(1), pc(1 - md.answer), ms.letters.toFixed(1), md.letters.toFixed(1), mq.letters.toFixed(1)].join(' '));
  }); });
  is('silence, only a yes, burst 1', [0, 1, 2, 3].map(function (k) { return pc(M.silence('yes', k, 1).share); }).join(' '), '12.9 4.1 1.3 0.3');
  ok('silence, either answer, burst 1, is half', [0, 1, 2, 3].every(function (k) { return M.silence('either', k, 1).share === 0.5; }));
})();

(function weather() {
  M.BURSTS.forEach(function (b) {
    var c = M.climate({ burst: b }, 4000);
    near('storm occupancy stays near 15%, burst ' + b, c.share, 0.15, 0.02);
  });
  ok('a longer burst lasts longer', M.climate({ burst: 20 }, 2000).meanRun > M.climate({ burst: 3 }, 2000).meanRun);
})();

(function policies() {
  var wantUnheard = {
    '1 nobody': 555, '1 door': 44, '1 fixed': 0, '1 writer': 0, '1 backoff': 8, '1 spaced': 40, '1 second': 2, '1 second-writer': 0,
    '3 nobody': 485, '3 door': 94, '3 fixed': 0, '3 writer': 0, '3 backoff': 7, '3 spaced': 32, '3 second': 2, '3 second-writer': 0,
    '8 nobody': 398, '8 door': 190, '8 fixed': 1, '8 writer': 0, '8 backoff': 8, '8 spaced': 33, '8 second': 1, '8 second-writer': 0,
    '20 nobody': 329, '20 door': 233, '20 fixed': 10, '20 writer': 10, '20 backoff': 35, '20 spaced': 55, '20 second': 9, '20 second-writer': 1
  };
  Object.keys(wantUnheard).forEach(function (key) {
    var p = key.split(' '), e = M.ensemble({ asks: p[1], written: 'either', burst: Number(p[0]) });
    is('unheard moves, ' + key, e.unheard, wantUnheard[key]);
  });
  var fixed = M.ensemble({ asks: 'fixed', written: 'either', burst: 20 });
  var second = M.ensemble({ asks: 'second', written: 'either', burst: 20, corr: 0 });
  var shared = M.ensemble({ asks: 'second', written: 'either', burst: 20, corr: 1 });
  ok('an independent second road hears sooner (censored)', second.late < fixed.late - 1, second.late.toFixed(1) + ' vs ' + fixed.late.toFixed(1));
  ok('an independent second road hears sooner (heard-only)', second.lateHeard < fixed.lateHeard - 1, second.lateHeard.toFixed(3) + ' vs ' + fixed.lateHeard.toFixed(3));
  near('fixed burst 20 actual letter loss is near 19.9%', fixed.actualLoss, 0.1992, 0.002);
  near('a shared second road is no sooner', shared.late, fixed.late, 0.15);
  var door1 = M.ensemble({ asks: 'door', written: 'either', burst: 1 });
  var door20 = M.ensemble({ asks: 'door', written: 'either', burst: 20 });
  ok('the door that asks only after hearing misses more in long storms', door20.answer < door1.answer - 0.05);
})();

(function motto() {
  var ind = M.probe({ burst: 1, gap: 15, k: 3 }, 8000);
  var b3 = M.probe({ burst: 3, gap: 15, k: 3 }, 8000);
  var b8 = M.probe({ burst: 8, gap: 15, k: 3 }, 8000);
  var b20 = M.probe({ burst: 20, gap: 15, k: 3 }, 8000);
  is('three losses, burst 1', pc2(ind.actual), '0.31');
  is('three losses, burst 3 count', b3.all, 30);
  is('three losses in one unbroken storm, burst 3', b3.oneStormSeen, 0);
  is('oneStorm is null when denominator is 0, burst 3', b3.oneStorm, null);
  is('three losses, burst 8 count', b8.all, 65);
  is('three losses in one unbroken storm, burst 8', b8.oneStormSeen, 23);
  is('three losses, burst 20 count', b20.all, 274);
  is('three losses in one unbroken storm, burst 20', b20.oneStormSeen, 248);
  is('in one unbroken storm, all three lost by construction, burst 20', b20.oneStorm, 1);
  is('three losses, burst 20 pct', pc2(b20.actual), '3.43');
  is('claimed three independent losses', pc2(b20.claimed), '0.34');
  ok('three silences in general are less frequent than one silence', b20.actual < b20.one - 0.05, b20.actual);
  ok('and about ten times the independence claim in a long storm', b20.actual > 9 * b20.claimed, b20.actual);
  near('short bursts stay near the independent claim', b3.actual, b3.claimed, 0.004);
})();

(function misuse() {
  var a1 = M.conclude({ burst: 1, k: 1, written: 'either' }, 2000);
  var a2 = M.conclude({ burst: 1, k: 2, written: 'either' }, 2000);
  var a3 = M.conclude({ burst: 1, k: 3, written: 'either' }, 2000);
  var b1 = M.conclude({ burst: 20, k: 1, written: 'either' }, 2000);
  var b2 = M.conclude({ burst: 20, k: 2, written: 'either' }, 2000);
  var b3 = M.conclude({ burst: 20, k: 3, written: 'either' }, 2000);
  is('causal false no count, burst 1 k=1', a1.falseCount, 78);
  is('causal false no count, burst 1 k=2', a2.falseCount, 23);
  is('causal false no count, burst 1 k=3', a3.falseCount, 5);
  is('causal false no count, burst 20 k=1', b1.falseCount, 225);
  is('causal false no count, burst 20 k=2', b2.falseCount, 100);
  is('causal false no count, burst 20 k=3', b3.falseCount, 59);
  is('claimed after three', pc2(b3.claimed), '0.34');
  ok('the independence claim is too sure inside a long storm', b3.falseNo > 8 * b3.claimed, b3.falseNo);
  ok('where either answer is written, a silence-concluded no is half wrong, burst 1', Math.abs(a3.wrongShare - 0.5) < 0.001, a3.wrongShare);
  ok('and half wrong, burst 20', Math.abs(b3.wrongShare - 0.5) < 0.001, b3.wrongShare);

  // Regression: seed 41 (burst 1, k=1) has an initial answer already on the road (sent 10, arrives 16).
  var s41 = M.conclude({ burst: 1, k: 1, written: 'either' }, 1, 41);
  is('seed 41 burst 1 k=1: answer already on the road is recognized', s41.falseCount, 0);

  // Regression: seed 199 (burst 20, k=3) loses asks at 15, 30, 45; tick-66 answer must not clear tick-45 silence.
  var s199 = M.conclude({ burst: 20, k: 3, written: 'either' }, 1, 199);
  is('seed 199 burst 20 k=3: late answer after next-ask window does not clear third silence', s199.falseCount, 1);
})();

(function hand() {
  var r = M.run({ asks: 'fixed', written: 'either', story: 'signs', burst: 20, seed: 66 }, true);
  is('story 66 is heard', r.settled, 'yes');
  is('story 66, fixed interval, learned at', r.learned, 71);
  var s = M.run({ asks: 'second', written: 'either', story: 'signs', burst: 20, seed: 66, corr: 0 }, true);
  is('story 66, second road, learned at', s.learned, 24);
  var d = M.run({ asks: 'door', written: 'either', story: 'signs', burst: 20, seed: 66 }, true);
  ok('story 66, the door that asks only after hearing, never knows', d.settled === null);
})();

if (process.env.STORM_ROBUST === '1') {
  [2001, 4001].forEach(function (k) {
    var w = ' (stories from ' + k + ')';
    near('nobody, burst 1' + w, 1 - M.ensemble({ asks: 'nobody', written: 'either', burst: 1 }, 2000, k).answer, 0.278, 0.03);
    near('fixed, burst 1' + w, 1 - M.ensemble({ asks: 'fixed', written: 'either', burst: 1 }, 2000, k).answer, 0, 0.01);
    var c = M.climate({ burst: 20 }, 3000, k);
    near('storm share, burst 20' + w, c.share, 0.15, 0.025);
    var p = M.probe({ burst: 20, gap: 15, k: 3 }, 4000, k);
    ok('in one unbroken storm, three losses' + w, p.oneStormSeen > 0 && p.oneStorm === 1, p.oneStormSeen);
    ok('three losses exceed the independence claim' + w, p.actual > 3 * p.claimed, p.actual);
  });
  var fresh = M.conclude({ burst: 20, k: 3, written: 'either' }, 2000, 3001);
  ok('fresh stories, false no above the claim', fresh.falseNo > fresh.claimed, fresh.falseNo);
}

if (bad.length) { console.error(bad.length + ' failed:\n  ' + bad.join('\n  ')); process.exit(1); }
console.log('storm bench: ' + pass + ' checks passed');
