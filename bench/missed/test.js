/* The missed bench: node test.js
   The rules one story at a time, the arithmetic where there is some, and every
   simulated figure the page quotes, again on fresh stories. */
'use strict';
var M = require('./model.js');
var pass = 0, bad = [];
function ok(what, cond, got) { if (cond) pass++; else bad.push(what + (got === undefined ? '' : '  [got ' + got + ']')); }
function is(what, got, want) { ok(what + ' = ' + want, got === want, got); }
function pc(x) { return (100 * Math.max(0, x)).toFixed(1); }
function near(what, got, want, by) { ok(what, Math.abs(got - want) < by, got); }
var memo = {};
function E(o, first) { var k = JSON.stringify([o, first]); return memo[k] || (memo[k] = M.ensemble(o, M.FIELDS, first)); }
function each(f) { M.ASKS.forEach(function (a) { M.WRITTEN.forEach(function (w) { M.STORIES.forEach(function (s) { f(a, w, s); }); }); }); }

(function rules() {
  ['asks', 'written', 'story'].forEach(function (k) { var o = {}, threw = false; o[k] = 'mercy'; try { M.run(o); } catch (e) { threw = true; } ok('an unknown ' + k + ' throws', threw); });
  var truth = true, sameFirst = true, noNo = true, clear = true, quiet = true, stops = true, told = true, lateAsk = true, knows = true;
  each(function (a, w, s) {
    for (var seed = 1; seed <= 60; seed++) {
      var r = M.run({ asks: a, written: w, story: s, seed: seed }, true), n = M.run({ written: w, story: s, seed: seed }, true), z = M.run({ asks: a, written: w, story: s, seed: seed, loss: 0 }, true);
      if (r.settled && r.settled !== (s === 'signs' ? 'yes' : 'no')) truth = false;
      if (s === 'nothing' && r.settled) truth = false;
      // The first letter each person sends has the same fate under every rule. At set times an ask may come before the second has decided.
      ['first', 'second'].forEach(function (who) {
        var x = r.post.filter(function (m) { return m.from === who; })[0], y = n.post.filter(function (m) { return m.from === who; })[0];
        if (a !== 'times' && y && (x.lost !== y.lost || x.comes !== y.comes)) sameFirst = false;
      });
      if (w === 'yes' && r.post.some(function (m) { return m.says === 'no' || m.says === 'nothing'; })) noNo = false;
      if (s === 'signs' && !(z.learned <= z.decidesAt + M.ROAD_MAX)) clear = false;
      if (s === 'declines' && w === 'either' && z.settled !== 'no') clear = false;
      if (s === 'nothing' && a !== 'times' && r.post.length) quiet = false;
      if (r.settled && r.post.some(function (m) { return m.says === 'ask' && m.sent > r.learned; })) stops = false;
      if (a === 'door' && r.post.some(function (m) { return m.says === 'ask' && (r.door.since === null || m.sent <= r.door.since); })) told = false;
      if (r.post.some(function (m) { return m.comes - m.sent < 1 || m.comes - m.sent > M.ROAD_MAX; })) lateAsk = false;
      if (r.holds === 'answer' !== (r.settled !== null)) knows = false;
    }
  });
  ok('the door never believes something untrue', truth); ok('a first letter has the same fate under every rule', sameFirst);
  ok('where only a yes is written, no no is written', noNo); ok('with nothing lost the door hears in time', clear);
  ok('with nothing afoot nobody writes unless asked', quiet); ok('asking stops when the door knows', stops);
  ok('the door asks only after it has heard', told); ok('every road takes one to seven ticks', lateAsk); ok('it holds an answer when it is settled', knows);
})();

(function arithmetic() {
  [0.05, 0.15, 0.3, 0.5].forEach(function (p) {
    var n = E({ loss: p }), d = E({ asks: 'door', loss: p });
    near('nobody asks, loss ' + p, 1 - n.answer, 1 - (1 - p) * (1 - p), 0.02);
    near('both first letters lost, loss ' + p, d.none, p * p, 0.015);
    near('a refusal nobody asks about, loss ' + p, 1 - E({ story: 'declines', written: 'either', loss: p }).answer, p, 0.02);
  });
  var y = M.silence('yes', 0), L = 0.15;
  near('a silence before anyone has asked', y.share, L / (1 + L), 0.01);
})();

(function table() {
  // moves never heard of, ticks late, refusals never heard of, letters in each story
  var want = { 'nobody yes': '27.8 25.6 100.0 2.0 1.0 0.0', 'nobody either': '27.8 25.6 14.6 2.0 2.0 0.0', 'door yes': '2.2 12.8 100.0 2.7 5.2 0.0', 'door either': '2.2 12.8 2.2 2.7 2.3 0.0',
    'times yes': '0.0 8.7 100.0 3.3 7.5 12.0', 'times either': '0.0 8.7 0.0 3.3 3.0 20.5', 'writer yes': '0.0 8.6 100.0 5.1 2.5 0.0', 'writer either': '0.0 8.6 0.0 5.1 5.1 0.0' };
  M.ASKS.forEach(function (a) { M.WRITTEN.forEach(function (w) {
    var s = E({ asks: a, written: w }), d = E({ asks: a, written: w, story: 'declines' }), q = E({ asks: a, written: w, story: 'nothing' });
    is(a + ', ' + w, [pc(1 - s.answer), s.late.toFixed(1), pc(1 - d.answer), s.letters.toFixed(1), d.letters.toFixed(1), q.letters.toFixed(1)].join(' '), want[a + ' ' + w]);
    if (w === 'yes') ok(a + ': an unwritten no is never heard', d.answer === 0);
  }); });
  var d = E({ asks: 'door' }); ok('nearly all that the door misses is what it never heard of', d.none > 0.9 * (1 - d.answer), d.none);
  is('silence, only a yes', [0, 1, 2, 3].map(function (k) { return pc(M.silence('yes', k).share); }).join(' '), '12.9 4.1 1.3 0.3');
  ok('silence, either answer, is exactly half', [0, 1, 2, 3].every(function (k) { var s = M.silence('either', k); return s.silent > 0 && s.signed * 2 === s.silent; }));
  var road = { 0.05: '9.4 0.3 0.0 0.0', 0.15: '27.8 2.2 0.0 0.0', 0.3: '50.7 11.3 1.7 0.2', 0.5: '75.5 39.9 22.9 3.7' };
  Object.keys(road).forEach(function (p) { is('loss ' + p, M.ASKS.map(function (a) { return pc(1 - E({ asks: a, written: 'either', loss: Number(p) }).answer); }).join(' '), road[p]); });
})();

(function fresh() {
  [2001, 4001].forEach(function (k) {
    var w = ' (stories from ' + k + ')', m = function (a, s) { return 1 - E({ asks: a, written: 'either', story: s || 'signs' }, k).answer; };
    near('nobody' + w, m('nobody'), 0.2775, 0.02); near('the door, once it has heard' + w, m('door'), 0.0225, 0.01);
    ok('set times and writers reach the rest' + w, m('times') < 0.003 && m('writer') < 0.003);
    ok('and refusals' + w, m('times', 'declines') < 0.003 && m('writer', 'declines') < 0.003);
    ok('a silence is still half and half' + w, M.silence('either', 1, M.FIELDS, k).share === 0.5);
    near('and still a fair guess where a no is not written' + w, M.silence('yes', 0, M.FIELDS, k).share, 0.13, 0.01);
  });
})();

if (bad.length) { console.error(bad.length + ' failed:\n  ' + bad.join('\n  ')); process.exit(1); }
console.log('missed bench: ' + pass + ' checks passed');
