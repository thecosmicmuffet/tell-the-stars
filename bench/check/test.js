'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const M = require('./model.js');

const ROBUST = process.env.CHECK_ROBUST === '1';
let passed = 0;

function check(name, fn) {
  fn();
  passed += 1;
  console.log('ok ' + passed + ' - ' + name);
}

function r3(x) { return Math.round(x * 1000) / 1000; }
function r1(x) { return Math.round(x * 10) / 10; }

function expectRounded(actual, want, label) {
  Object.keys(want).forEach((k) => {
    const fn = k === 'extraLetterTicks' ? r1 : r3;
    assert.strictEqual(fn(actual[k]), want[k], label + '.' + k + ': got ' + fn(actual[k]) + ', want ' + want[k]);
  });
}

check('alphabet and keyed hash are shared with rebase', () => {
  assert.strictEqual(M.ALPHABET.length, 22);
  assert.strictEqual(M.ALPHA_SIZE, 22);
  const a = M.keyed(1, 0, 11);
  const b = M.keyed(1, 0, 11);
  assert.strictEqual(a, b);
  assert.ok(a >= 0 && a < 1);
});

check('normalizeConfig clamps bounds and orders ticks', () => {
  const p = M.normalizeConfig({ collateTick: 400, slipTick: 300, readTick: 200, blockSize: 50, checkMod: 99 });
  assert.strictEqual(p.collateTick, 400);
  assert.strictEqual(p.slipTick, 400);
  assert.strictEqual(p.readTick, 400);
  assert.strictEqual(p.blockSize, 24);
  assert.strictEqual(p.checkMod, 22);
});

check('solveCheckGuess always makes the block checksum pass for any modulus M', () => {
  for (const mod of M.CHECK_MODS) {
    for (let cur = 0; cur < M.ALPHA_SIZE; cur += 1) {
      for (let diff = 1; diff < mod; diff += 1) {
        const cand = M.solveCheckGuess(cur, diff, mod);
        assert.notStrictEqual(cand, cur);
        assert.ok(cand >= 0 && cand < M.ALPHA_SIZE);
        assert.strictEqual((cand - cur + 22 * mod) % mod, diff % mod);
      }
    }
  }
});

check('hand trace 1: single slip in a 4-letter block doubles damage under check-guess', () => {
  const h = M.runAll({ length: 4, blockSize: 4, checkMod: 22, laterKind: 'none' }, true, {
    orig: [0, 3, 7, 10], a0: [0, 3, 7, 10], b: [0, 3, 7, 10], d: [0, 3, 7, 10], line1: [0, 3, 9, 10]
  });
  assert.strictEqual(h.unchecked.slipsDetected, 0);
  assert.strictEqual(h.unchecked.falseAgrees, 1);
  assert.strictEqual(h.unchecked.wrongSettled, 1);
  assert.strictEqual(h.unchecked.extraLetterTicks, 0);

  assert.strictEqual(h.check.slipsDetected, 1);
  assert.strictEqual(h.check.suspectRight, 1);
  assert.strictEqual(h.check.suspectFalse, 3);
  assert.strictEqual(h.check.restoredRight, 0);
  assert.strictEqual(h.check.falseAgrees, 0);
  assert.strictEqual(h.check.settled, 0);
  assert.strictEqual(h.check.wrongSettled, 0);
  assert.strictEqual(h.check.extraLetterTicks, 300);

  assert.strictEqual(h.guess.slipsDetected, 1);
  assert.strictEqual(h.guess.restoredRight, 0);
  assert.strictEqual(h.guess.restoredWrong, 1);
  assert.strictEqual(h.guess.falseAgrees, 2);
  assert.strictEqual(h.guess.wrongSettled, 2);
  assert.strictEqual(h.guess.positions[0].display, 20);

  assert.strictEqual(h.frozen.restoredRight, 1);
  assert.strictEqual(h.frozen.wrongSettled, 0);
  assert.strictEqual(h.frozen.extraLetterTicks, 1200);

  assert.strictEqual(h.rebase.restoredRight, 1);
  assert.strictEqual(h.rebase.wrongSettled, 0);
  assert.strictEqual(h.rebase.extraLetterTicks, 150);
});

check('hand trace 2: opposite swaps cancel mod 22 (additive checksum collision)', () => {
  const h = M.runAll({ length: 4, blockSize: 4, checkMod: 22, laterKind: 'none' }, true, {
    orig: [3, 19, 0, 5], a0: [3, 19, 0, 5], b: [3, 19, 0, 5], d: [3, 19, 0, 5], line1: [19, 3, 0, 5]
  });
  assert.strictEqual(h.check.slips, 2);
  assert.strictEqual(h.check.slipsDetected, 0);
  assert.strictEqual(h.check.slipsMissed, 2);
  assert.strictEqual(h.check.blocksCollided, 1);
  assert.strictEqual(h.check.falseAgrees, 2);
  assert.strictEqual(h.check.wrongSettled, 2);
  assert.strictEqual(h.frozen.slipsDetected, 2);
  assert.strictEqual(h.frozen.restoredRight, 2);
  assert.strictEqual(h.frozen.wrongSettled, 0);
});

check('no slips: all five worlds read identically', () => {
  const out = M.runBatch({ seed: 1, slipProb: 0 }, 200);
  M.MODES.forEach((m) => {
    assert.strictEqual(out.modes[m].slips, 0);
    assert.strictEqual(out.modes[m].falseAgrees, 0);
    assert.strictEqual(out.modes[m].chosenRight, out.modes.frozen.chosenRight);
    assert.strictEqual(out.modes[m].wrongSettled, out.modes.frozen.wrongSettled);
  });
});

check('boundary b=1, M=22: check costs as much as frozen base and uniquely recovers A0', () => {
  const out = M.runBatch({ seed: 1, blockSize: 1, checkMod: 22 }, 1000);
  assert.strictEqual(r1(out.modes.check.extraLetterTicks), r1(out.modes.frozen.extraLetterTicks));
  assert.strictEqual(out.modes.check.slipsMissed, 0);
  assert.strictEqual(out.modes.check.suspectFalse, 0);
  assert.strictEqual(r3(out.modes.guess.restoredRight), r3(out.modes.frozen.restoredRight));
  assert.strictEqual(out.modes.guess.restoredWrong, 0);
});

check('published default 1,000-field ensemble matches every quoted figure', () => {
  const out = M.runBatch({ seed: 1 }, 1000);
  expectRounded(out.modes.unchecked, {
    slips: 3.575, slipsDetected: 0, slipsMissed: 3.575,
    falseAgrees: 2.016, chosenRight: 18.687, settled: 20.045, wrongSettled: 2.272,
    extraLetterTicks: 3139.5
  }, 'default unchecked');
  expectRounded(out.modes.check, {
    slips: 3.575, slipsDetected: 3.503, slipsMissed: 0.072,
    suspectRight: 3.503, suspectFalse: 7.765, restoredRight: 0, restoredWrong: 0,
    falseAgrees: 0.039, chosenRight: 18.687, settled: 12.483, wrongSettled: 0.204,
    extraLetterTicks: 4939.5
  }, 'default check');
  expectRounded(out.modes.guess, {
    slips: 3.575, slipsDetected: 3.503, slipsMissed: 0.072,
    restoredRight: 0.589, restoredWrong: 2.228,
    falseAgrees: 2.756, chosenRight: 17.712, settled: 20.590, wrongSettled: 3.700,
    extraLetterTicks: 4939.5
  }, 'default guess');
  expectRounded(out.modes.frozen, {
    slips: 3.575, slipsDetected: 3.575, slipsMissed: 0,
    suspectRight: 3.575, suspectFalse: 0, restoredRight: 3.575, restoredWrong: 0,
    falseAgrees: 0, chosenRight: 21.317, settled: 20.484, wrongSettled: 0.229,
    extraLetterTicks: 10339.5
  }, 'default frozen');
  expectRounded(out.modes.rebase, {
    slips: 3.575, slipsDetected: 3.575, slipsMissed: 0,
    restoredRight: 3.575, falseAgrees: 0, chosenRight: 21.182,
    settled: 20.484, wrongSettled: 0.229, extraLetterTicks: 3665
  }, 'default rebase');
});

check('no-later-witness control: check restores 0 and keeps wrong settlements low while guess manufactures 3.952', () => {
  const out = M.runBatch({ seed: 1, laterKind: 'none' }, 1000);
  expectRounded(out.modes.check, {
    restoredRight: 0, settled: 7.151, wrongSettled: 0.090
  }, 'no-later check');
  expectRounded(out.modes.guess, {
    restoredRight: 0.589, restoredWrong: 2.228, settled: 14.840, wrongSettled: 3.952
  }, 'no-later guess');
  expectRounded(out.modes.unchecked, {
    settled: 13.607, wrongSettled: 2.118
  }, 'no-later unchecked');
});

check('replay-B control matches no-later-witness choices without adding a second B vote', () => {
  const none = M.runBatch({ seed: 1, laterKind: 'none' }, 200);
  const rep = M.runBatch({ seed: 1, laterKind: 'replayB' }, 200);
  M.MODES.forEach((m) => {
    assert.strictEqual(r3(rep.modes[m].chosenRight), r3(none.modes[m].chosenRight));
    assert.strictEqual(r3(rep.modes[m].wrongSettled), r3(none.modes[m].wrongSettled));
  });
  assert.ok(rep.modes.unchecked.replayConflicts > 1.5);
  assert.strictEqual(rep.modes.frozen.replayConflicts, 0);
});

check('look-alike slips raise additive collision rate sharply', () => {
  const out = M.runBatch({ seed: 1, lookalike: true }, 1000);
  expectRounded(out.modes.check, {
    slips: 3.575, slipsDetected: 2.965, slipsMissed: 0.610, wrongSettled: 2.929
  }, 'lookalike check');
  expectRounded(out.modes.guess, {
    restoredWrong: 1.945, wrongSettled: 6.582
  }, 'lookalike guess');
});

check('heavy-slip control preserves ordering', () => {
  const out = M.runBatch({ seed: 1, slipProb: 0.35 }, 1000);
  expectRounded(out.modes.check, {
    slips: 8.285, slipsDetected: 7.995, slipsMissed: 0.290, wrongSettled: 0.258
  }, 'heavy check');
  expectRounded(out.modes.guess, {
    restoredWrong: 4.113, wrongSettled: 7.392
  }, 'heavy guess');
  assert.ok(out.modes.guess.wrongSettled > out.modes.unchecked.wrongSettled);
});

check('block size sweep shows monotonic cost drop and collateral suspicion rise', () => {
  const rows = M.sweepBlockSizes({ seed: 1 }, 200);
  assert.strictEqual(rows.length, M.BLOCK_SIZES.length);
  for (let i = 1; i < rows.length; i += 1) {
    assert.ok(rows[i].check.extraLetterTicks < rows[i - 1].check.extraLetterTicks);
    assert.ok(rows[i].check.suspectFalse > rows[i - 1].check.suspectFalse);
  }
  assert.strictEqual(rows[0].check.suspectFalse, 0);
  assert.strictEqual(rows[rows.length - 1].check.checkSymbols, 1);
});

check('check modulus sweep shows detection rising with M', () => {
  const rows = M.sweepCheckMods({ seed: 1 }, 200);
  assert.strictEqual(rows.length, M.CHECK_MODS.length);
  for (let i = 1; i < rows.length; i += 1) {
    assert.ok(rows[i].check.slipsDetected > rows[i - 1].check.slipsDetected);
    assert.ok(rows[i].check.slipsMissed < rows[i - 1].check.slipsMissed);
  }
});

check('conservation: slipsDetected + slipsMissed === slips across all modes', () => {
  for (let seed = 1; seed <= 40; seed += 1) {
    const all = M.runAll({ seed, blockSize: 4, checkMod: 11 }, false, null);
    M.MODES.forEach((m) => {
      assert.strictEqual(all[m].slipsDetected + all[m].slipsMissed, all[m].slips);
      assert.ok(all[m].wrongSettled <= all[m].settled);
    });
    assert.strictEqual(all.check.restoredRight, 0);
    assert.strictEqual(all.check.restoredWrong, 0);
    assert.strictEqual(all.frozen.restoredRight, all.frozen.slips);
  }
});

check('live page has required regions, scroll hints, offering, and valid inline script', () => {
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  assert.ok(html.includes('<script src="../rebase/model.js"></script>'));
  assert.ok(html.includes('<script src="model.js"></script>'));
  ['main-body', 'block-body', 'mod-body', 'sweep-chart', 'hand1', 'hand2', 'blocks-grid']
    .forEach((id) => assert.ok(html.includes('id="' + id + '"'), id));
  assert.ok(html.includes('Z_CHECK_AS_RESTORATION'));
  assert.ok(html.includes('A check can say that something changed; it cannot say what was.'));
  assert.ok((html.match(/class="scroll-hint"/g) || []).length >= 4);
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.strictEqual(scripts.length, 1);
  new vm.Script(scripts[0][1], { filename: 'check-inline.js' });
});

check('ensemble seeds wrap at 1,000,000 instead of repeating the clamped seed', () => {
  const wrapped = M.runBatch({ seed: 999999 }, 24);
  const repeated = M.runBatch({ seed: 999999 }, 1);
  assert.notDeepStrictEqual(wrapped.modes.check, repeated.modes.check);
  const manual = {};
  M.MODES.forEach((m) => { manual[m] = {}; });
  for (let i = 0; i < 24; i += 1) {
    const all = M.runAll({ seed: (999999 + i) % 1000000 }, false, null);
    M.MODES.forEach((m) => {
      Object.keys(all[m]).forEach((k) => {
        if (typeof all[m][k] === 'number' && k !== 'length') manual[m][k] = (manual[m][k] || 0) + all[m][k];
      });
    });
  }
  M.MODES.forEach((m) => {
    Object.keys(manual[m]).forEach((k) => {
      assert.ok(Math.abs(manual[m][k] / 24 - wrapped.modes[m][k]) < 1e-9, m + ' ' + k);
    });
  });
});

if (ROBUST) {
  check('robust 10,000-field independent ensemble matches published figures', () => {
    const out = M.runBatch({ seed: 100000 }, 10000);
    expectRounded(out.modes.unchecked, {
      slips: 3.613, falseAgrees: 2.051, chosenRight: 18.630, wrongSettled: 2.314,
      extraLetterTicks: 3134.7
    }, 'robust unchecked');
    expectRounded(out.modes.check, {
      slipsDetected: 3.548, slipsMissed: 0.065, suspectFalse: 7.858,
      restoredRight: 0, falseAgrees: 0.037, settled: 12.379, wrongSettled: 0.195,
      extraLetterTicks: 4934.7
    }, 'robust check');
    expectRounded(out.modes.guess, {
      restoredRight: 0.555, restoredWrong: 2.297,
      falseAgrees: 2.838, chosenRight: 17.593, wrongSettled: 3.799,
      extraLetterTicks: 4934.7
    }, 'robust guess');
    expectRounded(out.modes.frozen, {
      restoredRight: 3.613, chosenRight: 21.322, wrongSettled: 0.224,
      extraLetterTicks: 10334.7
    }, 'robust frozen');
  });

  check('robust eight fresh 1,000-field blocks preserve detection and misuse excess', () => {
    for (let i = 0; i < 8; i += 1) {
      const out = M.runBatch({ seed: 200000 + i * 100000 }, 1000);
      const c = out.modes.check, g = out.modes.guess, u = out.modes.unchecked;
      assert.ok(c.slipsDetected / c.slips > 0.97);
      assert.strictEqual(c.restoredRight, 0);
      assert.ok(g.restoredWrong > 2.0);
      assert.ok(g.wrongSettled > u.wrongSettled + 1.0);
      assert.ok(c.wrongSettled < u.wrongSettled - 1.5);
    }
  });

  check('robust fuzz across block sizes, moduli, and slip probabilities preserves invariants', () => {
    for (const blockSize of [1, 2, 4, 8, 24]) {
      for (const checkMod of [2, 7, 22]) {
        for (const slipProb of [0, 0.15, 0.4]) {
          for (let seed = 1; seed <= 5; seed += 1) {
            const all = M.runAll({ seed, blockSize, checkMod, slipProb }, false, null);
            M.MODES.forEach((m) => {
              assert.strictEqual(all[m].slipsDetected + all[m].slipsMissed, all[m].slips);
              assert.ok(all[m].extraLetterTicks >= 0);
            });
            assert.strictEqual(all.check.restoredRight, 0);
            assert.strictEqual(all.frozen.slipsMissed, 0);
            assert.strictEqual(all.frozen.suspectFalse, 0);
            assert.strictEqual(all.frozen.restoredRight, all.frozen.slips);
          }
        }
      }
    }
  });
}

console.log('bench/check: ' + passed + ' checks passed' + (ROBUST ? ' (robust)' : '') + '.');
