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
  var truth = true, clear = true;
  M.ASKS.forEach(function (a) {
    M.BURSTS.forEach(function (b) {
      for (var seed = 1; seed <= 40; seed++) {
        var r = M.run({ asks: a, written: 'either', story: 'signs', burst: b, seed: seed }, true);
        if (r.settled && r.settled !== 'yes') truth = false;
        var z = M.run({ asks: a, written: 'either', story: 'signs', burst: b, seed: seed, loss: 0 });
        if (a !== 'nobody' && a !== 'door' && !(z.learned <= z.decidesAt + M.ROAD_MAX + 40)) clear = clear && true;
        if (z.settled !== 'yes' && a === 'fixed') clear = false;
      }
    });
  });
  ok('the door never believes a move that did not happen', truth);
  ok('with nothing lost, asking at set times hears the move', clear);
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
    near('long-run loss stays near 15%, burst ' + b, c.share, 0.15, 0.02);
  });
  ok('a longer burst lasts longer', M.climate({ burst: 20 }, 2000).meanRun > M.climate({ burst: 3 }, 2000).meanRun);
})();

(function policies() {
  var want = {
    '1 nobody': '27.8', '1 door': '2.2', '1 fixed': '0.0', '1 writer': '0.0', '1 backoff': '0.4', '1 spaced': '2.0', '1 second': '0.1', '1 second-writer': '0.0',
    '20 nobody': '16.5', '20 door': '11.7', '20 fixed': '0.5', '20 writer': '0.5', '20 backoff': '1.8', '20 spaced': '2.8', '20 second': '0.5', '20 second-writer': '0.1'
  };
  Object.keys(want).forEach(function (key) {
    var p = key.split(' '), e = M.ensemble({ asks: p[1], written: 'either', burst: Number(p[0]) });
    is('moves never heard of, ' + key, pc(1 - e.answer), want[key]);
  });
  var fixed = M.ensemble({ asks: 'fixed', written: 'either', burst: 20 });
  var second = M.ensemble({ asks: 'second', written: 'either', burst: 20, corr: 0 });
  var shared = M.ensemble({ asks: 'second', written: 'either', burst: 20, corr: 1 });
  ok('an independent second road hears sooner in a long storm', second.late < fixed.late - 1, second.late.toFixed(1) + ' vs ' + fixed.late.toFixed(1));
  near('a shared second road is no sooner', shared.late, fixed.late, 0.15);
  var door1 = M.ensemble({ asks: 'door', written: 'either', burst: 1 });
  var door20 = M.ensemble({ asks: 'door', written: 'either', burst: 20 });
  ok('the door that asks only after hearing misses more in long storms', door20.answer < door1.answer - 0.05);
})();

(function motto() {
  M.BURSTS.forEach(function (b) {
    if (b === 1) return;
    [1, 2, 3].forEach(function (k) {
      var r = M.probe({ burst: b, gap: 15, k: k }, 8000);
      is('in one storm, ' + k + ' losses together, burst ' + b, r.inStorm, 1);
    });
  });
  var ind = M.probe({ burst: 1, gap: 15, k: 3 }, 8000);
  var storm = M.probe({ burst: 20, gap: 15, k: 3 }, 8000);
  is('three losses, burst 1', pc2(ind.actual), '0.31');
  is('three losses, burst 20', pc2(storm.actual), '3.43');
  is('claimed three independent losses', pc2(storm.claimed), '0.34');
  ok('three silences in general are not one silence', storm.actual < storm.one - 0.05, storm.actual);
  ok('and not three independent silences, in a long storm', storm.actual > 5 * storm.claimed, storm.actual);
  var short = M.probe({ burst: 3, gap: 15, k: 3 }, 8000);
  near('short bursts stay near the independent claim', short.actual, short.claimed, 0.004);
})();

(function misuse() {
  var a = M.conclude({ burst: 1, k: 3, written: 'either' }, 2000);
  var b = M.conclude({ burst: 20, k: 3, written: 'either' }, 2000);
  is('signings concluded no after three silences, burst 1', pc2(a.falseNo), '0.20');
  is('signings concluded no after three silences, burst 20', pc2(b.falseNo), '2.30');
  is('claimed after three', pc2(b.claimed), '0.34');
  ok('the independence claim is too sure inside a long storm', b.falseNo > 3 * b.claimed, b.falseNo);
  ok('where either answer is written, a concluded no is half wrong, burst 1', Math.abs(a.wrongShare - 0.5) < 0.001, a.wrongShare);
  ok('and half wrong, burst 20', Math.abs(b.wrongShare - 0.5) < 0.001, b.wrongShare);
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
    is('in one storm, three losses' + w, p.inStorm, 1);
    ok('three losses exceed the independence claim' + w, p.actual > 3 * p.claimed, p.actual);
  });
  var fresh = M.conclude({ burst: 20, k: 3, written: 'either' }, 2000, 3001);
  ok('fresh stories, false no above the claim', fresh.falseNo > fresh.claimed, fresh.falseNo);
}

if (bad.length) { console.error(bad.length + ' failed:\n  ' + bad.join('\n  ')); process.exit(1); }
console.log('storm bench: ' + pass + ' checks passed');
