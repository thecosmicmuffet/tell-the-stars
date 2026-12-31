/* The copies bench: node test.js
   Every simulated figure the page quotes is asserted here over the same 1,000
   fields, the copying-only rules against the arithmetic, and the main results
   again on 2,000 fresh fields. */
'use strict';
var M = require('./model.js');
var pass = 0, bad = [];
function ok(what, cond, got) { if (cond) pass++; else bad.push(what + (got === undefined ? '' : '  [got ' + got + ']')); }
function is(what, got, want) { ok(what + ' = ' + want, got === want, got); }
function pc(x) { return (100 * x).toFixed(1); }
var memo = {};
function E(o, first) { var k = JSON.stringify([o, first]); return memo[k] || (memo[k] = M.ensemble(o, 1000, first)); }

(function words() {
  is('letters', M.ORIGINAL.length, 24); is('alphabet', new Set(M.LETTERS).size, 22);
  is('the words, spelled back', M.WORDS.map(function (w) { return w.split('').map(function (c) { return M.FINAL[c] || c; }).join(''); }).join(''),
    M.ORIGINAL.map(function (i) { return M.LETTERS[i]; }).join(''));
  is('the five real pairs', [0, 2, 4, 6, 8].map(function (i) { return M.LETTERS[i] + M.LETTERS[i + 1]; }).join(' '), 'בכ דר הח וי גנ');
})();

(function mechanics() {
  var threw = false; try { M.run({ rule: 'mercy' }); } catch (e) { threw = true; } ok('an unknown rule throws', threw);
  var still = true, once = true, same = true, partner = true, reads = { apart: 0, turn: 50, first: 150, quiet: 150, scribe: 300, all: 600 }, counted = true, others = true;
  M.RULES.forEach(function (rule) {
    var z = M.run({ rule: rule, rate: 0 }); if (z.right !== 1 || z.agree !== 1 || z.slipped) still = false;
    for (var s = 1; s <= 40; s++) {
      var r = M.run({ rule: rule, seed: s }, true), a = M.run({ rule: rule, seed: s, alike: true }, true);
      if (r.read !== reads[rule]) counted = false;
      if (r.slipped !== M.run({ seed: s }).slipped) same = false;
      if (r.series.length !== 601 || JSON.stringify(r.series[600]) !== JSON.stringify(r.copies)) once = false;
      a.copies.forEach(function (c) { c.forEach(function (x, l) { if ((x >> 1) !== (M.ORIGINAL[l] >> 1)) partner = false; }); });
      if (rule === 'quiet' && JSON.stringify(r.copies.slice(1)) !== JSON.stringify(M.run({ seed: s }).copies.slice(1))) others = false;
    }
  });
  ok('with no slips every rule keeps every letter', still);
  ok('every rule sees the same slips', same); ok('the trace ends where the run ends', once);
  ok('look-alike slips stay inside their pair', partner); ok('copies read are counted', counted);
  ok('a shore that says nothing changes nobody else', others);
  function pick(a, own) { return M.commonest(a.map(function (x) { return [x]; }), 0, own); }
  is('three to one', pick([5, 7, 7, 7], 5), 7); is('two to one to one', pick([3, 7, 7, 9], 3), 7);
  is('a tie keeps your own', pick([5, 7, 5, 7], 7), 7); is('four ways, keep your own', pick([1, 2, 3, 4], 3), 3);
})();

(function descent() {
  is('one line of descent', pc(M.descent({})), '55.4');
  var k = 22, t = 1; for (var i = 0; i < 600; i++) t = t * 0.999 + (1 - t) * 0.001 / (k - 1);
  ok('the formula is the recurrence', Math.abs(t - M.descent({})) < 1e-12, t);
  [1, 1001, 2001].forEach(function (f) {
    ['apart', 'turn', 'first'].forEach(function (rule) {
      [false, true].forEach(function (alike) {
        var o = { rule: rule, alike: alike }, e = E(o, f);
        ok(rule + (alike ? ', look-alikes' : '') + ' from ' + f + ' is one line of descent', Math.abs(e.right - M.descent(o)) < 0.012, e.right);
      });
    });
  });
})();

(function table() {
  var want = { apart: ['55.2', '9.3', '0.0', '79.7', '95.9', 0], turn: ['55.2', '17.0', '0.0', '61.7', '90.9', 50], first: ['55.1', '100.0', '44.9', '55.1', '55.1', 150],
    quiet: ['63.7', '16.8', '0.0', '86.1', '96.3', 150], scribe: ['99.9', '100.0', '0.1', '99.9', '99.9', 300], all: ['99.9', '99.9', '0.1', '99.9', '99.9', 600] };
  M.RULES.forEach(function (r) {
    var e = E({ rule: r }), got = [pc(e.right), pc(e.agree), pc(e.fooled), pc(e.together), pc(e.held), Math.round(e.read)];
    ['right', 'agree', 'agree and wrong', 'together', 'held', 'read'].forEach(function (n, i) { is(r + ': ' + n, got[i], want[r][i]); });
  });
  var q = E({ rule: 'quiet' }).each.map(pc);
  is('one looks, says nothing: its own copy', q[0], '88.9'); is('and the others', q.slice(1).sort().join(' '), '55.1 55.3 55.4');
  is('right letters voted away, any slip', E({ rule: 'all' }).undone.toFixed(2), '0.02');
  is('right letters voted away, look-alikes', E({ rule: 'all', alike: true }).undone.toFixed(2), '0.53');
})();

(function later() {
  [[12, '99.9', '98.0'], [60, '99.0', '91.4'], [120, '97.2', '85.9'], [300, '89.9', '77.1'], [600, '79.7', '71.7']].forEach(function (w) {
    is('meeting every ' + w[0], pc(E({ rule: 'all', gap: w[0] }).right), w[1]);
    is('meeting every ' + w[0] + ', look-alikes', pc(E({ rule: 'all', gap: w[0], alike: true }).right), w[2]);
  });
})();

(function fresh() {
  [1001, 2001].forEach(function (k) {
    var w = ' (fields from ' + k + ')', a = E({}, k), f = E({ rule: 'first' }, k), s = E({ rule: 'scribe' }, k), q = E({ rule: 'quiet' }, k);
    ok('ragged copies read together beat matching ones' + w, a.together > f.together + 0.2);
    ok('first and scribe both match exactly' + w, f.agree > 0.9999 && s.agree > 0.9999);
    ok('and only one of them looked' + w, s.right > 0.99 && f.right < 0.6);
    ok('looking and saying nothing helps the one who looks' + w, q.each[0] > 0.85 && q.each[1] < 0.6);
  });
})();

if (bad.length) { console.error(bad.length + ' failed:\n  ' + bad.join('\n  ')); process.exit(1); }
console.log('copies bench: ' + pass + ' checks passed');
