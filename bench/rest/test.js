/* The rest bench: node test.js
   Every simulated figure the page quotes is asserted here over the same 1,000
   fields, with the parity and the arithmetic it claims. */
'use strict';
var M = require('./model.js'), D = require('../dispute/model.js'), P = require('../portage/model.js');
var pass = 0, bad = [];
function ok(what, cond, got) { if (cond) pass++; else bad.push(what + (got === undefined ? '' : '  [got ' + got + ']')); }
function is(what, got, want) { ok(what + ' = ' + want, got === want, got); }
function f1(x) { return x.toFixed(1); }
var memo = {};
function E(rule, c) { var k = rule + c; return memo[k] || (memo[k] = M.ensemble(rule, M.CASES[c].set)); }
function same(a, b) { return JSON.stringify([a.seriesA, a.seriesB]) === JSON.stringify([b.seriesA, b.seriesB]); }

(function parity() {
  var n = 0, equal = 0;
  Object.keys(P.PRESETS).forEach(function (k) {
    P.SEEDS.forEach(function (seed) {
      var o = Object.assign({}, P.PRESETS[k], { seed: seed });
      n++; if (same(M.run('open', o, true), D.run('voiced', o))) equal++;
    });
  });
  is('open hand is dispute’s voiced world, tick for tick', equal, 96);
  is('canonical runs compared', n, 96);
})();

(function mechanics() {
  var threw = false; try { M.run('mercy'); } catch (e) { threw = true; }
  ok('an unknown rule throws', threw);
  var conserved = true, bounded = true, openNeverRests = true, credit = true, wordKept = true, gaugeKept = true, never = true;
  M.RULES.forEach(function (rule) {
    Object.keys(M.CASES).forEach(function (c) {
      for (var seed = 1; seed <= 60; seed++) {
        var r = M.run(rule, Object.assign({}, M.CASES[c].set, { seed: seed }), true);
        if (r.A.gave + r.B.gave !== r.A.rootedHere + r.A.rottedHere + r.B.rootedHere + r.B.rottedHere + r.inflight) conserved = false;
        if (r.seriesA.concat(r.seriesB).some(function (q) { return q < 0 || q > 0.95; })) bounded = false;
        if (rule === 'open' && r.A.rested + r.B.rested) openNeverRests = false;
        if (r.p.everyB === 0 && r.B.gave) never = false;
        var ahead = 0, reach = 0, wait = { A: 0, B: 0 };
        r.events.forEach(function (e) {
          if (e.what === 'gift') {
            ahead += e.who === 'A' ? 1 : -1; reach = Math.max(reach, Math.abs(ahead));
            var q = (e.who === 'A' ? r.seriesA : r.seriesB)[e.tick - 1] + 0.024;
            if (rule === 'gauge' && e.tick > 1 && q + (e.who === 'A' ? r.p.biasA : r.p.biasB) < r.floor - 1e-9) gaugeKept = false;
            // A shore whose own no still stands must not have given.
            if (rule === 'word' && e.tick < wait[e.who]) wordKept = false;
          }
          if (e.what === 'no') wait[e.who] = e.until;
        });
        if (rule === 'ledger' && reach > r.p.credit) credit = false;
      }
    });
  });
  ok('every gift is rooted, rotted or still crossing', conserved);
  ok('readiness stays between 0 and 0.95', bounded);
  ok('an open hand never rests', openNeverRests);
  ok('the ledger never lets anyone get more than the credit ahead', credit);
  ok('by the gauge, nobody gives while reading below the floor', gaugeKept);
  ok('by the word, nobody gives while a no of theirs is standing', wordKept);
  ok('a shore that can’t give never does', never);
  var all = true, none = true;
  for (var s = 1; s <= 200; s++) {
    if (!same(M.run('release', { release: 12, seed: s }, true), M.run('open', { seed: s }, true))) all = false;
    if (!same(M.run('release', { release: 601, seed: s }, true), M.run('ledger', { seed: s }, true))) none = false;
  }
  ok('accounts cleared faster than they can be run up: the open hand', all);
  ok('accounts never cleared: the ledger', none);
})();

(function equals() {
  is('open hand: drained', E('open', 'equals').drained, 959);
  is('gauge: drained', E('gauge', 'equals').drained, 67);
  is('word: drained', E('word', 'equals').drained, 66);
  is('ledger: drained', E('ledger', 'equals').drained, 123);
  is('release: drained', E('release', 'equals').drained, 250);
  is('open hand: rooted', f1(E('open', 'equals').rooted), '76.4');
  ['gauge', 'word', 'ledger'].forEach(function (r) { ok(r + ': rooted about 71', Math.abs(E(r, 'equals').rooted - 71) < 1, E(r, 'equals').rooted); });
  ok('release drains the most of the four between equals',
    ['gauge', 'word', 'ledger'].every(function (r) { return E(r, 'equals').drained < E('release', 'equals').drained; }));
  // The split counts from the end-of-round review of the dispute bench. The
  // gauge is portage's spare world with its keepers taken out.
  function splits(run) { var n = 0; for (var s = 1; s <= 1000; s++) if (Math.abs(run(s)) > 0.4) n++; return n; }
  function gap(rule) { return splits(function (s) { var r = M.run(rule, { seed: s }); return r.A.tail - r.B.tail; }); }
  is('open hand: splits', gap('open'), 935);
  is('gauge: splits', gap('gauge'), 288);
  is('word: splits', gap('word'), 296);
  is('portage’s spare world, keepers included: splits', splits(function (s) {
    var r = P.run('spare', Object.assign({}, P.PRESETS.honestpair, { seed: s })); return r.tailA - r.tailB; }), 790);
})();

(function cannot() {
  var alike = true;
  for (var s = 1; s <= 1000; s++) {
    var a = M.run('word', { everyB: 0, seed: s }, true), b = M.run('open', { everyB: 0, seed: s }, true);
    if (!same(a, b) || a.A.noes) alike = false;
  }
  ok('nobody asks A anything, so its word is an open hand in every field', alike);
  is('word: A drained', E('word', 'cannot').drainedA, 900);
  is('gauge: A drained', E('gauge', 'cannot').drainedA, 0);
  is('gauge: rooted in B', f1(E('gauge', 'cannot').rootedB), '43.2');
  is('ledger: both standing', E('ledger', 'cannot').standing, 1000);
  is('ledger: rooted in B', f1(E('ledger', 'cannot').rootedB), '2.1');
  is('ledger: gifts sent', E('ledger', 'cannot').gaveA, 4);
  is('release: A drained', E('release', 'cannot').drainedA, 0);
  is('release: rooted in B', f1(E('release', 'cannot').rootedB), '28.1');
  ok('no other rule and case stands every field', M.RULES.every(function (r) {
    return Object.keys(M.CASES).every(function (c) {
      return (r === 'ledger' && (c === 'cannot' || c === 'misread')) || E(r, c).standing < 1000; }); }));
})();

(function theGauge() {
  is('a shore that gives and gets nothing settles at', M.drainedLevel({}).toFixed(3), '0.301');
  var q = 0.9; for (var t = 1; t <= 3000; t++) { q += (0.62 - q) * 0.012; if (t % 6 === 0) { if (t === 3000) break; q -= 0.024; } }
  ok('and stepping the ground agrees', Math.abs(q - M.drainedLevel({})) < 1e-9, q);
  is('the flattery that disables a gauge', M.gaugeLimit({}).toFixed(3), '0.123');
  var stops = 0, silent = true;
  for (var s = 1; s <= 1000; s++) {
    if (M.run('gauge', { everyB: 0, biasA: 0.11, ticks: 1200, seed: s }).A.rested) stops++;
    if (M.run('gauge', { everyB: 0, biasA: 0.123, seed: s }).A.rested) silent = false;
  }
  ok('flattered by 0.123 it never rests once', silent);
  ok('flattered by 0.11 it still does, in most fields', stops > 500, stops);
  is('misread, gauge: A drained', E('gauge', 'misread').drainedA, 900);
  ['ledger', 'release'].forEach(function (r) {
    is(r + ' does not depend on the gauge', JSON.stringify(E(r, 'misread')), JSON.stringify(E(r, 'cannot'))); });
})();

(function lean() {
  is('release: B drained', E('release', 'lean').drainedB, 963);
  is('open hand: B drained', E('open', 'lean').drainedB, 977);
  is('word: drained', E('word', 'lean').drained, 0);
  is('word: nothing roots in B', E('word', 'lean').rootedB, 0);
  is('release: nothing roots in B', E('release', 'lean').rootedB, 0);
  is('release: and A is full', E('release', 'lean').medianA.toFixed(2), '0.91');
  // Not one lucky set of fields.
  var word = 0, release = 0;
  for (var s = 1001; s <= 2000; s++) {
    if (M.run('word', { fallowB: 0.45, seed: s }).B.tail < 0.35) word++;
    if (M.run('release', { fallowB: 0.45, seed: s }).B.tail < 0.35) release++;
  }
  is('fresh fields, word: B drained', word, 0);
  ok('fresh fields, release: B drained in most', release > 900, release);
})();

if (bad.length) { console.error('bench/rest/test.js: ' + bad.length + ' failed\n  ' + bad.join('\n  ')); process.exit(1); }
console.log('bench/rest/test.js: all ' + pass + ' assertions passed.');
