'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const M = require('./model.js');

let passed = 0;
function check(name, fn) { fn(); passed++; }
function near(a, b, eps, msg) {
  assert.ok(Math.abs(a - b) <= (eps === undefined ? 1e-9 : eps), (msg || 'expected near') + ': ' + a + ' vs ' + b);
}

check('canon constants and floor 11/26', function () {
  near(M.GAIN, 0.030); near(M.LOSS, 0.022); near(M.DRAW, 0.004);
  near(M.CARGO_DRAW, 0.024); near(M.FLOOR, 11 / 26);
});

check('keyed matches Heard and Rest outputs and is not hash01', function () {
  const heard = require(path.join(__dirname, '..', 'heard', 'model.js'));
  const mine = fs.readFileSync(path.join(__dirname, 'model.js'), 'utf8');
  assert.ok(mine.indexOf('0x27d4eb2f') === -1, 'hash01 mixer must not be used');
  if (typeof heard.keyed === 'function') {
    for (let seed = 41; seed < 51; seed++) {
      for (let t = 1; t <= 20; t++) {
        assert.strictEqual(M.keyed(seed, t, 100), heard.keyed(seed, t, 100));
      }
    }
  }
  let s = 0, n = 0;
  for (let seed = 41; seed <= 1040; seed++) for (let t = 1; t <= 600; t++) { s += M.keyed(seed, t, 100); n++; }
  assert.ok(Math.abs(s / n - 0.5) < 0.002, 'keyed mean ' + s / n);
});

check('six matched worlds', function () {
  assert.deepStrictEqual(M.MODES, ['open', 'stop', 'single', 'chain', 'toll', 'consent']);
});

check('conservation: launched = landed + dropped + still in flight or held', function () {
  for (const preset of Object.keys(M.PRESETS)) {
    for (const m of M.MODES) {
      for (let s = 1; s <= 40; s++) {
        const w = M.runWorld(m, Object.assign({}, M.PRESETS[preset], { seed: s }), false);
        assert.ok(w.conservation, preset + '/' + m + '/' + s);
      }
    }
  }
});

check('determinism', function () {
  for (const m of M.MODES) {
    const a = M.runWorld(m, { seed: 77 }, false), b = M.runWorld(m, { seed: 77 }, false);
    assert.deepStrictEqual(a.counts, b.counts);
    assert.deepStrictEqual(a.stores, b.stores);
  }
});

check('a shore at or above the floor never refuses', function () {
  const w = M.runWorld('chain', { start: 0.9, fallow: 0.9 }, false);
  assert.strictEqual(w.counts.refused, 0);
  assert.strictEqual(w.counts.forwarded, 0);
});

check('stop drops every refused gift and never forwards', function () {
  const w = M.runWorld('stop', {}, false);
  assert.strictEqual(w.counts.forwarded, 0);
  assert.strictEqual(w.counts.dropped, w.counts.droppedRefused);
});

check('open never refuses', function () {
  const w = M.runWorld('open', {}, false);
  assert.strictEqual(w.counts.refused, 0);
  assert.strictEqual(w.counts.dropped, 0);
});

check('single forwards at most once', function () {
  for (let s = 1; s <= 30; s++) {
    const w = M.runWorld('single', { seed: s, start: 0.55 }, false);
    Object.keys(w.hopLanded).forEach(function (h) { assert.ok(Number(h) <= 1); });
    Object.keys(w.hopDropped).forEach(function (h) { assert.ok(Number(h) <= 1); });
  }
});

check('control: chain with hop limit 1 reproduces single', function () {
  for (const preset of Object.keys(M.PRESETS)) {
    for (let s = 1; s <= 30; s++) {
      const a = M.runWorld('chain', Object.assign({}, M.PRESETS[preset], { seed: s, hopLimit: 1 }), true);
      const b = M.runWorld('single', Object.assign({}, M.PRESETS[preset], { seed: s }), true);
      assert.deepStrictEqual(a.counts, b.counts, preset + '/' + s);
      assert.deepStrictEqual(a.series, b.series, preset + '/' + s);
    }
  }
});

check('control: toll with hop limit 1 and toll 0 reproduces single across all presets', function () {
  for (const preset of Object.keys(M.PRESETS)) {
    for (let s = 1; s <= 30; s++) {
      const a = M.runWorld('toll', Object.assign({}, M.PRESETS[preset], { seed: s, hopLimit: 1, toll: 0 }), true);
      const b = M.runWorld('single', Object.assign({}, M.PRESETS[preset], { seed: s }), true);
      assert.deepStrictEqual(a.counts, b.counts, preset + '/' + s);
      assert.deepStrictEqual(a.series, b.series, preset + '/' + s);
    }
  }
});

check('chain never exceeds its finite hop limit', function () {
  for (const lim of [2, 3, 8, 16]) {
    const w = M.runWorld('chain', { hopLimit: lim, start: 0.55 }, false);
    Object.keys(w.hopLanded).concat(Object.keys(w.hopDropped)).forEach(function (h) { assert.ok(Number(h) <= lim); });
  }
});

check('hop limit 0 matches stop stores and cargo flow (different drop reason)', function () {
  const a = M.runWorld('chain', { hopLimit: 0 }, false);
  const b = M.runWorld('stop', {}, false);
  assert.deepStrictEqual(a.stores, b.stores);
  assert.strictEqual(a.counts.forwarded, 0);
  assert.strictEqual(a.counts.dropped, b.counts.dropped);
  assert.strictEqual(a.counts.droppedLimit, b.counts.droppedRefused);
});

check('consent two-leg return trip deterministic trace (stocked, seed 41)', function () {
  const w = M.runWorld('consent', { seed: 41, start: 0.55 }, true);
  const byTick = {};
  w.series.forEach(function (s) { byTick[s.tick] = s.events; });
  assert.ok(byTick[51].indexOf('ask_0_1') !== -1);
  assert.ok(byTick[56].indexOf('ans_grant_1') !== -1);
  assert.ok(byTick[63].indexOf('timeout_0') !== -1);
  assert.ok(byTick[63].indexOf('ask_0_1') !== -1);
  assert.ok(byTick[68].indexOf('ans_grant_1') !== -1);
  assert.ok(byTick[73].indexOf('grant_1') !== -1);
});

check('consent invariant: grants === forwarded + forwardUnfunded (including unfunded counterexample)', function () {
  const cases = [
    { seed: 41, start: 0.55 },
    { seed: 41, start: 0.55, offerEvery: 3 },
    { seed: 1, shores: 3, start: 0.44, fallow: 0.62, offerEvery: 6, wireLoss: 0 }
  ];
  for (const cfg of cases) {
    const w = M.runWorld('consent', cfg, false);
    assert.strictEqual(w.counts.grants, w.counts.forwarded + w.counts.forwardUnfunded);
    assert.ok(w.conservation);
  }
  const ex = M.runWorld('consent', cases[2], false);
  assert.ok(ex.counts.forwardUnfunded > 0, 'expected unfunded forward after grant');
});

check('consent counter separation: requestsLost, answersUnfunded, answersLost', function () {
  const w1 = M.runWorld('consent', { wireLoss: 1 }, false);
  assert.strictEqual(w1.counts.answersSent, 0);
  assert.strictEqual(w1.counts.answersLost, 0);
  assert.ok(w1.counts.requestsLost > 0);
  const w2 = M.runWorld('consent', { wireLoss: 0, requestCost: 0, answerCost: 0.5 }, false);
  assert.strictEqual(w2.counts.requestsLost, 0);
  assert.strictEqual(w2.counts.answersLost, 0);
  assert.ok(w2.counts.answersUnfunded > 0);
});

check('simultaneous arrivals get distinct event tags', function () {
  const g1 = { born: 12, origin: 0, hops: 4 };
  const g2 = { born: 60, origin: 0, hops: 0 };
  assert.notStrictEqual(M.eventTag(1, g1), M.eventTag(1, g2));
  assert.notStrictEqual(M.eventTag(2, g1), M.eventTag(2, g2));
  assert.notStrictEqual(M.eventTag(3, g1), M.eventTag(3, g2));
});

check('clear wire changes only consent', function () {
  for (const m of M.MODES) {
    const a = M.runWorld(m, {}, false), b = M.runWorld(m, { wireLoss: 0 }, false);
    if (m === 'consent') assert.notDeepStrictEqual(a.counts, b.counts);
    else assert.deepStrictEqual(a.counts, b.counts, m);
  }
});

check('finite hop limit 8 drains every world when giving ceases at tick 300 (chain empties at 399)', function () {
  for (const m of M.MODES) {
    const w = M.runWorld(m, M.PRESETS.cease, false);
    assert.strictEqual(w.inFlightEnd, 0, m);
    assert.strictEqual(w.inFlightTail, 0, m);
  }
  const ch = M.runWorld('chain', M.PRESETS.cease, false);
  assert.strictEqual(ch.emptyAfterStopTick, 399);
});

check('no hop limit: chain circulation persists after giving stops at tick 300 (14 gifts, 48-tick cycle)', function () {
  const w = M.runWorld('chain', { hopLimit: -1, stopOffersAt: 300, ticks: 2000 }, true);
  assert.strictEqual(w.emptyAfterStopTick, null);
  assert.strictEqual(w.inFlightEnd, 14);
  const last96 = w.series.slice(-96).map(function (s) { return s.inFlight; });
  for (let i = 0; i < 48; i++) assert.strictEqual(last96[i], last96[i + 48]);
  // Two rounds of giving (8 gifts) suffice to sustain an 8-gift loop.
  const w2 = M.runWorld('chain', { hopLimit: -1, stopOffersAt: 25, ticks: 1200 }, false);
  assert.strictEqual(w2.inFlightEnd, 8);
});

check('control: free forwarding eliminates thin-ring chain collapse', function () {
  const b = M.runBatch(M.PRESETS.freefwd, 200).modes;
  assert.strictEqual(b.chain.nearNothingFinal, 0);
  assert.strictEqual(b.chain.nearNothing50, 0);
  assert.ok(b.chain.rooted > 140);
});

const DEFAULT_1000 = {
  // nearNothingFinal, nearNothing50, drained50, inFlightTail, travelingTail, heldTail, meanStoreTail, rooted
  open: [787, 805, 948, 4, 4, 0, 0.4391, 77.2],
  stop: [0, 0, 46, 4, 4, 0, 0.6434, 57.2],
  single: [0, 0, 1000, 8, 8, 0, 0.2907, 0],
  chain: [1000, 1000, 1000, 13.62, 13.62, 0, 0.0385, 0],
  toll: [1000, 1000, 1000, 10.54, 10.54, 0, 0.0392, 0],
  consent: [0, 0, 0, 7.837, 4, 3.837, 0.4005, 0]
};

check('default 1,000-field figures, seeds 41 to 1040', function () {
  const b = M.runBatch({}, 1000);
  for (const m of M.MODES) {
    const a = b.modes[m], e = DEFAULT_1000[m];
    assert.strictEqual(a.nearNothingFinal, e[0], m + ' near final');
    assert.strictEqual(a.nearNothing50, e[1], m + ' near 50');
    assert.strictEqual(a.drained50, e[2], m + ' drained');
    near(a.inFlightTail, e[3], 0.001, m + ' in flight');
    near(a.travelingTail, e[4], 0.001, m + ' traveling');
    near(a.heldTail, e[5], 0.001, m + ' held');
    near(a.meanStoreTail, e[6], 0.0001, m + ' store');
    near(a.rooted, e[7], 0.06, m + ' rooted');
  }
});

check('slow giving: chain is below 0.05 on 32 of the last 50 ticks, near nothing at tick 600 but not on 50-tick mean', function () {
  const w = M.runWorld('chain', M.PRESETS.slow, false);
  assert.strictEqual(w.nearNothingFinal, true);
  assert.strictEqual(w.nearNothing50, false);
  assert.strictEqual(w.ticksNearNothing50, 32);
  near(w.inFlightTail, 12.90, 1e-9);
});

check('stocked ring: chain roots more than stop but leaves shores near nothing more often', function () {
  const b = M.runBatch(M.PRESETS.stocked, 1000).modes;
  assert.ok(b.chain.rooted > b.stop.rooted);
  assert.ok(b.chain.nearNothingFinal > b.stop.nearNothingFinal);
  assert.strictEqual(b.stop.nearNothingFinal, 0);
  assert.strictEqual(b.consent.nearNothingFinal, 0);
});

if (process.env.RICOCHET_ROBUST === '1') {
  const blocks = [41, 1041, 2041, 3041, 4041, 5041, 10001, 50001];
  for (const st of blocks) {
    check('default block from seed ' + st + ': deterministic chain pool 13.62, stop near nothing 0', function () {
      const b = M.runBatch({ seed: st }, 1000).modes;
      assert.strictEqual(b.chain.nearNothingFinal, 1000);
      assert.strictEqual(b.chain.nearNothing50, 1000);
      near(b.chain.inFlightTail, 13.62, 1e-9);
      assert.strictEqual(b.stop.nearNothingFinal, 0);
      assert.strictEqual(b.single.rooted, 0);
    });
    check('stocked block from seed ' + st + ': chain near-nothing between 640 and 720', function () {
      const b = M.runBatch(Object.assign({}, M.PRESETS.stocked, { seed: st }), 1000).modes;
      assert.ok(b.chain.nearNothingFinal >= 640 && b.chain.nearNothingFinal <= 720, String(b.chain.nearNothingFinal));
      assert.strictEqual(b.consent.nearNothingFinal, 0);
    });
  }
  check('varied starts in [0.26, 0.42] over 1,000 seeds: chain near nothing and unbounded persistence', function () {
    let nF = 0, n50 = 0, unb = 0;
    for (let s = 41; s < 1041; s++) {
      const starts = [0, 1, 2, 3].map(function (i) { return 0.26 + 0.16 * M.keyed(s, 0, i); });
      const r1 = M.runWorld('chain', { seed: s, starts: starts }, false);
      if (r1.nearNothingFinal) nF++;
      if (r1.nearNothing50) n50++;
      const r2 = M.runWorld('chain', { seed: s, starts: starts, hopLimit: -1, stopOffersAt: 300, ticks: 3000 }, false);
      if (r2.inFlightEnd > 0) unb++;
    }
    assert.strictEqual(nF, 1000);
    assert.ok(n50 >= 990, String(n50));
    assert.ok(unb >= 980, String(unb));
  });
  check('default 10,000 fields: chain pool 13.62 on both measures, stop near nothing 0', function () {
    const b = M.runBatch({}, 10000).modes;
    assert.strictEqual(b.chain.nearNothingFinal, 10000);
    assert.strictEqual(b.chain.nearNothing50, 10000);
    near(b.chain.inFlightTail, 13.62, 1e-9);
    assert.ok(b.chain.inFlightTailSE < 1e-9);
    assert.strictEqual(b.stop.nearNothingFinal, 0);
  });
  check('stocked 10,000 fields: chain near nothing 6,960 final / 6,801 tail', function () {
    const b = M.runBatch(M.PRESETS.stocked, 10000).modes;
    assert.strictEqual(b.chain.nearNothingFinal, 6960);
    assert.strictEqual(b.chain.nearNothing50, 6801);
    near(b.chain.inFlightTail, 10.19, 0.01);
  });
}

console.log('bench/ricochet: ' + passed + ' checks passed' +
  (process.env.RICOCHET_ROBUST === '1' ? ' (robust)' : '') + '.');
