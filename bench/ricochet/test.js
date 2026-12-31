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

check('keyed matches Heard and Rest, and is not hash01', function () {
  const heard = fs.readFileSync(path.join(__dirname, '..', 'heard', 'model.js'), 'utf8');
  assert.ok(heard.indexOf('0x7feb352d') !== -1 && heard.indexOf('0x846ca68b') !== -1);
  const mine = fs.readFileSync(path.join(__dirname, 'model.js'), 'utf8');
  assert.ok(mine.indexOf('0x7feb352d') !== -1 && mine.indexOf('0x846ca68b') !== -1);
  assert.ok(mine.indexOf('0x27d4eb2f') === -1, 'hash01 mixer must not be used');
  // mean of keyed over a grid is close to 0.5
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

check('control: toll with hop limit 1 and toll 0 reproduces single', function () {
  for (let s = 1; s <= 30; s++) {
    const a = M.runWorld('toll', { seed: s, hopLimit: 1, toll: 0 }, false);
    const b = M.runWorld('single', { seed: s }, false);
    assert.deepStrictEqual(a.counts, b.counts);
  }
});

check('chain never exceeds its hop limit', function () {
  for (const lim of [2, 3, 8, 16]) {
    const w = M.runWorld('chain', { hopLimit: lim, start: 0.55 }, false);
    Object.keys(w.hopLanded).concat(Object.keys(w.hopDropped)).forEach(function (h) { assert.ok(Number(h) <= lim); });
  }
});

check('hop limit 0 makes chain behave as stop', function () {
  const a = M.runWorld('chain', { hopLimit: 0 }, false);
  const b = M.runWorld('stop', {}, false);
  assert.deepStrictEqual(a.stores, b.stores);
  assert.strictEqual(a.counts.forwarded, 0);
});

check('consent forwards only after the next shore grants', function () {
  for (let s = 1; s <= 30; s++) {
    const w = M.runWorld('consent', { seed: s, start: 0.55 }, false);
    assert.strictEqual(w.counts.forwarded, w.counts.grants);
  }
});

check('clear wire changes only consent', function () {
  for (const m of M.MODES) {
    const a = M.runWorld(m, {}, false), b = M.runWorld(m, { wireLoss: 0 }, false);
    if (m === 'consent') assert.notDeepStrictEqual(a.counts, b.counts);
    else assert.deepStrictEqual(a.counts, b.counts, m);
  }
});

check('when giving ceases, every world drains its gifts in flight', function () {
  for (const m of M.MODES) {
    const w = M.runWorld(m, M.PRESETS.cease, false);
    assert.strictEqual(w.inFlightEnd, 0, m);
    assert.strictEqual(w.inFlightTail, 0, m);
  }
});

const DEFAULT_1000 = {
  // nearNothingFinal, nearNothing50, drained50, inFlightTail, meanStoreTail, rooted
  open: [804, 840, 950, 4, 0.4215, 74.7],
  stop: [0, 0, 42, 4, 0.6309, 55.0],
  single: [0, 0, 1000, 8, 0.2907, 0],
  chain: [1000, 1000, 1000, 13.62, 0.0385, 0],
  toll: [1000, 1000, 1000, 10.54, 0.0392, 0],
  consent: [0, 0, 0, 7.417, 0.4003, 0]
};

check('default 1,000-field figures, seeds 41 to 1040', function () {
  const b = M.runBatch({}, 1000);
  for (const m of M.MODES) {
    const a = b.modes[m], e = DEFAULT_1000[m];
    assert.strictEqual(a.nearNothingFinal, e[0], m + ' near final');
    assert.strictEqual(a.nearNothing50, e[1], m + ' near 50');
    assert.strictEqual(a.drained50, e[2], m + ' drained');
    near(a.inFlightTail, e[3], 0.001, m + ' in flight');
    near(a.meanStoreTail, e[4], 0.0001, m + ' store');
    near(a.rooted, e[5], 0.06, m + ' rooted');
  }
});

check('default chain holds a steady pool while the shores are near nothing', function () {
  const b = M.runBatch({}, 1000).modes.chain;
  assert.ok(b.inFlightTail > 10);
  assert.ok(b.meanStoreTail < M.NEAR_NOTHING);
  assert.ok(Math.abs(b.inFlightTail - b.inFlightMid) < 1.5);
});

check('stocked ring: chain roots more than stop but leaves shores near nothing more often', function () {
  const b = M.runBatch(M.PRESETS.stocked, 1000).modes;
  assert.ok(b.chain.rooted > b.stop.rooted);
  assert.ok(b.chain.nearNothingFinal > b.stop.nearNothingFinal);
  assert.strictEqual(b.stop.nearNothingFinal, 0);
});

if (process.env.RICOCHET_ROBUST === '1') {
  const blocks = [41, 1041, 2041, 3041, 4041, 5041, 10001, 50001];
  for (const st of blocks) {
    check('default block from seed ' + st + ': chain near nothing in every field, pool steady', function () {
      const b = M.runBatch({ seed: st }, 1000).modes;
      assert.strictEqual(b.chain.nearNothingFinal, 1000);
      assert.strictEqual(b.chain.nearNothing50, 1000);
      near(b.chain.inFlightTail, 13.62, 1e-9);
      assert.strictEqual(b.stop.nearNothingFinal, 0);
      assert.strictEqual(b.single.rooted, 0);
    });
    check('stocked block from seed ' + st + ': chain near-nothing between 670 and 705', function () {
      const b = M.runBatch(Object.assign({}, M.PRESETS.stocked, { seed: st }), 1000).modes;
      assert.ok(b.chain.nearNothingFinal >= 670 && b.chain.nearNothingFinal <= 705, String(b.chain.nearNothingFinal));
      assert.strictEqual(b.consent.nearNothingFinal, 0);
    });
  }
  check('default 10,000 fields: chain pool 13.62, stop near nothing 0', function () {
    const b = M.runBatch({}, 10000).modes;
    assert.strictEqual(b.chain.nearNothingFinal, 10000);
    near(b.chain.inFlightTail, 13.62, 1e-9);
    assert.ok(b.chain.inFlightTailSE < 1e-9);
    assert.strictEqual(b.stop.nearNothingFinal, 0);
  });
  check('stocked 10,000 fields: chain near nothing 6,925 at the final tick', function () {
    const b = M.runBatch(M.PRESETS.stocked, 10000).modes;
    assert.strictEqual(b.chain.nearNothingFinal, 6925);
    near(b.chain.inFlightTail, 10.18, 0.006);
  });
}

console.log('bench/ricochet: ' + passed + ' checks passed' +
  (process.env.RICOCHET_ROBUST === '1' ? ' (robust)' : '') + '.');
