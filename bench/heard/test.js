/* The heard bench: node test.js
   Every simulated figure the page quotes is asserted here over the same 1,000
   fields, with its controls, and the main results again on 2,000 fresh ones. */
'use strict';
var M = require('./model.js'), R = require('../rest/model.js');
var pass = 0, bad = [];
function ok(what, cond, got) { if (cond) pass++; else bad.push(what + (got === undefined ? '' : '  [got ' + got + ']')); }
function is(what, got, want) { ok(what + ' = ' + want, got === want, got); }
function f1(x) { return x.toFixed(1); }
var memo = {};
function E(o, first) { var k = JSON.stringify([o, first]); return memo[k] || (memo[k] = M.ensemble(o, 1000, first)); }

(function parity() {
  var n = 0, equal = 0;
  M.RESTS.forEach(function (rest) {
    [{}, { everyB: 0 }, { fallowB: 0.45 }, { biasA: 0.18, biasB: 0.18 }].forEach(function (c) {
      for (var seed = 1; seed <= 60; seed++) {
        var o = Object.assign({}, c, { seed: seed }), b = R.run(rest, o, true);
        // Wire settings are given on purpose: a giver who is told doesn't use the wire.
        var a = M.run(Object.assign({ say: 'told', rest: rest, lost: 0.5, outage: 24 }, o), true);
        n++; if (JSON.stringify([a.seriesA, a.seriesB]) === JSON.stringify([b.seriesA, b.seriesB])) equal++;
      }
    });
  });
  is('told is the rest bench, tick for tick, under the three shared rules', equal, 720);
  is('runs compared', n, 720);
})();

(function mechanics() {
  ['say', 'rest'].forEach(function (k) {
    var threw = false, o = {}; o[k] = 'mercy'; try { M.run(o); } catch (e) { threw = true; } ok('an unknown ' + k + ' throws', threw);
  });
  var gifts = true, words = true, bounded = true, spoke = true, doorHolds = true, copies = true, left = true, repeats = 0;
  M.SAYS.forEach(function (say) {
    [false, true].forEach(function (door) {
      [0, 0.5, 1].forEach(function (lost) {
        for (var seed = 1; seed <= 40; seed++) {
          var r = M.run({ say: say, door: door, lost: lost, seed: seed }, true), A = r.A, B = r.B;
          if (A.gave + B.gave !== A.rootedHere + A.rottedHere + A.turnedBack + B.rootedHere + B.rottedHere + B.turnedBack + r.cargoInFlight) gifts = false;
          if (r.seriesA.concat(r.seriesB).some(function (q) { return q < 0 || q > 0.95; })) bounded = false;
          var no = 0, gone = 0;
          r.events.forEach(function (e) { if (e.what === 'no') no++; if (e.what === 'lost') gone++; });
          if (no + gone !== A.copies + B.copies || gone !== A.copiesLost + B.copiesLost) words = false;
          if (say === 'never' && no + gone) spoke = false;
          if ((say === 'again' || say === 'anew') && A.noes + B.noes !== A.onClosed + B.onClosed) spoke = false;
          if (say === 'copies' && A.copies + B.copies !== 2 * (A.noes + B.noes)) copies = false;
          if (door && say !== 'told' && A.onClosed + B.onClosed !== A.turnedBack + B.turnedBack) doorHolds = false;
        }
      });
    });
  });
  // With every word arriving, whatever lands on a no already said had left before that word came in.
  for (var s = 1; s <= 300; s++) {
    var t = M.run({ say: 'again', lost: 0, seed: s }, true), first = { A: null, B: null }, until = { A: 0, B: 0 };
    t.events.forEach(function (e) {
      if (e.what !== 'no') return;
      if (e.tick >= until[e.who]) { first[e.who] = e.tick; until[e.who] = t.dates[e.who][e.tick]; return; }
      repeats++; if (!(e.tick - t.p.latency < first[e.who] + t.p.lag)) left = false;
    });
  }
  ok('every gift is rooted, rotted, turned back or still crossing', gifts);
  ok('every word is sent or lost, and counted', words);
  ok('readiness stays between 0 and 0.95', bounded);
  ok('silence says nothing; repeating answers every gift on closed ground', spoke);
  ok('two copies are two copies', copies);
  ok('a door turns back every gift that finds the ground closed', doorHolds);
  ok('there were repeats to check', repeats > 1000, repeats);
  ok('a gift that lands on a no already said had left before that word arrived', left);
  var same = true;
  for (s = 1; s <= 100; s++) ['once', 'anew'].forEach(function (say) {
    var x = M.run({ say: say, lost: 1, noPrice: 0, seed: s }, true), y = M.run({ say: 'never', seed: s }, true);
    if (JSON.stringify([x.seriesA, x.seriesB]) !== JSON.stringify([y.seriesA, y.seriesB])) same = false;
  });
  ok('with no price and every word lost, saying no is silence', same);
})();

(function once() {
  is('never said', E({ say: 'never' }).dead, 942);
  var want = { once: [28, 223, 438, 683, 942], again: [36, 65, 165, 307, 942], anew: [0, 22, 64, 152, 942] };
  Object.keys(want).forEach(function (say) {
    [0, 0.25, 0.5, 0.75, 1].forEach(function (lost, i) { is(say + ', lost ' + lost, E({ say: say, lost: lost }).dead, want[say][i]); });
  });
})();

(function later() {
  var ways = [[{ say: 'never' }, 942, 942, '0.0'], [{ say: 'once' }, 438, 451, '12.1'], [{ say: 'copies', copies: 2 }, 230, 450, '23.9'],
    [{ say: 'copies', copies: 4 }, 77, 465, '48.6'], [{ say: 'again' }, 165, 275, '40.1'], [{ say: 'anew' }, 64, 143, '28.4']];
  ways.forEach(function (w) {
    var l = JSON.stringify(w[0]);
    is(l + ' each copy alone', E(w[0]).dead, w[1]);
    is(l + ' in stretches of 24', E(Object.assign({ outage: 24 }, w[0])).dead, w[2]);
    is(l + ' words sent', f1(E(w[0]).copies), w[3]);
  });
  // The share lost really is the same half in stretches as copy by copy.
  [0, 24].forEach(function (outage) { var e = E({ say: 'once', outage: outage }); ok('about half are lost, outage ' + outage, Math.abs(e.copiesLost / e.copies - 0.5) < 0.02, e.copiesLost / e.copies); });
  var all = E({ say: 'once', lost: 0 });
  is('every word arrives: gifts on closed ground', f1(all.onClosed), '31.4');
  is('every word arrives: noes', f1(all.noes), '12.1');
  is('every word arrives: gifts met by a no already spoken', f1(all.onClosed - all.noes), '19.3');
})();

(function unheard() {
  is('nobody hears, giver keeps its own no', E({ say: 'once', lost: 1, rest: 'word' }).dead, 433);
  is('nobody hears, giver does not', E({ say: 'once', lost: 1 }).dead, 942);
  is('gauge, nothing said', E({ say: 'never', rest: 'gauge' }).dead, 410);
})();

(function door() {
  var rows = [[{}, 942, 962, 34, '46.1'], [{ door: true }, 0, 1000, 0, '0.0'], [{ rest: 'gauge' }, 410, 702, 235, '44.3'], [{ door: true, rest: 'gauge' }, 0, 0, 420, '53.8']];
  rows.forEach(function (w) {
    var e = E(Object.assign({ say: 'never' }, w[0])), l = JSON.stringify(w[0]);
    is(l + ' ended', e.dead, w[1]); is(l + ' drained', e.drained, w[2]); is(l + ' standing', e.standing, w[3]); is(l + ' rooted', f1(e.rooted), w[4]);
  });
  // The deadlock needs no luck: it is the same run in every field.
  var a = JSON.stringify(M.run({ say: 'never', door: true, seed: 1 }, true).seriesA), locked = true;
  for (var s = 2; s <= 1000; s++) { var r = M.run({ say: 'never', door: true, seed: s }, true); if (r.A.rootedHere + r.B.rootedHere || (s < 50 && JSON.stringify(r.seriesA) !== a)) locked = false; }
  ok('open hands and doors, no words: no gift roots in any field', locked);
  var low = 0.62 - 0.024 / (1 - Math.pow(0.988, 6)), end = JSON.parse(a).slice(-6);
  is('the lock, just after giving', low.toFixed(3), '0.277');
  is('the lock, just before giving', (low + 0.024).toFixed(3), '0.301');
  ok('the engine settles there', Math.abs(Math.min.apply(null, end) - low) < 1e-3, Math.min.apply(null, end));
  is('the floor', M.floorOf(M.DEFAULTS).toFixed(3), '0.423');
  is('door, gauge, anew with half lost: rooted', f1(E({ say: 'anew', door: true, rest: 'gauge' }).rooted), '59.7');
  is('door, gauge, both 0.18 high: drained', E({ say: 'never', door: true, rest: 'gauge', biasA: 0.18, biasB: 0.18 }).drained, 638);
})();

(function limits() {
  is('fifteen times the price', M.DEFAULTS.noPrice * 15, 0.03);
  is('dear words in stretches, anew', E({ say: 'anew', outage: 24, noPrice: 0.03 }).dead, 190);
  is('dear words in stretches, once', E({ say: 'once', outage: 24, noPrice: 0.03 }).dead, 484);
  is('stretches of 96, anew', E({ say: 'anew', outage: 96 }).dead, 385);
  is('stretches of 96, once', E({ say: 'once', outage: 96 }).dead, 458);
  is('48 ticks to cross, anew', E({ say: 'anew', lag: 48 }).dead, 440);
  is('48 ticks to cross, again', E({ say: 'again', lag: 48 }).dead, 783);
  is('48 ticks to cross, once', E({ say: 'once', lag: 48 }).dead, 790);
  var poor = E({ say: 'never', door: true, rest: 'gauge', fallowA: 0.45, fallowB: 0.45 });
  is('poor ground, door and rest: drained', poor.drained, 0); is('poor ground, door and rest: rooted', poor.rooted, 0);
  is('told: ended', E({ say: 'told' }).dead, 0); is('told: standing', E({ say: 'told' }).standing, 10);
  is('anew: standing', E({ say: 'anew' }).standing, 155); is('anew with a door: standing', E({ say: 'anew', door: true }).standing, 0);
})();

(function fresh() {
  [1001, 2001].forEach(function (k) {
    function d(o) { return E(o, k).dead; }
    var w = ' (fields from ' + k + ')';
    ok('copies help by their own luck' + w, d({ say: 'copies', copies: 4 }) < d({ say: 'copies', copies: 2 }) && d({ say: 'copies', copies: 2 }) < d({ say: 'once' }));
    ok('copies do not help in stretches' + w, Math.abs(d({ say: 'copies', copies: 4, outage: 24 }) - d({ say: 'once', outage: 24 })) < 25);
    ok('repeating helps in stretches, anew most' + w, d({ say: 'anew', outage: 24 }) < d({ say: 'again', outage: 24 }) && d({ say: 'again', outage: 24 }) < d({ say: 'once', outage: 24 }) - 100);
    ok('an unheard no holds its speaker' + w, d({ say: 'once', lost: 1, rest: 'word' }) < d({ say: 'once', lost: 1 }) - 400);
    var e = E({ say: 'never', door: true, rest: 'gauge' }, k);
    ok('door and rest: none drained, no words' + w, e.drained === 0 && e.rooted > 50);
  });
})();

if (bad.length) { console.error(bad.length + ' failed:\n  ' + bad.join('\n  ')); process.exit(1); }
console.log('heard bench: ' + pass + ' checks passed');
