/* The word bench: node test.js
   Every simulated figure the page quotes is asserted here, over the same 1,000
   fields, plus the arithmetic it claims to have done without simulating. */
'use strict';
var M = require('./model.js');
var pass = 0, bad = [];
function ok(what, cond, got) { if (cond) pass++; else bad.push(what + (got === undefined ? '' : '  [got ' + got + ']')); }
function is(what, got, want) { ok(what + ' = ' + want, got === want, got); }
function near(what, got, want, tol) { ok(what + ' ~ ' + want, Math.abs(got - want) <= tol, got); }
function E(o) { return M.ensemble(o); }
function f1(x) { return x.toFixed(1); }

(function mechanics() {
  is('same input, same run', JSON.stringify(M.run({ kind: 'both', lost: 0.3, heed: 0.7 }, true)),
    JSON.stringify(M.run({ kind: 'both', lost: 0.3, heed: 0.7 }, true)));
  var threw = false; try { M.run({ kind: 'maybe' }); } catch (e) { threw = true; }
  ok('an unknown kind of no throws', threw);
  var p = M.normalize({});
  near('break-even follows from the gains and losses',
    (p.rotLoss + p.draw) / (p.gain + p.rotLoss), p.breakEven, 1e-12);

  var conserved = true, bounded = true, noDecline = true, doorShut = true, silent = true, onlyBelow = true;
  M.KINDS.forEach(function (kind) {
    [false, true].forEach(function (door) {
      [0.5, 1].forEach(function (heed) {
        for (var s = 1; s <= 40; s++) {
          var r = M.run({ kind: kind, door: door, heed: heed, lost: 0.3, seed: s, start: 0.35 }, true);
          if (r.rooted + r.rotted + r.pending !== r.taken) conserved = false;
          if (r.series.some(function (q) { return q < 0 || q > 0.95; })) bounded = false;
          if (!door && r.declined) noDecline = false;
          if (door && r.declined !== r.said) doorShut = false;
          if (!door && kind === 'silence' && r.said) silent = false;
          var before = [0.35].concat(r.series);
          r.events.forEach(function (e) {
            if (e.what === 'no' && before[e.tick - 1] + (0.62 - before[e.tick - 1]) * 0.012 >= 0.5) onlyBelow = false;
          });
        }
      });
    });
  });
  ok('every gift taken is rooted, rotted or still in the ground', conserved);
  ok('readiness stays between 0 and 0.95', bounded);
  ok('without a door nothing is ever declined', noDecline);
  ok('with a door every no is a declined gift', doorShut);
  ok('silence says nothing', silent);
  ok('the ground says no only below break-even', onlyBelow);

  // Keyed draws: a gift on the same tick at readiness either side of the draw is
  // decided by the ground, never by how many draws came before it.
  var a = M.keyed(41, 60, 0);
  M.run({ kind: 'open', seed: 41 });
  is('a draw does not depend on what has run', M.keyed(41, 60, 0), a);
  ok('rooting, heeding and calling draw separately',
    M.keyed(41, 60, 0) !== M.keyed(41, 60, 1) && M.keyed(41, 60, 1) !== M.keyed(41, 60, 2));
  var n = 0; for (var i = 1; i <= 20000; i++) n += M.keyed(i, 60, 0);
  near('draws average a half', n / 20000, 0.5, 0.01);

  is('a word nobody heeds: bare and dated are the same field',
    JSON.stringify(M.run({ kind: 'bare', heed: 0 }, true).series),
    JSON.stringify(M.run({ kind: 'dated', heed: 0 }, true).series));
  is('on ground that never falls below break-even no kind of no matters',
    JSON.stringify(M.run({ kind: 'open', start: 0.9, mass: 0.25 }, true).series),
    JSON.stringify(M.run({ kind: 'silence', start: 0.9, mass: 0.25 }, true).series));
})();

(function theForecast() {
  var p = M.normalize({});
  is('from 0.35 fallow needs 68 ticks', M.forecast(0.35, p), 68);
  var q = 0.35, t = 0; while (q < 0.5) { q += (0.62 - q) * 0.012; t++; }
  is('and stepping the ground agrees', t, 68);
  is('fallow that cannot reach break-even gives no date', M.forecast(0.2, M.normalize({ fallow: 0.45 })), Infinity);
  is('so the sender never returns', M.run({ kind: 'dated', fallow: 0.45 }).taken, 1);
})();

(function theCall() {
  // An honest ground does not call the sender back and then refuse it for the
  // price of the call.
  var clean = true;
  for (var s = 1; s <= 300; s++) {
    var ev = M.run({ kind: 'open', seed: s, price: 0.04 }, true).events, calls = {};
    ev.forEach(function (e) { if (e.what === 'call') calls[e.tick] = 1; });
    ev.forEach(function (e) { if (e.what === 'no' && calls[e.tick]) clean = false; });
  }
  ok('the ground never says no on the tick it calls', clean);
})();

(function theKinds() {
  var none = E({ kind: 'silence' }), bare = E({ kind: 'bare' }), dated = E({ kind: 'dated' });
  var both = E({ kind: 'both' }), door = E({ kind: 'silence', door: true });
  is('silence: dead', none.dead, 755);
  is('a bare no: dead', bare.dead, 370);
  is('a dated no: dead', dated.dead, 0);
  is('an unheard door: dead', door.dead, 0);
  is('a dated no: words', f1(dated.said), '5.1');
  is('an unheard door: words', f1(door.said), '39.3');
  is('a dated no: standing', dated.standing, 886);
  is('a dated no: appointments kept past need', f1(dated.overstayed), '13.7');
  is('a date and a call: gifts rooted', f1(both.rooted), '53.9');
  var doors = M.KINDS.map(function (k) { return E({ kind: k, door: true }); });
  is('the best door: gifts rooted', f1(Math.max.apply(null, doors.map(function (d) { return d.rooted; }))), '51.1');
  ok('a date and a call roots the most of any word', M.KINDS.every(function (k) { return E({ kind: k }).rooted <= both.rooted; }));
  var words = M.KINDS.map(function (k) { return E({ kind: k }).standing; });
  ok('every door leaves more fields standing than any word alone',
    Math.min.apply(null, doors.map(function (d) { return d.standing; })) > Math.max.apply(null, words));
})();

(function theLength() {
  is('one rotted gift takes', M.harm(M.normalize({})).toFixed(3), '0.156');
  is('fallow pays it back in', f1(M.payingQuiet({})), '24.0');
  var q = 0, t = 0; while (q < 0.156) { q += (0.62 - q) * 0.012; t++; }
  ok('and stepping the ground agrees to the tick', Math.abs(t - M.payingQuiet({})) <= 1, t);
  var L = {}; [6, 12, 18, 24, 30, 36, 42, 48].forEach(function (w) { L[w] = E({ kind: 'bare', wait: w, start: 0 }).dead; });
  is('empty ground, wait 12: dead', L[12], 485);
  is('empty ground, wait 18: dead', L[18], 763);
  [24, 30, 36, 42, 48].forEach(function (w) { is('empty ground, wait ' + w + ': dead', L[w], 0); });
  // The kink is phase: move the landing and the order of 12 and 18 turns over.
  is('landing at 18, wait 12: dead', E({ kind: 'bare', wait: 12, start: 0, latency: 18 }).dead, 814);
  is('landing at 18, wait 18: dead', E({ kind: 'bare', wait: 18, start: 0, latency: 18 }).dead, 0);
  [6, 18].forEach(function (latency) {
    [24, 30, 36, 42, 48].forEach(function (w) {
      is('landing at ' + latency + ', wait ' + w + ': dead', E({ kind: 'bare', wait: w, start: 0, latency: latency }).dead, 0);
    });
  });
  // The arithmetic is not fitted to one gift. Round the quiet up to the sender's
  // next visit and no field is left dead; at the bare cadence most are.
  [3, 4, 6, 8, 9].forEach(function (mass) {
    var w = Math.ceil(Number(f1(M.payingQuiet({ mass: mass }))) / 6) * 6;
    is('gift of ' + mass + ', wait ' + w + ': dead', E({ kind: 'bare', wait: w, start: 0, mass: mass }).dead, 0);
    ok('gift of ' + mass + ', wait 6: most fields dead', E({ kind: 'bare', wait: 6, start: 0, mass: mass }).dead > 800);
  });
  // "Dead" is a cutoff. Longer runs show the trap opening, not the cutoff moving.
  var short = E({ kind: 'bare', wait: 18, start: 0, ticks: 1200 }), long = E({ kind: 'bare', wait: 24, start: 0, ticks: 1200 });
  ok('given twice the time, more than half of empty fields stand at 24 and under a third at 18',
    long.standing > 500 && short.standing < 333, long.standing + ' / ' + short.standing);
})();

(function theEnd() {
  var all = E({ kind: 'open', lost: 1 }), kept = E({ kind: 'both', lost: 1 });
  is('every call lost: standing', all.standing, 1000);
  is('every call lost: fields given one gift', all.onceOnly, 1000);
  is('every call lost: gifts rooted', f1(all.rooted), '0.3');
  is('every call lost, with a date: gifts rooted', f1(kept.rooted), '44.1');
  is('every call lost, with a date: fields given one gift', kept.onceOnly, 0);
  var s = [0, 0.1, 0.5, 1].map(function (l) { return E({ kind: 'open', lost: l }); });
  ok('with every call heard, the open no roots more than the date alone', s[0].rooted > E({ kind: 'dated' }).rooted);
  ok('standing rises as calls are lost', s[0].standing < s[1].standing && s[1].standing < s[2].standing && s[2].standing < s[3].standing);
  ok('while the gifts fall', s[0].rooted > s[1].rooted && s[1].rooted > s[2].rooted && s[2].rooted > s[3].rooted);
})();

(function theListener() {
  is('slips one in five: standing', E({ kind: 'dated', heed: 0.8 }).standing, 824);
  var half = E({ kind: 'dated', heed: 0.5 });
  is('slips every other time: standing', half.standing, 412);
  is('slips every other time: dead', half.dead, 264);
})();

(function theBreath() {
  is('the price that shuts an unheard door', M.shutPrice({}).toFixed(4), '0.0090');
  var shut = E({ kind: 'silence', door: true, price: 0.010 });
  is('at 0.010 the door roots', shut.rooted, 0);
  is('having said no', shut.said, 100);
  is('at 0.010 the dated no roots', f1(E({ kind: 'dated', price: 0.010 }).rooted), '42.7');
  [6, 12].forEach(function (every) {
    var c = M.shutPrice({ every: every });
    is('every ' + every + ': a twentieth above the line, no gift is ever taken',
      M.run({ kind: 'silence', door: true, every: every, price: c * 1.05, ticks: 5000 }).taken, 0);
    ok('every ' + every + ': a twentieth below it, some are',
      M.run({ kind: 'silence', door: true, every: every, price: c * 0.95, ticks: 5000 }).taken > 0);
  });
})();

if (bad.length) { console.error('bench/word/test.js: ' + bad.length + ' failed\n  ' + bad.join('\n  ')); process.exit(1); }
console.log('bench/word/test.js: all ' + pass + ' assertions passed.');
