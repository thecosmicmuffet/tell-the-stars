'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const M = require('./model.js');

const ROBUST = process.env.CHAIN_ROBUST === '1';
let passed = 0;

function check(name, fn) {
  fn();
  passed += 1;
  console.log('ok ' + passed + ' - ' + name);
}

function near(a, b, eps, msg) {
  assert.ok(Math.abs(a - b) <= (eps === undefined ? 1e-9 : eps),
    (msg || 'expected near') + ': ' + a + ' vs ' + b);
}

function rounded(value) {
  return Number(value.toFixed(3));
}

function expectRounded(actual, expected, label) {
  Object.keys(expected).forEach((key) => {
    assert.strictEqual(rounded(actual[key]), expected[key], label + ': ' + key);
  });
}

function onePositionCustom() {
  return {
    orig: [0], a0: [0], b: [1], c: [0], d: [1], e: [0],
    line1: [0], line2: [1]
  };
}

function twoPositionCustom() {
  return {
    orig: [0, 1], a0: [0, 1], b: [0, 1], c: [1, 1], d: [1, 2], e: [0, 1],
    line1: [1, 1], line2: [1, 2]
  };
}

function loadModelVariant(needle, replacement) {
  const modelPath = path.join(__dirname, 'model.js');
  let source = fs.readFileSync(modelPath, 'utf8');
  assert.strictEqual(source.split(needle).length - 1, 1, 'variant needle count');
  source = source.replace(needle, replacement);
  const mod = { exports: {} };
  const localRequire = (id) => (
    id === '../rebase/model.js' ? require(path.join(__dirname, '../rebase/model.js')) : require(id)
  );
  new Function('module', 'exports', 'require', source)(mod, mod.exports, localRequire);
  return mod.exports;
}

function voteWinners(position) {
  const groups = {};
  Object.keys(position.sources).forEach((key) => {
    const value = position.sources[key];
    if (!groups[value]) groups[value] = [];
    groups[value].push(key);
  });
  const values = Object.keys(groups).map(Number).sort((a, b) => a - b);
  const max = values.reduce((best, value) => Math.max(best, groups[value].length), 0);
  return values.filter((value) => groups[value].length === max);
}

function seededField(raw, index) {
  const base = M.normalizeConfig(raw);
  const p = JSON.parse(JSON.stringify(base));
  p.seed = (base.seed + 1000003 * index) % 1000000;
  const ps = M.buildPassages(p, null);
  return { p, ps };
}

check('alphabet has 22 unique symbols and slips stay in range', () => {
  assert.strictEqual(M.ALPHABET.length, 22);
  assert.strictEqual(new Set(M.ALPHABET).size, 22);
  for (let s = 0; s < 22; s += 1) {
    [0, 0.25, 0.5, 0.999999].forEach((u) => {
      const out = M.slipSymbol(s, u, false);
      assert.notStrictEqual(out, s);
      assert.ok(out >= 0 && out < 22);
    });
    const lookalike = M.slipSymbol(s, 0.5, true);
    assert.notStrictEqual(lookalike, s);
    assert.strictEqual(M.slipSymbol(lookalike, 0.5, true), s);
  }
});

check('keyed hash is deterministic and unbiased over 10,000 draws', () => {
  let sum = 0;
  for (let i = 0; i < 10000; i += 1) {
    const a = M.keyed(41 + (i % 100), Math.floor(i / 100), 12);
    assert.strictEqual(a, M.keyed(41 + (i % 100), Math.floor(i / 100), 12));
    assert.ok(a >= 0 && a < 1);
    sum += a;
  }
  near(sum / 10000, 0.5, 0.02);
});

check('normalizeConfig preserves zeros and orders the five ticks', () => {
  const zero = M.normalizeConfig({
    seed: 0, length: 1, collateTick: 0, edit1Tick: 0, handoffTick: 0,
    edit2Tick: 0, readTick: 0, driftProb: 0, driftLater: 0,
    editProb: 0, handoffLoss: 0, lookalike: false
  });
  assert.strictEqual(zero.seed, 0);
  assert.strictEqual(zero.collateTick, 0);
  assert.strictEqual(zero.readTick, 0);
  assert.strictEqual(zero.driftProb, 0);
  assert.strictEqual(zero.driftLater, 0);
  assert.strictEqual(zero.editProb, 0);
  assert.strictEqual(zero.handoffLoss, 0);
  assert.strictEqual(zero.lookalike, false);
  const ordered = M.normalizeConfig({
    collateTick: 500, edit1Tick: 400, handoffTick: 450, edit2Tick: 425, readTick: 400
  });
  assert.deepStrictEqual(
    [ordered.collateTick, ordered.edit1Tick, ordered.handoffTick, ordered.edit2Tick, ordered.readTick],
    [500, 500, 500, 500, 500]
  );
});

check('resolve follows attested aliases and rejects missing values and cycles', () => {
  const rec = M.initialRecord('rebase', 0, 0);
  assert.strictEqual(M.resolve(rec, 'A0'), 0);
  assert.strictEqual(M.resolve(rec, 'B'), 0);
  assert.strictEqual(M.resolve(rec, 'L0'), 0);
  rec.currentVersion = 'L1';
  rec.current = 1;
  assert.strictEqual(M.resolve(rec, 'A0'), null);
  const cyclic = {
    currentVersion: 'L2', current: 0, cells: {}, aliases: { X: 'Y', Y: 'X' }
  };
  assert.strictEqual(M.resolve(cyclic, 'X'), null);
  assert.strictEqual(M.resolve(cyclic, 'missing'), null);
});

check('handoff deep-copies the record and loss deletes cells without fabrication', () => {
  const records = [M.initialRecord('rebase', 0, 1)];
  const copied = M.handoff(records, { seed: 1, handoffLoss: 0 });
  assert.notStrictEqual(copied.records, records);
  assert.notStrictEqual(copied.records[0].cells, records[0].cells);
  copied.records[0].cells.B = 9;
  assert.strictEqual(records[0].cells.B, 1);
  const lost = M.handoff(records, { seed: 1, handoffLoss: 1 });
  assert.strictEqual(lost.lost, 1);
  assert.strictEqual(M.resolve(lost.records[0], 'B'), null);
  assert.strictEqual(records[0].cells.B, 1);
});

check('one-position hand trace matches flags, recovery, choices, and exact costs', () => {
  const all = M.runAll({ length: 1, laterKind: 'independent' }, true, onePositionCustom());
  const rebase = all.rebase;
  assert.strictEqual(rebase.extraLetterTicks, 300);
  assert.deepStrictEqual(rebase.phaseCells, [1, 1, 1, 1]);
  assert.strictEqual(rebase.falseAgrees, 0);
  assert.strictEqual(rebase.staleDiffers, 0);
  assert.strictEqual(rebase.historyLost, 0);
  assert.strictEqual(rebase.provenanceGaps, 0);
  assert.strictEqual(rebase.origRecoverablePreLater, 1);
  assert.strictEqual(rebase.origRecoverablePostLater, 1);
  assert.strictEqual(rebase.chosenRight, 1);
  assert.strictEqual(rebase.settled, 1);
  assert.strictEqual(rebase.wrongSettled, 0);
  assert.strictEqual(rebase.baseVersionMax, 1);
  assert.strictEqual(rebase.positions[0].flag, 'agrees');
  assert.deepStrictEqual(rebase.positions[0].sources, { A0: 0, B: 1, E: 0 });

  const keeper = all.keeper;
  assert.strictEqual(keeper.extraLetterTicks, 300);
  assert.deepStrictEqual(keeper.phaseCells, rebase.phaseCells);
  assert.deepStrictEqual(keeper.positions[0].cells, rebase.positions[0].cells);
  assert.strictEqual(keeper.positions[0].flag, 'agrees');
  assert.deepStrictEqual(keeper.positions[0].sources, { A0: 0, B: 1, E: 0, K: 1 });
  assert.strictEqual(keeper.chosenRight, 0);
  assert.strictEqual(keeper.wrongSettled, 1);
  assert.strictEqual(keeper.choiceDeltaVsRebase, 1);
  assert.strictEqual(keeper.supportDeltaVsRebase, 0);

  assert.strictEqual(all.abstain.chosenRight, 0);
  assert.strictEqual(all.abstain.settled, 0);
  assert.strictEqual(all.abstain.wrongSettled, 0);
  assert.strictEqual(all.abstain.abstained, 1);

  assert.strictEqual(all.silent.extraLetterTicks, 300);
  assert.strictEqual(all.silent.falseAgrees, 0);
  assert.strictEqual(all.silent.staleDiffers, 1);
  assert.strictEqual(all.silent.a0Errors, 1);
  assert.strictEqual(all.silent.historyLost, 2);
  assert.strictEqual(all.silent.chosenRight, 0);
  assert.strictEqual(all.silent.wrongSettled, 1);
  assert.strictEqual(all.silent.origRecoverablePreLater, 0);
  assert.strictEqual(all.silent.origRecoverablePostLater, 1);

  assert.strictEqual(all.pinned.extraLetterTicks, 375);
  assert.strictEqual(all.shelf.extraLetterTicks, 375);
  assert.strictEqual(all.pinned.chosenRight, 1);
  assert.strictEqual(all.shelf.chosenRight, 1);
});

check('two-position false-agreement trace matches exact counts and letter-ticks', () => {
  const all = M.runAll({ length: 2, laterKind: 'none' }, true, twoPositionCustom());
  expectRounded(all.silent, {
    falseAgrees: 2, staleDiffers: 0, a0Errors: 2, bErrors: 2,
    historyLost: 4, chosenRight: 0, settled: 2, wrongSettled: 2,
    extraLetterTicks: 0
  }, 'silent hand trace');
  expectRounded(all.rebase, {
    falseAgrees: 0, staleDiffers: 0, a0Errors: 0, bErrors: 0,
    historyLost: 0, provenanceGaps: 0, chosenRight: 2, settled: 2,
    wrongSettled: 0, extraLetterTicks: 225, baseVersionMax: 2
  }, 'rebase hand trace');
  assert.deepStrictEqual(all.rebase.phaseCells, [0, 1, 1, 2]);
  assert.strictEqual(all.pinned.extraLetterTicks, 450);
  assert.strictEqual(all.shelf.extraLetterTicks, 1050);
  assert.strictEqual(all.pinned.chosenRight, 2);
  assert.strictEqual(all.shelf.chosenRight, 2);
  assert.strictEqual(all.keeper.extraLetterTicks, 225);
  assert.strictEqual(all.keeper.choiceDeltaVsRebase, 0);
  assert.strictEqual(all.keeper.supportDeltaVsRebase, 0);
  assert.strictEqual(all.abstain.chosenRight, 2);
  assert.strictEqual(all.abstain.settled, 2);
  assert.strictEqual(all.abstain.abstained, 0);
});

check('lossy handoff stays unknown in honest worlds and abstains without inventing B', () => {
  const all = M.runAll({ length: 1, laterKind: 'independent', handoffLoss: 1 }, true, onePositionCustom());
  expectRounded(all.rebase, {
    extraLetterTicks: 275, handoffLostLetters: 1, falseAgrees: 0,
    staleDiffers: 0, a0Errors: 0, bErrors: 0, a0Lost: 0, bLost: 1,
    historyLost: 0, provenanceGaps: 1, degraded: 1,
    chosenRight: 1, settled: 1, wrongSettled: 0
  }, 'lossy rebase');
  assert.deepStrictEqual(all.rebase.phaseCells, [1, 1, 0, 1]);
  assert.strictEqual(all.rebase.positions[0].flag, 'unknown');
  assert.deepStrictEqual(all.rebase.positions[0].sources, { A0: 0, E: 0 });
  expectRounded(all.abstain, {
    extraLetterTicks: 275, provenanceGaps: 1, degraded: 1,
    chosenRight: 0, settled: 0, wrongSettled: 0, abstained: 1
  }, 'lossy abstain');
  expectRounded(all.silent, {
    extraLetterTicks: 200, handoffLostLetters: 1, staleDiffers: 1,
    bLost: 1, degraded: 0, chosenRight: 0, settled: 0, wrongSettled: 0
  }, 'lossy silent');
  assert.deepStrictEqual(all.keeper.positions[0].sources, { A0: 0, E: 0, K: 1 });
  assert.strictEqual(all.keeper.extraLetterTicks, all.rebase.extraLetterTicks);
});

check('custom witnesses are not mutated and repeated runs are byte-deterministic', () => {
  const custom = twoPositionCustom();
  const before = JSON.stringify(custom);
  const config = { length: 2, laterKind: 'independent', seed: 19 };
  const first = M.runAll(config, true, custom);
  const second = M.runAll(config, true, custom);
  assert.strictEqual(JSON.stringify(custom), before);
  assert.strictEqual(JSON.stringify(first), JSON.stringify(second));
});

check('frozen fields agree across silent, pinned, rebase, and shelf', () => {
  for (let seed = 1; seed <= 10; seed += 1) {
    const all = M.runAll({ seed, editRule: 'none' }, false, null);
    ['chosenRight', 'settled', 'wrongSettled', 'supportTotal',
      'origRecoverablePreLater', 'origRecoverablePostLater'].forEach((key) => {
      assert.strictEqual(all.silent[key], all.rebase[key], 'silent ' + key);
      assert.strictEqual(all.pinned[key], all.rebase[key], 'pinned ' + key);
      assert.strictEqual(all.shelf[key], all.rebase[key], 'shelf ' + key);
    });
    assert.strictEqual(all.silent.extraLetterTicks, all.rebase.extraLetterTicks);
    assert.strictEqual(all.pinned.extraLetterTicks, all.rebase.extraLetterTicks);
    assert.strictEqual(all.shelf.extraLetterTicks, 7200);
    assert.strictEqual(all.rebase.baseVersionMax, 0);
    ['pinned', 'rebase', 'shelf'].forEach((mode) => {
      assert.strictEqual(all[mode].falseAgrees, 0);
      assert.strictEqual(all[mode].staleDiffers, 0);
    });
  }
});

check('zero drift gives zero rebase cost and exposes only the keeper vote', () => {
  const all = M.runAll({ seed: 7, driftProb: 0, driftLater: 0 }, false, null);
  M.MODES.forEach((mode) => assert.strictEqual(all[mode].chosenRight, 24));
  assert.strictEqual(all.silent.extraLetterTicks, 0);
  assert.strictEqual(all.pinned.extraLetterTicks, 0);
  assert.strictEqual(all.rebase.extraLetterTicks, 0);
  assert.strictEqual(all.abstain.extraLetterTicks, 0);
  assert.strictEqual(all.shelf.extraLetterTicks, 7200);
  assert.strictEqual(all.rebase.supportTotal, 72);
  assert.strictEqual(all.keeper.supportTotal, 96);
  assert.strictEqual(all.keeper.supportDeltaVsRebase, 24);
  assert.strictEqual(all.keeper.choiceDeltaVsRebase, 0);
});

check('lossless presets preserve witnesses, choices, flags, and cost ordering', () => {
  M.EDIT_RULES.forEach((editRule) => {
    M.LATER_KINDS.forEach((laterKind) => {
      for (let seed = 1; seed <= 10; seed += 1) {
        const all = M.runAll({ seed, editRule, laterKind }, false, null);
        ['pinned', 'rebase', 'keeper', 'abstain', 'shelf'].forEach((mode) => {
          ['falseAgrees', 'staleDiffers', 'a0Errors', 'bErrors', 'a0Lost',
            'bLost', 'historyLost', 'provenanceGaps', 'replayConflicts'].forEach((key) => {
            assert.strictEqual(all[mode][key], 0, editRule + '/' + laterKind + '/' + seed + '/' + mode + '/' + key);
          });
        });
        ['chosenRight', 'settled', 'wrongSettled', 'supportTotal',
          'origRecoverablePreLater', 'origRecoverablePostLater'].forEach((key) => {
          assert.strictEqual(all.pinned[key], all.rebase[key]);
          assert.strictEqual(all.shelf[key], all.rebase[key]);
        });
        assert.ok(all.rebase.extraLetterTicks <= all.pinned.extraLetterTicks);
        assert.ok(all.pinned.extraLetterTicks <= all.shelf.extraLetterTicks);
        ['extraLetterTicks', 'falseAgrees', 'staleDiffers', 'a0Errors', 'bErrors',
          'historyLost', 'provenanceGaps'].forEach((key) => {
          assert.strictEqual(all.keeper[key], all.rebase[key]);
          assert.strictEqual(all.abstain[key], all.rebase[key]);
        });
        assert.ok(all.abstain.wrongSettled <= all.rebase.wrongSettled);
        assert.strictEqual(all.abstain.abstained, 24 - all.abstain.settled);
      }
    });
  });
});

check('published default 1,000-field ensemble matches every quoted figure', () => {
  const out = M.runBatch({ seed: 1 }, 1000);
  expectRounded(out.silent, {
    falseAgrees: 3.429, staleDiffers: 3.435, a0Errors: 10.393, bErrors: 3.429,
    origRecoverablePreLater: 19.093, origRecoverablePostLater: 22.752,
    chosenRight: 18.766, settled: 21.289, wrongSettled: 3.568,
    extraLetterTicks: 3138.3
  }, 'default silent');
  expectRounded(out.pinned, {
    chosenRight: 22.904, settled: 20.545, wrongSettled: 0.230,
    origRecoverablePreLater: 23.899, origRecoverablePostLater: 23.974,
    extraLetterTicks: 8538.3
  }, 'default pinned');
  expectRounded(out.rebase, {
    chosenRight: 22.904, settled: 20.545, wrongSettled: 0.230,
    origRecoverablePreLater: 23.899, origRecoverablePostLater: 23.974,
    supportTotal: 54.594, extraLetterTicks: 4888.275
  }, 'default rebase');
  expectRounded(out.keeper, {
    chosenRight: 22.937, settled: 22.972, wrongSettled: 0.283,
    supportTotal: 72.301, extraLetterTicks: 4888.275,
    choiceDeltaVsRebase: 0.235, supportDeltaVsRebase: 17.707,
    newlySettledVsRebase: 2.427
  }, 'default keeper');
  expectRounded(out.abstain, {
    chosenRight: 20.540, settled: 10.049, wrongSettled: 0.001,
    abstained: 13.951, extraLetterTicks: 4888.275
  }, 'default abstain');
  expectRounded(out.shelf, {
    chosenRight: 22.904, settled: 20.545, wrongSettled: 0.230,
    extraLetterTicks: 12600
  }, 'default shelf');
  ['pinned', 'rebase', 'keeper', 'abstain', 'shelf'].forEach((mode) => {
    ['falseAgrees', 'staleDiffers', 'a0Errors', 'bErrors', 'historyLost', 'provenanceGaps']
      .forEach((key) => assert.strictEqual(out[mode][key], 0));
  });
  M.MODES.forEach((mode) => {
    const result = out[mode];
    assert.strictEqual(result.phaseCells.length, 4);
    assert.deepStrictEqual(result.phaseSpans, [150, 50, 25, 75]);
    const occupied = result.phaseCells.reduce((sum, cells, phase) => (
      sum + cells * result.phaseSpans[phase]
    ), 0);
    near(occupied, result.extraLetterTicks, 1e-9, 'phase occupancy: ' + mode);
  });
});

check('default replace makes K equal D and the D-vote control exact', () => {
  const D = loadModelVariant(
    "if (mode === 'keeper') sources.K = rec.current;",
    "if (mode === 'keeper') sources.K = ps.d[l];"
  );
  let positions = 0;
  for (let i = 0; i < 1000; i += 1) {
    const field = seededField({ seed: 1 }, i);
    const all = M.runAll(field.p, true, field.ps);
    const dField = D.runField('keeper', field.p, true, field.ps);
    for (let l = 0; l < 24; l += 1) {
      const k = all.keeper.positions[l];
      const d = dField.positions[l];
      assert.strictEqual(k.line1, field.ps.c[l]);
      assert.strictEqual(k.line2, field.ps.d[l]);
      assert.strictEqual(k.current, field.ps.d[l]);
      assert.strictEqual(k.sources.K, field.ps.d[l]);
      assert.strictEqual(d.chosen, k.chosen);
      assert.strictEqual(d.support, k.support);
      assert.strictEqual(d.settled, k.settled);
      assert.strictEqual(d.wrongSettled, k.wrongSettled);
      assert.deepStrictEqual(d.sources, k.sources);
      positions += 1;
    }
  }
  assert.strictEqual(positions, 24000);
});

check('settlement rules cover tied maxima and lossless abstention', () => {
  const hand = M.runAll({ length: 1, seed: 19 }, true, onePositionCustom());
  assert.deepStrictEqual(voteWinners(hand.keeper.positions[0]), [0, 1]);
  assert.strictEqual(hand.keeper.positions[0].settled, true);
  assert.strictEqual(hand.keeper.positions[0].chosen, 1);
  let changed = 0;
  let tiedChanged = 0;
  let keeperTied = 0;
  let rebaseTied = 0;
  let abstainRuleMismatches = 0;
  let abstainSettled = 0;
  let abstainSettledRight = 0;
  let abstainSettledWrong = 0;
  let abstained = 0;
  let provisionalRight = 0;
  let newlySettled = 0;
  let newlySettledRight = 0;
  let newlySettledWrong = 0;
  let newlySettledKeptChoice = 0;
  for (let i = 0; i < 1000; i += 1) {
    const field = seededField({ seed: 1 }, i);
    const all = M.runAll(field.p, true, field.ps);
    for (let l = 0; l < 24; l += 1) {
      const k = all.keeper.positions[l];
      const r = all.rebase.positions[l];
      const a = all.abstain.positions[l];
      if (k.chosen !== r.chosen) {
        changed += 1;
        if (voteWinners(k).length > 1) tiedChanged += 1;
      }
      if (k.settled && voteWinners(k).length > 1) keeperTied += 1;
      if (r.settled && voteWinners(r).length > 1) rebaseTied += 1;
      if (k.settled && !r.settled) {
        newlySettled += 1;
        if (k.chosenRight) newlySettledRight += 1;
        if (k.wrongSettled) newlySettledWrong += 1;
        if (k.chosen === r.chosen) newlySettledKeptChoice += 1;
      }
      const allAgree = field.ps.a0[l] === field.ps.b[l] && field.ps.b[l] === field.ps.e[l];
      if (a.settled !== allAgree) abstainRuleMismatches += 1;
      if (a.settled) {
        abstainSettled += 1;
        if (a.chosenRight) abstainSettledRight += 1;
        if (a.wrongSettled) abstainSettledWrong += 1;
      }
      if (a.abstained) {
        abstained += 1;
        if (a.chosenRight) provisionalRight += 1;
      }
    }
  }
  assert.deepStrictEqual({
    changed, tiedChanged, keeperTied, rebaseTied, abstainRuleMismatches,
    abstainSettled, abstainSettledRight, abstainSettledWrong, abstained, provisionalRight,
    newlySettled, newlySettledRight, newlySettledWrong, newlySettledKeptChoice
  }, {
    changed: 235, tiedChanged: 235, keeperTied: 235, rebaseTied: 0,
    abstainRuleMismatches: 0, abstainSettled: 10049, abstainSettledRight: 10048,
    abstainSettledWrong: 1, abstained: 13951, provisionalRight: 10492,
    newlySettled: 2427, newlySettledRight: 2341, newlySettledWrong: 86,
    newlySettledKeptChoice: 2427
  });
  const tieOpen = loadModelVariant(
    'if (corroborated) {',
    "if (corroborated && (mode !== 'keeper' || winners.length === 1)) {"
  );
  const diagnostic = tieOpen.runBatch({ seed: 1 }, 1000);
  expectRounded(diagnostic.rebase, { settled: 20.545, wrongSettled: 0.230 }, 'tie-open rebase');
  expectRounded(diagnostic.keeper, {
    chosenRight: 22.937, settled: 22.737, wrongSettled: 0.182
  }, 'tie-open keeper');
});

check('evaluator moves and detected slips retain their stated limits', () => {
  function majorityHanded(c) {
    const p = M.normalizeConfig({ length: 1, editRule: 'majority', laterKind: 'independent', seed: 1 });
    const custom = { orig: [0], a0: [0], b: [0], c: [c], d: [1], e: [0] };
    const ps = M.buildPassages(p, custom);
    const records = [M.initialRecord('keeper', ps.a0[0], ps.b[0])];
    M.applyMove(records, ps.line1, 'L1', p.edit1Tick, 'C', 'keeper', ps.edit1Count > 0);
    const handed = M.handoff(records, p).records;
    const beforeSecond = JSON.parse(JSON.stringify(handed));
    M.applyMove(handed, ps.line2, 'L2', p.edit2Tick, 'D', 'keeper', ps.edit2Count > 0);
    return { ps, beforeSecond, afterSecond: handed };
  }
  const c1 = majorityHanded(1);
  const c2 = majorityHanded(2);
  assert.strictEqual(JSON.stringify(c1.beforeSecond), JSON.stringify(c2.beforeSecond));
  assert.strictEqual(c1.afterSecond[0].current, 1);
  assert.strictEqual(c2.afterSecond[0].current, 0);
  const detected = [M.initialRecord('rebase', 0, 1)];
  M.applyMove(detected, [2], 'L1', 450, 'C', 'rebase', true);
  assert.strictEqual(M.resolve(detected[0], 'L0'), 0);
  assert.strictEqual(detected[0].current, 2);
  assert.strictEqual(detected[0].edges[0].editor, 'C');
  assert.strictEqual(detected[0].edges[0].changed, true);
  let edgeCount = 0;
  for (let seed = 1; seed <= 10; seed += 1) {
    const all = M.runAll({ seed, editRule: 'unauthored' }, true, null);
    all.rebase.positions.forEach((position) => position.edges.forEach((edge) => {
      edgeCount += 1;
      assert.ok(edge.editor === 'C' || edge.editor === 'D');
    }));
  }
  assert.strictEqual(edgeCount, 480);
});

check('seed captions and frozen controls use their stated inputs', () => {
  const expectedSeeds = [1, 4, 7, 10, 13, 16, 19, 22, 25, 28];
  const actualSeeds = expectedSeeds.map((unused, i) => (1 + 1000003 * i) % 1000000);
  assert.deepStrictEqual(actualSeeds, expectedSeeds);
  assert.strictEqual((1 + 1000003 * 999) % 1000000, 2998);
  assert.strictEqual(M.normalizeConfig({}).seed, 1);
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  assert.ok(html.includes('seed step 3 modulo 1,000,000'));
  assert.ok(!html.includes('seed step 1,000,003'));
  assert.ok(html.includes("frozen:{seed:7,editRule:'none'}"));
  let positions = 0;
  for (let i = 0; i < 1000; i += 1) {
    const field = seededField({ seed: 7, editRule: 'none' }, i);
    const all = M.runAll(field.p, true, field.ps);
    for (let l = 0; l < 24; l += 1) {
      const k = all.keeper.positions[l];
      assert.strictEqual(k.current, field.ps.a0[l]);
      assert.strictEqual(k.sources.K, field.ps.a0[l]);
      positions += 1;
    }
  }
  assert.strictEqual(positions, 24000);
  const seed1 = M.runBatch({ seed: 1, editRule: 'none' }, 1000);
  expectRounded(seed1.rebase, { chosenRight: 21.373 }, 'frozen seed 1 rebase');
  expectRounded(seed1.keeper, {
    chosenRight: 18.077, wrongSettled: 5.923
  }, 'frozen seed 1 keeper');
});

check('published frozen control matches every quoted figure', () => {
  const out = M.runBatch({ seed: 7, editRule: 'none' }, 1000);
  expectRounded(out.rebase, {
    chosenRight: 21.375, settled: 20.543, wrongSettled: 0.230,
    supportTotal: 54.591, extraLetterTicks: 3138
  }, 'frozen rebase');
  expectRounded(out.keeper, {
    chosenRight: 18.081, settled: 24, wrongSettled: 5.919,
    supportTotal: 75.137, extraLetterTicks: 3138,
    choiceDeltaVsRebase: 3.454, supportDeltaVsRebase: 20.546,
    newlySettledVsRebase: 3.457
  }, 'frozen keeper');
  assert.strictEqual(rounded(out.shelf.extraLetterTicks), 7200);
});

check('published replay control matches every quoted figure', () => {
  const out = M.runBatch({ seed: 1, laterKind: 'replayB' }, 1000);
  expectRounded(out.silent, {
    falseAgrees: 3.429, replayConflicts: 3.429, chosenRight: 18.040,
    settled: 16.974, wrongSettled: 3.447
  }, 'replay silent');
  expectRounded(out.rebase, {
    replayConflicts: 0, chosenRight: 21.349, settled: 13.539,
    wrongSettled: 0.068, supportTotal: 37.539
  }, 'replay rebase');
  expectRounded(out.keeper, {
    replayConflicts: 0, chosenRight: 21.349, settled: 20.471,
    wrongSettled: 0.195, supportTotal: 54.581,
    choiceDeltaVsRebase: 0, supportDeltaVsRebase: 17.042,
    newlySettledVsRebase: 6.932
  }, 'replay keeper');
  ['pinned', 'rebase', 'keeper', 'abstain', 'shelf'].forEach((mode) => {
    assert.strictEqual(out[mode].replayConflicts, 0);
  });
});

check('published lossy-handoff control matches every quoted figure', () => {
  const out = M.runBatch({ seed: 1, handoffLoss: 0.25 }, 1000);
  expectRounded(out.rebase, {
    falseAgrees: 0, staleDiffers: 0, a0Errors: 0, bErrors: 0,
    a0Lost: 2.579, bLost: 2.597, historyLost: 2.579,
    degraded: 4.108, provenanceGaps: 4.108, chosenRight: 22.633,
    settled: 19.222, wrongSettled: 0.168, extraLetterTicks: 4473.55
  }, 'lossy rebase');
  expectRounded(out.abstain, {
    provenanceGaps: 4.108, degraded: 4.108, chosenRight: 20.380,
    settled: 9.445, wrongSettled: 0.001, abstained: 14.555,
    extraLetterTicks: 4473.55
  }, 'lossy abstain');
  expectRounded(out.silent, { bLost: 2.576, degraded: 0 }, 'lossy silent');
  expectRounded(out.keeper, {
    supportDeltaVsRebase: 17.452, newlySettledVsRebase: 3.115,
    wrongSettled: 0.239, extraLetterTicks: 4473.55
  }, 'lossy keeper');
});

check('published majority-edit control matches every quoted figure', () => {
  const out = M.runBatch({ seed: 1, editRule: 'majority' }, 1000);
  expectRounded(out.silent, {
    falseAgrees: 0.089, staleDiffers: 3.338, chosenRight: 22.841,
    settled: 21.883, wrongSettled: 0.277
  }, 'majority silent');
  expectRounded(out.rebase, {
    chosenRight: 22.864, settled: 20.545, wrongSettled: 0.230,
    extraLetterTicks: 3207.825
  }, 'majority rebase');
  expectRounded(out.keeper, {
    chosenRight: 22.095, settled: 23.804, wrongSettled: 1.897,
    extraLetterTicks: 3207.825, choiceDeltaVsRebase: 1.050,
    supportDeltaVsRebase: 22.640, newlySettledVsRebase: 3.259
  }, 'majority keeper');
});

check('live page has computed regions, narrow hints, valid script, and no emphasis dashes', () => {
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  assert.ok(html.includes('<script src="../rebase/model.js"></script>'));
  assert.ok(html.includes('<script src="model.js"></script>'));
  ['reading-body', 'storage-body', 'occupancy', 'letters', 'ledger-body', 'record', 'mode', 'position']
    .forEach((id) => assert.ok(html.includes('id="' + id + '"'), id));
  assert.ok(html.includes('Z_KEEPER_AS_WITNESS'));
  assert.ok(html.includes("K is therefore D's reading under K's name."));
  assert.ok(html.includes('All 0.235 changed choices are tied maxima.'));
  assert.ok(html.includes('The evaluator supplies both editorial moves.'));
  assert.ok(html.includes('Unauthored slips model detected changes'));
  assert.ok(html.includes('Tied maxima. Current display'));
  assert.ok(!html.includes('Current display is not an independent witness'));
  assert.ok(html.includes('finalSources'));
  assert.ok(html.includes('@media(max-width:1100px)'));
  assert.ok(html.includes('@media(max-width:620px)'));
  assert.ok((html.match(/class="scroll-hint"/g) || []).length >= 3);
  assert.ok(html.includes('overflow-x:auto'));
  assert.ok(!html.includes('\u2014') && !html.includes('\u2013'));
  assert.ok(!/<strong|<em|<b[ >]/.test(html));
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.strictEqual(scripts.length, 1);
  new vm.Script(scripts[0][1], { filename: 'chain-inline.js' });
});

if (ROBUST) {
  check('robust independent 10,000-field ensemble matches published figures', () => {
    const out = M.runBatch({ seed: 100000 }, 10000);
    expectRounded(out.rebase, {
      origRecoverablePreLater: 23.907, origRecoverablePostLater: 23.977,
      chosenRight: 22.898, settled: 20.463, wrongSettled: 0.219,
      supportTotal: 54.542, extraLetterTicks: 4904.685
    }, 'robust rebase');
    expectRounded(out.keeper, {
      origRecoverablePreLater: 23.907, origRecoverablePostLater: 23.977,
      chosenRight: 22.899, settled: 22.964, wrongSettled: 0.303,
      supportTotal: 72.195, extraLetterTicks: 4904.685,
      choiceDeltaVsRebase: 0.248, supportDeltaVsRebase: 17.654,
      newlySettledVsRebase: 2.501
    }, 'robust keeper');
    assert.strictEqual(rounded(out.keeper.chosenRight - out.rebase.chosenRight), 0.001);
    assert.strictEqual(rounded(out.keeper.wrongSettled - out.rebase.wrongSettled), 0.084);
  });

  check('eight fresh blocks preserve canonical directions and reverse with ties open', () => {
    const tieOpen = loadModelVariant(
      'if (corroborated) {',
      "if (corroborated && (mode !== 'keeper' || winners.length === 1)) {"
    );
    const chosenDeltas = [];
    const wrongDeltas = [];
    const tieOpenWrong = [];
    const supportDeltas = [];
    const newlySettled = [];
    for (let i = 0; i < 8; i += 1) {
      const raw = { seed: 200000 + i * 100000 };
      const out = M.runBatch(raw, 1000);
      const adjusted = tieOpen.runBatch(raw, 1000);
      chosenDeltas.push(out.keeper.chosenRight - out.rebase.chosenRight);
      wrongDeltas.push(out.keeper.wrongSettled - out.rebase.wrongSettled);
      tieOpenWrong.push(adjusted.keeper.wrongSettled);
      supportDeltas.push(out.keeper.supportDeltaVsRebase);
      newlySettled.push(out.keeper.newlySettledVsRebase);
      assert.ok(out.keeper.supportDeltaVsRebase > 0);
      assert.ok(out.keeper.newlySettledVsRebase > 0);
      assert.ok(out.keeper.wrongSettled > out.rebase.wrongSettled);
      assert.ok(adjusted.keeper.wrongSettled < out.rebase.wrongSettled);
      assert.strictEqual(out.keeper.extraLetterTicks, out.rebase.extraLetterTicks);
      ['falseAgrees', 'staleDiffers', 'a0Errors', 'bErrors', 'historyLost', 'provenanceGaps']
        .forEach((key) => assert.strictEqual(out.keeper[key], 0));
    }
    assert.ok(chosenDeltas.some((x) => x < 0));
    assert.ok(chosenDeltas.some((x) => x > 0));
    assert.strictEqual(rounded(Math.min.apply(null, wrongDeltas)), 0.068);
    assert.strictEqual(rounded(Math.max.apply(null, wrongDeltas)), 0.109);
    assert.strictEqual(rounded(Math.min.apply(null, tieOpenWrong)), 0.171);
    assert.strictEqual(rounded(Math.max.apply(null, tieOpenWrong)), 0.198);
    assert.strictEqual(rounded(Math.min.apply(null, supportDeltas)), 17.551);
    assert.strictEqual(rounded(Math.max.apply(null, supportDeltas)), 17.782);
    assert.strictEqual(rounded(Math.min.apply(null, newlySettled)), 2.470);
    assert.strictEqual(rounded(Math.max.apply(null, newlySettled)), 2.565);
  });

  check('robust unauthored and lookalike controls match published figures', () => {
    const unauthored = M.runBatch({ seed: 1, editRule: 'unauthored' }, 1000);
    expectRounded(unauthored.silent, {
      falseAgrees: 5.915, staleDiffers: 0.224, chosenRight: 13.558,
      wrongSettled: 6.290
    }, 'unauthored silent');
    expectRounded(unauthored.rebase, {
      chosenRight: 20.965, wrongSettled: 0.230, extraLetterTicks: 4464.3
    }, 'unauthored rebase');
    ['provenanceGaps', 'a0Errors', 'bErrors', 'historyLost'].forEach((key) => {
      assert.strictEqual(unauthored.rebase[key], 0, 'unauthored rebase ' + key);
    });
    expectRounded(unauthored.keeper, {
      chosenRight: 18.949, wrongSettled: 3.724,
      supportDeltaVsRebase: 11.809, choiceDeltaVsRebase: 2.107
    }, 'unauthored keeper');
    const lookalike = M.runBatch({ seed: 1, lookalike: true }, 1000);
    expectRounded(lookalike.silent, {
      falseAgrees: 4.486, staleDiffers: 4.531, chosenRight: 17.994,
      wrongSettled: 6.006
    }, 'lookalike silent');
    expectRounded(lookalike.rebase, {
      chosenRight: 20.315, wrongSettled: 3.685, extraLetterTicks: 3909.675
    }, 'lookalike rebase');
    expectRounded(lookalike.keeper, {
      chosenRight: 20.253, wrongSettled: 3.747,
      supportDeltaVsRebase: 16.201, choiceDeltaVsRebase: 5.012
    }, 'lookalike keeper');
    expectRounded(lookalike.abstain, { wrongSettled: 0.387 }, 'lookalike abstain');
  });

  check('robust loss fuzz never turns honest loss into false reconstruction', () => {
    [0, 0.1, 0.5, 1].forEach((handoffLoss) => {
      M.EDIT_RULES.forEach((editRule) => {
        for (let seed = 1; seed <= 10; seed += 1) {
          const all = M.runAll({ seed, editRule, handoffLoss }, false, null);
          ['pinned', 'rebase', 'keeper', 'abstain', 'shelf'].forEach((mode) => {
            ['falseAgrees', 'staleDiffers', 'a0Errors', 'bErrors'].forEach((key) => {
              assert.strictEqual(all[mode][key], 0,
                handoffLoss + '/' + editRule + '/' + seed + '/' + mode + '/' + key);
            });
            assert.ok(all[mode].extraLetterTicks >= 0);
          });
          assert.ok(all.abstain.wrongSettled <= all.rebase.wrongSettled);
          assert.strictEqual(all.abstain.abstained, 24 - all.abstain.settled);
        }
      });
    });
  });
}

console.log(String(passed) + ' checks passed' + (ROBUST ? ' (robust)' : ''));
