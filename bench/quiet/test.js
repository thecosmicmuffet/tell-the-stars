/* The quiet bench: node test.js
   The rules worked out a second way, the arithmetic where there is some, and
   every simulated figure the page quotes, with the main ones on fresh stories. */
'use strict';
var M = require('./model.js');
var pass = 0, bad = [];
function ok(what, cond, got) { if (cond) pass++; else bad.push(what + (got === undefined ? '' : '  [got ' + got + ']')); }
function is(what, got, want) { ok(what + ' = ' + want, got === want, got); }
function near(what, got, want, by) { ok(what, Math.abs(got - want) < by, got); }
function pc(x) { return (100 * x).toFixed(1); }
var memo = {};
function E(o, from) { var k = JSON.stringify([o, from]); return memo[k] || (memo[k] = M.ensemble(o, M.STORIES, from)); }

(function mechanics() {
  var threw = false; try { M.run({ rule: 'mercy' }); } catch (e) { threw = true; } ok('an unknown rule throws', threw);
  var never = true, same = true, clear = true, shared = true, second = true, road = true, zero = true;
  for (var s = 1; s <= 300; s++) {
    [1, 2].forEach(function (roads) { [1, 20].forEach(function (burst) {
      var base = M.run({ seed: s, roads: roads, burst: burst, stray: 0.05 });
      M.RULES.forEach(function (rule) {
        var needed = 1 + s % 5, r = M.run({ seed: s, roads: roads, burst: burst, stray: 0.05, rule: rule, needed: needed });
        if (JSON.stringify(r.heard) !== JSON.stringify(base.heard)) same = false;
        for (var i = 0; i < M.PEOPLE; i++) {
          if (!r.there[i] && r.heard[i].some(Boolean)) never = false;
          // The same rule, from the picture alone: the silences before a first answer, on calls that qualify.
          var first = r.heard[i].indexOf(true), calls = [0, 1, 2, 3, 4, 5].filter(function (c) {
            if (first >= 0 && c > first || r.heard[i][c]) return false;
            var others = [0, 1, 2, 3, 4, 5, 6].filter(function (j) { return j !== i && r.heard[j][c] && (rule !== 'near' || roads === 1 || (i + j) % 2 === 0); });
            return rule === 'count' || others.length > 0;
          });
          if ((calls.length >= needed ? calls[needed - 1] : null) !== r.off[i]) second = false;
        }
      });
      var calm = M.run({ seed: s, roads: roads, burst: burst, loss: 0 });
      if (calm.heard.some(function (h, i) { return h.some(function (x) { return x !== calm.there[i]; }); })) clear = false;
    }); });
    // With one road and no stray losses, a call made in a storm reaches nobody.
    var q = M.run({ seed: s, there: 1 });
    for (var c = 0; c < M.CALLS; c++) if (q.sky[0][M.calledAt(c)] && q.heard.some(function (h) { return h[c]; })) shared = false;
    if (JSON.stringify(M.run({ seed: s, rule: 'near' }).off) !== JSON.stringify(M.run({ seed: s, rule: 'heard' }).off)) road = false;
    if (M.run({ seed: s, there: 0, rule: 'heard', needed: 1 }).off.some(function (o) { return o !== null; })) zero = false;
  }
  ok('nobody who has gone is heard', never); ok('the rule changes what the door thinks and not what it hears', same);
  ok('with nothing lost, everyone there is heard every time', clear); ok('a call made in a storm reaches nobody', shared);
  ok('each rule agrees with a second working', second); ok('on one road, near and heard are the same rule', road);
  ok('if everybody has gone, the rule that listens writes nobody off', zero);
})();

(function arithmetic() {
  var miss = 1 - 0.85 * 0.85;
  [1, 2, 3].forEach(function (k) { near('letters lost one by one, ' + k + ' silences', E({ burst: 1, needed: k }).wrong, Math.pow(miss, k), 0.006); });
  var bad = 0, n = 0; for (var s = 1; s <= 3000; s++) M.weather(M.normalize({ seed: s }), 0).forEach(function (x) { n++; if (x) bad++; });
  near('road time in storms', bad / n, 0.15, 0.01);
})();

(function tables() {
  var want = { 'count 1': '27.9 16.9 15.3 100.0 1.0', 'count 2': '7.7 9.1 8.0 100.0 2.0', 'count 3': '1.9 4.1 3.5 100.0 3.0', 'count 4': '0.5 2.1 1.7 100.0 4.0', 'count 5': '0.2 1.1 0.8 100.0 5.0',
    'heard 1': '26.5 1.6 0.0 97.7 1.3', 'heard 2': '7.1 0.0 0.0 96.0 2.4', 'heard 3': '1.7 0.0 0.0 92.8 3.4' };
  Object.keys(want).forEach(function (k) { var x = k.split(' '), a = E({ rule: x[0], needed: +x[1], burst: 1 }), b = E({ rule: x[0], needed: +x[1] });
    is(k, [pc(a.wrong), pc(b.wrong), pc(b.alone), pc(b.found), b.calls.toFixed(1)].join(' '), want[k]); });
  var road = { count: '17.5 9.2 100.0', heard: '14.1 7.1 97.7', near: '0.9 0.0 79.9' };
  M.RULES.forEach(function (r) { var a = E({ rule: r, needed: 1, roads: 2 }), b = E({ rule: r, needed: 2, roads: 2 }); is('two roads, ' + r, [pc(a.wrong), pc(b.wrong), pc(b.found)].join(' '), road[r]); });
  var few = { 0.1: '4.1 0.0 100.0 46.9', 0.2: '4.2 0.0 100.0 72.8', 0.5: '4.1 0.0 100.0 96.0', 0.9: '4.1 0.0 100.0 98.2' };
  Object.keys(few).forEach(function (t) { var a = E({ there: +t }), b = E({ there: +t, rule: 'heard', needed: 2 }); is('chance of being there ' + t, [pc(a.wrong), pc(b.wrong), pc(a.found), pc(b.found)].join(' '), few[t]); });
})();

(function prose() {
  var one = E({ burst: 1 }), storm = E({});
  is('wrong about, one by one', pc(one.swept), '29.2'); is('wrong about, in storms', pc(storm.swept), '87.4');
  is('whole list, in storms', storm.aloneCount, 138); is('whole list, one by one', one.aloneCount, 6);
  is('two silences with somebody heard', E({ rule: 'heard', needed: 2 }).wrongCount, 1); is('five silences', E({ needed: 5 }).wrongCount, 152);
  is('in fresh stories', [4001, 8001].map(function (k) { return E({ rule: 'heard', needed: 2 }, k).wrongCount; }).join(' '), '6 4');
  is('wrongly written off and heard later', pc(storm.back), '87.4');
  is('some letters also lost on their own', [2, 3].map(function (k) { return pc(E({ rule: 'heard', needed: k, stray: 0.05 }).wrong); }).join(' '), '1.2 0.1');
})();

(function fresh() {
  [4001, 8001].forEach(function (k) {
    var w = ' (stories from ' + k + ')', c = E({}, k), i = E({ burst: 1 }, k), h = E({ rule: 'heard', needed: 2 }, k);
    ok('storms are wrong about nearly everybody at once' + w, c.swept > 0.8 && i.swept < 0.35);
    ok('and write off the whole list far more often' + w, c.aloneCount > 10 * i.aloneCount);
    ok('two silences with somebody heard beat five without' + w, h.wrongCount < E({ needed: 5 }, k).wrongCount / 10 && h.calls < 3 && h.found > 0.94);
    ok('listening hardly helps when letters are lost one by one' + w, E({ rule: 'heard', needed: 2, burst: 1 }, k).wrong > 0.85 * E({ needed: 2, burst: 1 }, k).wrong);
    ok('nor when the one who was heard is on another road' + w, E({ rule: 'heard', needed: 2, roads: 2 }, k).wrong > 20 * E({ rule: 'near', needed: 2, roads: 2 }, k).wrong);
    near('most of those wrongly written off are heard later' + w, c.back, 0.87, 0.03);
  });
})();

if (bad.length) { console.error(bad.length + ' failed:\n  ' + bad.join('\n  ')); process.exit(1); }
console.log('quiet bench: ' + pass + ' checks passed');
