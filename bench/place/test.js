/* The place bench: node test.js
   The two copies, the way one is laid beside the other, each way of pointing
   against a second way of working it out, and every figure the page quotes about
   the song. */
'use strict';
var M = require('./model.js'), H = M.HOME, N = H.text.length;
var pass = 0, bad = [];
function ok(what, cond, got) { if (cond) pass++; else bad.push(what + (got === undefined ? '' : '  [got ' + got + ']')); }
function is(what, got, want) { ok(what + ' = ' + want, got === want, got); }
function pc(x) { return (100 * x).toFixed(1); }
var memo = {};
function E(o, first) { var k = JSON.stringify([o, first]); return memo[k] || (memo[k] = M.ensemble(o, M.ORDERS, first)); }
function letters(s) { return s.replace(/[ |]/g, ''); }

(function copies() {
  is('verses in Samuel', M.SAMUEL.length, 51); is('verses in the Psalm', M.PSALM.length, 51);
  is('letters in Samuel', N, 1549); is('letters in the Psalm', letters(M.PSALM.join('')).length, 1615);
  ok('only the 22 letters', (M.SAMUEL.join('') + M.PSALM.join('')).replace(/ /g, '').split('').every(function (c) { return M.ALEFBET.indexOf(c) >= 0; }));
  is('the pieces spell Samuel', M.PIECES.map(function (p) { return p.a; }).join(''), M.SAMUEL.join('|'));
  is('and the Psalm', M.PIECES.map(function (p) { return p.b; }).join(''), M.PSALM.join('|'));
  is('differences', M.CHANGES, 165);
  var small = M.PIECES.filter(function (p) { return !p.same && /^[אהוי]$/.test(p.a + p.b); });
  is('one quiet letter in or out', small.length, 59);
  is('and it is a vav', small.filter(function (p) { return p.a + p.b === 'ו'; }).length, 41);
  is('letter 385', H.text[384], 'ר'); is('in verse', H.verse[384] + 1, 11);
  ok('Samuel has he was seen, the Psalm he flew', M.SAMUEL[10].indexOf('וירא') > 0 && M.PSALM[10] === M.SAMUEL[10].replace('וירא', 'וידא'));
})();

(function arriving() {
  is('no changes leave Samuel', M.arrive({ changes: 0 }).marks, M.SAMUEL.join('|'));
  is('all of them make the Psalm', M.arrive({}).marks, M.PSALM.join('|'));
  is('in any order', M.arrive({ seed: 77 }).marks, M.PSALM.join('|'));
  var kept = true, rising = true, count = true;
  for (var s = 1; s <= 25; s++) {
    var L = M.arrive({ changes: s * 6, seed: s }), last = -1;
    if (L.where.length !== N) count = false;
    L.where.forEach(function (x, i) { if (x < 0) return; if (L.text[x] !== H.text[i]) kept = false; if (x <= last) rising = false; last = x; });
  }
  ok('a letter that is still there is the same letter', kept); ok('and the letters keep their order', rising); ok('every letter is accounted for', count);
})();

// Work each way out again from the marked text, without the engine's own search.
(function ways() {
  var same = { count: true, letter: true, verse: true, near: true, both: true };
  for (var s = 1; s <= 6; s++) {
    var L = M.arrive({ changes: s * 25, seed: s }), t = letters(L.marks), v = L.marks.split('|').map(letters), h = M.SAMUEL.map(letters), i = 0;
    h.forEach(function (row, a) {
      for (var b = 0; b < row.length; b++, i++) {
        var c = row[b], near = [], from = Math.max(0, i - 3), g = H.text.slice(from, i + 4);
        for (var k = t.indexOf(g); k >= 0; k = t.indexOf(g, k + 1)) near.push(k + i - from);
        var best = near.slice().sort(function (x, y) { return Math.abs(x - i) - Math.abs(y - i) || x - y; })[0];
        var before = v.slice(0, a).join('').length;
        var want = { count: i < t.length ? i : -1, letter: t[i] === c ? i : -1, verse: v[a] && v[a][b] === c ? before + b : -1, near: near.length === 1 ? near[0] : -1, both: near.length ? best : -1 };
        for (var w in want) if (M.send(L, i, w, 3).at !== want[w]) same[w] = false;
      }
    });
  }
  M.WAYS.forEach(function (w) { ok(w + ' agrees with a second working', same[w]); });
})();

(function tables() {
  var right = { 0: '100.0 100.0 100.0 97.7 100.0', 1: '59.6 59.6 97.9 97.3 99.6', 5: '28.0 28.0 90.3 95.9 98.1', 20: '7.9 7.9 64.9 90.7 92.7', 50: '3.0 3.0 38.7 81.3 83.0', 165: '0.0 0.0 41.8 54.4 55.6' };
  var wrong = { 0: '0.0 0.0 0.0 0.0 0.0', 1: '40.4 1.9 0.1 0.0 0.0', 5: '71.9 4.7 0.6 0.0 0.0', 20: '92.0 7.1 2.3 0.1 0.2', 50: '96.9 7.7 4.3 0.3 0.4', 165: '100.0 7.0 4.0 0.6 1.1' };
  Object.keys(right).forEach(function (c) {
    var e = E({ changes: Number(c) });
    is('arrive after ' + c, M.WAYS.map(function (w) { return pc(e[w].right); }).join(' '), right[c]);
    is('land wrong after ' + c, M.WAYS.map(function (w) { return pc(e[w].wrong); }).join(' '), wrong[c]);
    ok('shares add up after ' + c, M.WAYS.every(function (w) { return Math.abs(e[w].right + e[w].wrong + e[w].back - 1) < 1e-9; }));
  });
  is('after one change, each is tried once', E({ changes: 1 }).orders, 165);
  ok('in the end no number is right', E({}).count.right === 0);
  is('neighbours that turn up more than once', pc(E({ changes: 0 }).near.many), '2.3');
  [[1, '72.0 17.6 10.4'], [2, '66.1 3.4 30.5'], [3, '55.6 1.1 43.3'], [4, '46.5 0.6 52.9'], [6, '33.1 0.3 66.6'], [8, '23.4 0.1 76.5']].forEach(function (r) {
    var e = E({ reach: r[0] }).both; is('reach ' + r[0], [e.right, e.wrong, e.back].map(pc).join(' '), r[1]);
  });
})();

(function check() {
  var z = E({ changes: 0 }).checks, e = E({ changes: 1 }).checks;
  ok('nothing goes off when nothing has changed', z.blocks === 0 && z.verses === 0);
  is('blocks of four that go off after one change', pc(e.blocks), '38.2');
  is('verses that go off', pc(e.verses), '3.0'); is('out of 51', (e.verses * 51).toFixed(1), '1.5');
})();

(function limits() {
  var L = M.arrive({}), wrong = 0, there = 0, gone = 0;
  for (var i = 0; i < N; i++) { var r = M.send(L, i, 'both', 3); if (r.at >= 0 && r.at !== L.where[i]) { wrong++; if (L.verse[r.at] === 44) there++; } if (L.where[i] < 0) gone++; }
  is('neighbours and number land wrongly', wrong, 19); is('in verse 45', there, 14);
  is('a word about a lost letter, by bare number', M.tally(L, 'count', 3).astray, gone);
})();

(function fresh() {
  [1001, 2001].forEach(function (k) {
    [5, 20, 50].forEach(function (c) {
      var a = E({ changes: c }), b = E({ changes: c }, k), w = ' after ' + c + ' (orders from ' + k + ')';
      ok('the same picture' + w, M.WAYS.every(function (x) { return Math.abs(a[x].right - b[x].right) < 0.035; }));
      ok('neighbours outlast verses, and verses outlast numbers' + w, b.near.right > b.verse.right && b.verse.right > b.count.right + 0.3);
      ok('one expected letter catches most wrong landings' + w, b.letter.wrong < b.count.wrong / 10);
    });
  });
})();

if (bad.length) { console.error(bad.length + ' failed:\n  ' + bad.join('\n  ')); process.exit(1); }
console.log('place bench: ' + pass + ' checks passed');
