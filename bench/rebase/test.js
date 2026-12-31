'use strict';

const assert = require('assert');
const M = require('./model.js');

const ROBUST = process.env.REBASE_ROBUST === '1';

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
}

function near(a, b, eps, msg) {
  assert.ok(Math.abs(a - b) <= eps, (msg || 'expected near') + ': ' + a + ' vs ' + b);
}

// 1. Alphabet & slip invariants
check('alphabet has 22 unique symbols', () => {
  assert.strictEqual(M.ALPHABET.length, 22);
  assert.strictEqual(new Set(M.ALPHABET).size, 22);
});

check('slipSymbol always returns a different symbol in range', () => {
  for (let s = 0; s < M.ALPHA_SIZE; s++) {
    const la = M.slipSymbol(s, 0.5, true);
    assert.notStrictEqual(la, s);
    assert.ok(la >= 0 && la < M.ALPHA_SIZE);
    assert.strictEqual(M.slipSymbol(la, 0.5, true), s);
    [0, 0.25, 0.5, 0.999999].forEach((u) => {
      const un = M.slipSymbol(s, u, false);
      assert.notStrictEqual(un, s);
      assert.ok(un >= 0 && un < M.ALPHA_SIZE);
    });
  }
});

// 2. Shared keyed hash sanity
check('keyed is deterministic and unbiased over 10,000 draws', () => {
  let sum = 0;
  for (let i = 0; i < 10000; i++) {
    const a = M.keyed(41 + (i % 100), Math.floor(i / 100), 12);
    const b = M.keyed(41 + (i % 100), Math.floor(i / 100), 12);
    assert.strictEqual(a, b);
    assert.ok(a >= 0 && a < 1);
    sum += a;
  }
  near(sum / 10000, 0.5, 0.02);
});

// 3. normalizeConfig preserves explicit zeros and false booleans
check('normalizeConfig preserves explicit zeros and false', () => {
  const c = M.normalizeConfig({
    seed: 0,
    collateTick: 0,
    editTick: 0,
    readTick: 0,
    driftProb: 0,
    driftLater: 0,
    editProb: 0,
    lookalike: false,
    slots: 0
  });
  assert.strictEqual(c.seed, 0);
  assert.strictEqual(c.collateTick, 0);
  assert.strictEqual(c.editTick, 0);
  assert.strictEqual(c.readTick, 0);
  assert.strictEqual(c.driftProb, 0);
  assert.strictEqual(c.driftLater, 0);
  assert.strictEqual(c.editProb, 0);
  assert.strictEqual(c.lookalike, false);
  assert.strictEqual(c.slots, 0);
});

// 4. Hand-traced 6-position uncapped scenario
check('hand-traced 6-position uncapped scenario matches exact counts', () => {
  const custom = {
    orig:  [0, 1, 2, 3, 4, 5],
    a0:    [0, 1, 2, 3, 4, 6],
    b:     [0, 1, 3, 4, 5, 5],
    line1: [0, 2, 3, 5, 4, 6],
    d:     [0, 1, 3, 4, 6, 5]
  };
  const cfg = { length: 6, slots: 12, collateTick: 300, editTick: 450, readTick: 600, laterKind: 'independent' };
  const res = M.runAll(cfg, true, custom);

  const sil = res.silent;
  assert.strictEqual(sil.editCount, 3);
  assert.strictEqual(sil.usedAtCollate, 4);
  assert.strictEqual(sil.falseAgrees, 1);
  assert.strictEqual(sil.staleDiffers, 1);
  assert.strictEqual(sil.bReconstructErr, 1);
  assert.strictEqual(sil.a0ReconstructErr, 3);
  assert.strictEqual(sil.a0Lost, 3);
  assert.strictEqual(sil.origRecoverablePostEdit, 3);
  assert.strictEqual(sil.origRecoverablePostRead, 4);
  assert.strictEqual(sil.chosenRight, 3);
  assert.strictEqual(sil.settled, 5);
  assert.strictEqual(sil.wrongSettled, 3);
  assert.strictEqual(sil.extraLetterTicks, 1200);

  const pin = res.pinned;
  assert.strictEqual(pin.falseAgrees, 0);
  assert.strictEqual(pin.staleDiffers, 0);
  assert.strictEqual(pin.bReconstructErr, 0);
  assert.strictEqual(pin.a0ReconstructErr, 0);
  assert.strictEqual(pin.origRecoverablePostEdit, 6);
  assert.strictEqual(pin.origRecoverablePostRead, 6);
  assert.strictEqual(pin.chosenRight, 4);
  assert.strictEqual(pin.settled, 5);
  assert.strictEqual(pin.wrongSettled, 2);
  assert.strictEqual(pin.extraLetterTicks, 2100);

  const reb = res.rebase;
  assert.strictEqual(reb.falseAgrees, 0);
  assert.strictEqual(reb.staleDiffers, 0);
  assert.strictEqual(reb.bReconstructErr, 0);
  assert.strictEqual(reb.a0ReconstructErr, 0);
  assert.strictEqual(reb.usedAfterEdit, 6);
  assert.strictEqual(reb.storedLettersActual, 6);
  assert.strictEqual(reb.extraLetterTicks, 1500);
  assert.strictEqual(reb.chosenRight, 4);
  assert.strictEqual(reb.settled, 5);
  assert.strictEqual(reb.wrongSettled, 2);
  assert.strictEqual(reb.abstained, 0);

  const abs = res.abstain;
  assert.strictEqual(abs.extraLetterTicks, 1500);
  assert.strictEqual(abs.chosenRight, 3);
  assert.strictEqual(abs.settled, 2);
  assert.strictEqual(abs.wrongSettled, 0);
  assert.strictEqual(abs.abstained, 3);

  const shf = res.shelf;
  assert.strictEqual(shf.extraLetterTicks, 2700);
  assert.strictEqual(shf.chosenRight, 4);
  assert.strictEqual(shf.settled, 5);
  assert.strictEqual(shf.wrongSettled, 2);

  // Replay of B exposes silent's fabricated agreement at position 1.
  const rep = M.runAll(Object.assign({}, cfg, { laterKind: 'replayB' }), false, custom);
  assert.strictEqual(rep.silent.replayConflicts, 1);
  assert.strictEqual(rep.pinned.replayConflicts, 0);
  assert.strictEqual(rep.rebase.replayConflicts, 0);
  assert.strictEqual(rep.abstain.replayConflicts, 0);
  assert.strictEqual(rep.shelf.replayConflicts, 0);
});

// 5. Hand-traced bounded-slot degradation and loss (no fabrication)
check('bounded-slot rebase degrades unvalued differs and never fabricates', () => {
  const custom = {
    orig:  [0, 1, 2],
    a0:    [0, 1, 2],
    b:     [1, 2, 2],
    line1: [0, 3, 4],
    d:     [0, 1, 2]
  };
  const reb = M.runField('rebase', { length: 3, slots: 1, laterKind: 'none' }, true, custom);
  assert.strictEqual(reb.usedAtCollate, 1);
  assert.strictEqual(reb.bDroppedAtCollate, 1);
  assert.strictEqual(reb.degradedUnknown, 1);
  assert.strictEqual(reb.bLostToCap, 1);
  assert.strictEqual(reb.a0Lost, 2);
  assert.strictEqual(reb.usedAfterEdit, 1);
  assert.strictEqual(reb.storedLettersActual, 1);
  assert.strictEqual(reb.bReconstructErr, 0);
  assert.strictEqual(reb.a0ReconstructErr, 0);
  assert.strictEqual(reb.positions[1].flag, 'unknown');
  assert.strictEqual(reb.positions[2].flag, 'differs');
  assert.strictEqual(reb.positions[2].storedB, null);
});

// 6. Hand-traced two-pass slot freeing before materializing agrees -> differs
check('two-pass rebase frees differs->agrees slot before materializing agrees->differs', () => {
  const custom = {
    orig:  [0, 1],
    a0:    [0, 1],
    b:     [1, 1],
    line1: [1, 2],
    d:     [0, 1]
  };
  const reb = M.runField('rebase', { length: 2, slots: 1, laterKind: 'none' }, true, custom);
  assert.strictEqual(reb.usedAfterEdit, 1);
  assert.strictEqual(reb.storedLettersActual, 1);
  assert.strictEqual(reb.bLostToCap, 0);
  assert.strictEqual(reb.a0Lost, 1);
  assert.strictEqual(reb.positions[0].flag, 'agrees');
  assert.strictEqual(reb.positions[0].storedB, null);
  assert.strictEqual(reb.positions[1].flag, 'differs');
  assert.strictEqual(reb.positions[1].storedB, 1);
  assert.strictEqual(reb.positions[1].priorIsB, true);
  assert.strictEqual(reb.bReconstructErr, 0);
  assert.strictEqual(reb.a0ReconstructErr, 0);
});

// 7. Frozen line control: silent, pinned, rebase coincide identically
check('frozen line makes silent, pinned, and rebase identical on every metric', () => {
  const res = M.runAll(Object.assign({}, M.PRESETS.frozen, { seed: 19 }), false);
  const fields = [
    'chosenRight', 'settled', 'wrongSettled', 'abstained',
    'origRecoverablePostEdit', 'origRecoverablePostRead',
    'extraLetterTicks', 'falseAgrees', 'staleDiffers',
    'bReconstructErr', 'a0ReconstructErr', 'replayConflicts',
    'a0Lost', 'degradedUnknown', 'bLostToCap'
  ];
  fields.forEach((f) => {
    assert.strictEqual(res.silent[f], res.pinned[f], 'silent vs pinned: ' + f);
    assert.strictEqual(res.rebase[f], res.pinned[f], 'rebase vs pinned: ' + f);
  });
});

// 8. Determinism
check('runAll is strictly deterministic', () => {
  const r1 = M.runAll(M.DEFAULT_CONFIG, true);
  const r2 = M.runAll(M.DEFAULT_CONFIG, true);
  assert.deepStrictEqual(r1, r2);
});

// 9. Per-preset structural invariants across 24 seeds
Object.keys(M.PRESETS).forEach((presetKey) => {
  check('preset ' + presetKey + ' obeys all invariants over 24 seeds', () => {
    for (let s = 1; s <= 24; s++) {
      const cfg = Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS[presetKey], { seed: s });
      const res = M.runAll(cfg, false);
      ['pinned', 'rebase', 'abstain', 'shelf'].forEach((m) => {
        const w = res[m];
        assert.strictEqual(w.falseAgrees, 0);
        assert.strictEqual(w.staleDiffers, 0);
        assert.strictEqual(w.bReconstructErr, 0);
        assert.strictEqual(w.a0ReconstructErr, 0);
        assert.strictEqual(w.replayConflicts, 0);
      });
      assert.strictEqual(res.rebase.usedAfterEdit, res.rebase.storedLettersActual);
      assert.ok(res.rebase.usedAfterEdit <= cfg.slots);
      assert.ok(res.abstain.settled <= res.rebase.settled);
      assert.ok(res.abstain.wrongSettled <= res.rebase.wrongSettled);
      assert.strictEqual(res.silent.a0Lost, res.silent.editCount);
      assert.strictEqual(res.silent.a0ReconstructErr, res.silent.editCount);
      if (cfg.slots >= 2 * cfg.length) {
        assert.strictEqual(res.rebase.bLostToCap, 0);
        assert.strictEqual(res.rebase.a0Lost, 0);
        assert.strictEqual(res.rebase.degradedUnknown, 0);
        assert.strictEqual(res.rebase.chosenRight, res.pinned.chosenRight);
        assert.strictEqual(res.rebase.chosenRight, res.shelf.chosenRight);
        assert.strictEqual(res.rebase.wrongSettled, res.shelf.wrongSettled);
        assert.strictEqual(res.rebase.origRecoverablePostEdit, res.shelf.origRecoverablePostEdit);
        assert.strictEqual(res.rebase.origRecoverablePostRead, res.shelf.origRecoverablePostRead);
      }
      if (cfg.editRule === 'majority3') {
        assert.strictEqual(res.silent.falseAgrees, 0);
        assert.strictEqual(res.silent.bReconstructErr, 0);
      }
      if (cfg.laterKind === 'replayB') {
        assert.strictEqual(res.silent.replayConflicts, res.silent.falseAgrees);
      }
      assert.ok(res.silent.extraLetterTicks <= res.pinned.extraLetterTicks);
      assert.ok(res.pinned.extraLetterTicks <= res.shelf.extraLetterTicks);
    }
  });
});

// 10. Unknown mode throws
check('unknown mode throws', () => {
  assert.throws(() => M.runField('unknown', M.DEFAULT_CONFIG), /Unknown rebase mode/);
});

// 11. Optional robust suite (REBASE_ROBUST=1)
if (ROBUST) {
  check('keyed mean over 600,000 draws (seeds 41..1040, ticks 1..600, tag 12) is unbiased', () => {
    let sum = 0;
    for (let s = 41; s <= 1040; s++) {
      for (let t = 1; t <= 600; t++) sum += M.keyed(s, t, 12);
    }
    near(sum / 600000, 0.5, 0.005);
  });

  const blocks = [1001, 2001, 7001, 13001, 23001, 37001, 51001, 91001];
  blocks.forEach((startSeed) => {
    check('fresh 1,000-field block ' + startSeed + ' holds replaceC ordering and zero-fabrication', () => {
      const b = M.runBatch(Object.assign({}, M.PRESETS.replaceC, { seed: startSeed }), 1000);
      assert.ok(b.modes.silent.falseAgrees > 0);
      ['pinned', 'rebase', 'abstain', 'shelf'].forEach((m) => {
        assert.strictEqual(b.modes[m].falseAgrees, 0);
        assert.strictEqual(b.modes[m].staleDiffers, 0);
        assert.strictEqual(b.modes[m].bReconstructErr, 0);
      });
      assert.ok(b.modes.rebase.extraLetterTicks < b.modes.pinned.extraLetterTicks);
      assert.ok(b.modes.pinned.extraLetterTicks < b.modes.shelf.extraLetterTicks);
      assert.ok(b.modes.abstain.wrongSettled <= b.modes.rebase.wrongSettled);
    });
  });

  check('10,000-field majority3 keeps silent.falseAgrees === 0', () => {
    const b = M.runBatch(Object.assign({}, M.PRESETS.majority3, { seed: 1 }), 10000);
    assert.strictEqual(b.modes.silent.falseAgrees, 0);
    assert.ok(b.modes.silent.staleDiffers > 0);
    assert.strictEqual(b.modes.rebase.staleDiffers, 0);
  });

  check('10,000-field replay matches silent.replayConflicts === silent.falseAgrees', () => {
    const b = M.runBatch(Object.assign({}, M.PRESETS.replay, { seed: 1 }), 10000);
    assert.ok(b.modes.silent.replayConflicts > 0);
    assert.strictEqual(b.modes.silent.replayConflicts, b.modes.silent.falseAgrees);
    assert.strictEqual(b.modes.rebase.replayConflicts, 0);
  });
}

console.log('bench/rebase: ' + passed + ' checks passed' + (ROBUST ? ' (robust).' : '.'));

