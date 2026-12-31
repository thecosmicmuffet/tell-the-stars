/* The set-down bench: node test.js
   Every simulated figure the page quotes is asserted here over the same 1,000
   fields, with parity to ricochet, its controls, and 2,000 fresh fields. */
'use strict';
var M = require('./model.js'), R = require('../ricochet/model.js');
var pass = 0, bad = [];
function ok(what, cond, got) { if (cond) pass++; else bad.push(what + (got === undefined ? '' : '  [got ' + got + ']')); }
function is(what, got, want) { ok(what + ' = ' + want, got === want, got); }
function f1(x) { return x.toFixed(1); }
function f2(x) { return x.toFixed(2); }
var memo = {};
function E(o, first) { var k = JSON.stringify([o, first]); return memo[k] || (memo[k] = M.ensemble(o, 1000, first)); }
function first(rule, k) { return [0, 1, 2, 3].map(function (i) { return i < (k || 1) ? rule : 'on'; }); }
function stores(e) { return e.tails.map(f2).join(' '); }

(function parity() {
  [['on', 'chain'], ['down', 'stop']].forEach(function (q) {
    var n = 0, equal = 0;
    [{}, { start: 0.55 }, { stopAt: 300, ticks: 1200 }, { shores: 5 }, { shores: 3, every: 24 }].forEach(function (c) {
      for (var seed = 1; seed <= 40; seed++) {
        var o = Object.assign({}, c, { seed: seed }), p = M.normalize(o), a = M.run(Object.assign({ rules: q[0] }, o), true);
        var b = R.runWorld(q[1], { seed: seed, starts: M.starts(p), shores: p.shores, hopLimit: -1, ticks: p.ticks, stopOffersAt: p.stopAt, offerEvery: p.every }, true);
        n++;
        if (JSON.stringify(a.series) === JSON.stringify(b.series.map(function (x) { return x.stores; })) &&
          JSON.stringify(a.moving) === JSON.stringify(b.series.map(function (x) { return x.inFlight; }))) equal++;
      }
    });
    is(q[0] + ' is ricochet’s ' + q[1] + ', tick for tick', equal, 200); is('runs compared', n, 200);
  });
})();

(function mechanics() {
  var threw = false; try { M.run({ rules: 'mercy' }); } catch (e) { threw = true; } ok('an unknown rule throws', threw);
  var conserved = true, bounded = true, wordOnly = true, home = true, waits = 0, apart = {};
  var rings = M.RULES.concat(M.RULES.map(function (r) { return first(r); }), [['down', 'round', 'empty', 'word']]);
  rings.forEach(function (rules) {
    [{}, { start: 0.55 }, { price: 0.01 }, { stopAt: 300 }].forEach(function (c) {
      for (var seed = 1; seed <= 40; seed++) {
        var r = M.run(Object.assign({ rules: rules, seed: seed }, c), true), t = { gave: 0, end: 0, held: 0, sent: 0, came: 0 };
        r.shores.forEach(function (s) {
          t.gave += s.gave; t.end += s.rootedHere + s.rottedHere + s.setDown + s.fell + s.cameHome; t.held += s.held; t.sent += s.sentHome; t.came += s.cameHome;
          if (s.refused !== s.setDown + s.fell + s.passed + s.sentHome) conserved = false;
          if (s.rule === 'down' && s.passed + s.sentHome) home = false;
        });
        if (t.gave !== t.end + r.inMotion) conserved = false;
        if (r.series.some(function (q) { return q.some(function (x) { return x < 0 || x > 0.95; }); })) bounded = false;
        if (r.p.rules.indexOf('word') === -1 && t.held) wordOnly = false;
        if (r.p.rules.indexOf('word') !== -1) waits += t.held;
        if (t.came > t.sent) home = false;
      }
    });
  });
  ok('every gift is rooted, rotted, set down, fallen, home or still moving', conserved);
  ok('stores stay between 0 and 0.95', bounded);
  ok('only a date makes a giver wait', wordOnly && waits > 0);
  ok('nothing comes home that was not sent, and a shore that sets down never carries', home);
  for (var s = 1; s <= 200; s++) apart[JSON.stringify(M.starts(M.normalize({ seed: s })))] = 1;
  is('the fields really are different fields', Object.keys(apart).length, 200);
  ok('the shores start within 0.08 of 0.34', Object.keys(apart).every(function (k) { return JSON.parse(k).every(function (x) { return Math.abs(x - 0.34) <= 0.08; }); }));
})();

(function ending() {
  var stop = { stopAt: 300, ticks: 2000 };
  function S(rules) { return E(Object.assign({ rules: rules }, stop)); }
  is('giving stops, all pass on: still moving at 2,000', S('on').moving, 994);
  is('giving stops, one sets down', S(first('down')).moving, 0);
  is('giving stops, all wait for it to come back', S('round').moving, 0);
  is('giving stops, one waits for it to come back', S(first('round')).moving, 0);
})();

(function goingOn() {
  var one = E({ rules: first('down') }), all = E({ rules: 'down' });
  is('one sets down: near nothing', one.near, 1000);
  is('one sets down: stores', stores(one), '0.73 0.29 0.13 0.03');
  is('one sets down: rooted', f1(one.rooted), '74.6');
  ok('nearly every rooted gift is at that shore', one.rootedAt[0] / one.rooted > 0.99, one.rootedAt[0] / one.rooted);
  ok('the last shore before it carries for three', one.carriedAt[0] === 0 && one.carriedAt[1] < one.carriedAt[2] && one.carriedAt[2] < one.carriedAt[3]);
  is('nobody sets down: stores', stores(E({ rules: 'on' })), '0.03 0.03 0.03 0.03');
  is('two', stores(E({ rules: first('down', 2) })), '0.73 0.64 0.29 0.13'); is('two: rooted', f1(E({ rules: first('down', 2) }).rooted), '73.5');
  is('three', stores(E({ rules: first('down', 3) })), '0.70 0.64 0.64 0.29'); is('three: rooted', f1(E({ rules: first('down', 3) }).rooted), '65.3');
  is('all four', stores(all), '0.65 0.64 0.64 0.63'); is('all four: rooted', f1(all.rooted), '57.2'); is('all four: near nothing', all.near, 0);
})();

(function price() {
  var want = [[0, 113, '0.64', '57.2'], [0.002, 137, '0.59', '43.8'], [0.003, 251, '0.58', '35.1'], [0.004, 0, '0.43', '0.3'], [0.012, 0, '0.37', '0.3'], [0.024, 1000, '0.29', '0.3']];
  want.forEach(function (w) {
    var e = E({ rules: 'down', price: w[0] });
    is('price ' + w[0] + ': drained', e.drained, w[1]);
    is('price ' + w[0] + ': mean store', f2(e.tails.reduce(function (a, b) { return a + b; }) / 4), w[2]);
    is('price ' + w[0] + ': rooted', f1(e.rooted), w[3]);
  });
  var d = M.DEFAULTS, floor = M.floorOf(d), mend = (d.fallow - floor) * (1 - Math.pow(1 - d.fallowRate, d.every));
  is('what a shore at the floor mends in a round', mend.toFixed(4), '0.0266');
  is('what a gift costs to carry', (d.draw * d.mass).toFixed(3), '0.024');
  is('0.004 is a sixth of it', (0.004 / (d.draw * d.mass)).toFixed(4), (1 / 6).toFixed(4));
})();

(function rules() {
  var want = { on: [1000, 1000, '1.2', 645, 992, '133.1'], down: [0, 113, '57.2', 0, 118, '93.5'], round: [384, 1000, '1.2', 570, 992, '133.1'],
    empty: [0, 1000, '0.3', 0, 992, '58.4'], word: [0, 89, '64.8', 0, 85, '88.7'] };
  M.RULES.forEach(function (r) {
    var a = E({ rules: r }), b = E({ rules: r, start: 0.55 });
    [a.near, a.drained, f1(a.rooted), b.near, b.drained, f1(b.rooted)].forEach(function (x, i) { is(r + ' column ' + (i + 1), x, want[r][i]); });
  });
  is('home with a date: given', f1(E({ rules: 'word' }).gave), '135.6');
  is('set down: given', f1(E({ rules: 'down' }).gave), '200.0');
  is('one sends word: stores', stores(E({ rules: first('word') })), '0.37 0.54 0.58 0.71');
})();

(function fresh() {
  [1001, 2001].forEach(function (k) {
    var w = ' (fields from ' + k + ')';
    function at(o) { return E(o, k); }
    ok('passing on circles without giving' + w, at({ rules: 'on', stopAt: 300, ticks: 2000 }).moving > 950);
    is('one is enough to end it' + w, at({ rules: first('down'), stopAt: 300, ticks: 2000 }).moving, 0);
    ok('one is not enough while giving goes on' + w, at({ rules: first('down') }).near > 980);
    ok('home with a date roots most, then setting down' + w, at({ rules: 'word' }).rooted > at({ rules: 'down' }).rooted + 2 && at({ rules: 'down' }).rooted > at({ rules: 'round' }).rooted + 40);
    is('home with no word drains every ring' + w, at({ rules: 'empty' }).drained, 1000);
    ok('the edge between 0.003 and 0.004' + w, at({ rules: 'down', price: 0.003 }).rooted > 30 && at({ rules: 'down', price: 0.004 }).rooted < 1);
  });
})();

if (bad.length) { console.error(bad.length + ' failed:\n  ' + bad.join('\n  ')); process.exit(1); }
console.log('set-down bench: ' + pass + ' checks passed');
