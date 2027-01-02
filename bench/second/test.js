'use strict';

const assert = require('node:assert/strict');
const S = require('./model.js');

const ROBUST = process.env.SECOND_ROBUST === '1';
let passed = 0;

function check(name, fn) {
  fn();
  passed++;
  console.log('ok ' + passed + ' - ' + name);
}

function assertConservation(r) {
  assert.equal(r.asked, r.restored + r.leftOut + r.stillBlocked, r.mode + ': asked split');
  assert.ok(r.asked <= r.keptBack, r.mode + ': asked <= keptBack');
  assert.ok(r.soloRestored <= r.soloAsked, r.mode + ': soloRestored <= soloAsked');
  assert.ok(r.sojournersRestored <= r.sojournersAsked, r.mode + ': sojournersRestored <= sojournersAsked');
  assert.equal(r.companionAsks, r.companionDaysGiven + r.companionDeclines, r.mode + ': companion asks split');
  if (r.mode === 'none') {
    assert.equal(r.restored, 0);
    assert.equal(r.leftOut, r.asked);
    assert.equal(r.daysMoved, 0);
    assert.equal(r.companionAsks, 0);
  }
  if (r.mode === 'ordinance') {
    assert.equal(r.leftOut, 0);
    assert.equal(r.daysMoved, 0);
    assert.equal(r.displaced, 0);
    assert.equal(r.companionAsks, 0);
    assert.equal(r.openClaims, r.stillBlocked);
    assert.equal(r.noRemedy, 0);
  }
  if (r.mode === 'ordinance_record') {
    assert.equal(r.leftOut, 0);
    assert.equal(r.daysMoved, 0);
    assert.equal(r.displaced, 0);
    assert.equal(r.companionAsks, 0);
    assert.equal(r.openClaims, 0);
    assert.equal(r.noRemedy, r.stillBlocked);
  }
}

check('normalizeConfig preserves explicit zeros and defaults blanks', () => {
  const c = S.normalizeConfig({ seed: 0, keptBackProb: 0, shared: 0, wearPenalty: 0, moveThreshold: '' });
  assert.equal(c.seed, 0);
  assert.equal(c.keptBackProb, 0);
  assert.equal(c.shared, 0);
  assert.equal(c.wearPenalty, 0);
  assert.equal(c.moveThreshold, S.DEFAULT_CONFIG.moveThreshold);
});

check('hand-worked Trace A: solo absentee, forbearer, sojourner, and blocked second day', () => {
  const cfg = { moveThreshold: 2, wearPenalty: 0.5, maxWear: 2, recover: 0 };
  const custom = {
    people: [
      { baseYes: 0.9, isSojourner: false },
      { baseYes: 0.9, isSojourner: false },
      { baseYes: 0.2, isSojourner: true }
    ],
    // o=0: only P2 (sojourner) kept back & asks, able on day 2; P1 forbears; P0 present.
    // o=1: P0 and P2 kept back & ask; P0 blocked on day 2, P2 able; P1 present & displaced if moved.
    keptBack: [[false, false, true], [true, false, true]],
    forbore: [[false, true, false], [false, false, false]],
    asks: [[false, false, true], [true, false, true]],
    secondBlocked: [[false, false, false], [true, false, false]],
    moveDisplaced: [[false, false, false], [false, true, false]],
    volRolls: [
      [[0, 0, 0], [0, 0, 0], [0.5, 0.5, 0]],
      [[0, 0.5, 0], [0, 0, 0], [0, 0.5, 0]]
    ]
  };
  const out = S.runAll(cfg, custom);
  S.MODES.forEach((m) => assertConservation(out[m]));

  // none: asked=3, restored=0, leftOut=3, forbore=1
  assert.deepEqual([out.none.asked, out.none.forbore, out.none.restored, out.none.leftOut], [3, 1, 0, 3]);
  // move: o=0 does not move (1 < 2, P2 solo leftOut); o=1 moves (2 >= 2, P1 displaced, P0 stillBlocked, P2 restored)
  assert.deepEqual([out.move.daysMoved, out.move.displaced, out.move.restored, out.move.leftOut, out.move.stillBlocked, out.move.soloRestored], [1, 1, 1, 1, 1, 0]);
  // volunteer: o=0 P2 asks P0 (0.5 < 0.9, accepts, P2 restored); o=1 only P1 present, P0 asks P1 (0.5 < 0.9, accepts, P0 stillBlocked), P2 has no eligible companion -> leftOut
  assert.deepEqual([out.volunteer.companionAsks, out.volunteer.companionDaysGiven, out.volunteer.restored, out.volunteer.leftOut, out.volunteer.stillBlocked, out.volunteer.soloRestored], [2, 2, 1, 1, 1, 1]);
  // ordinance: both able askers restored (P2 twice), P0 stillBlocked -> openClaims=1, noRemedy=0
  assert.deepEqual([out.ordinance.restored, out.ordinance.stillBlocked, out.ordinance.soloRestored, out.ordinance.sojournersRestored, out.ordinance.openClaims, out.ordinance.noRemedy], [2, 1, 1, 2, 1, 0]);
  // ordinance_record: same restored, openClaims=0, noRemedy=1
  assert.deepEqual([out.ordinance_record.restored, out.ordinance_record.stillBlocked, out.ordinance_record.openClaims, out.ordinance_record.noRemedy], [2, 1, 0, 1]);
});

check('hand-worked Trace B: companion burnout under repeated volunteer asks', () => {
  const cfg = { maxWear: 1, wearPenalty: 0, recover: 0 };
  const custom = {
    people: [{ baseYes: 1.0, isSojourner: false }, { baseYes: 1.0, isSojourner: false }],
    keptBack: [[true, false], [true, false]],
    forbore: [[false, false], [false, false]],
    asks: [[true, false], [true, false]],
    secondBlocked: [[false, false], [false, false]],
    moveDisplaced: [[false, false], [false, false]],
    volRolls: [[[0, 0], [0, 0]], [[0, 0], [0, 0]]]
  };
  const out = S.runAll(cfg, custom);
  assertConservation(out.volunteer);
  assert.deepEqual(
    [out.volunteer.companionAsks, out.volunteer.companionDaysGiven, out.volunteer.companionDeclines, out.volunteer.companionBurnouts, out.volunteer.restored, out.volunteer.leftOut],
    [2, 1, 1, 1, 1, 1]
  );
});

check('default 1,000-company totals match published figures', () => {
  const b = S.runBatch({}, 1000, 1).modes;
  S.MODES.forEach((m) => assertConservation(b[m]));
  assert.equal(b.none.keptBack, 19373);
  assert.equal(b.none.forbore, 3824);
  assert.equal(b.none.asked, 16446);
  assert.equal(b.none.soloAsked, 3017);
  assert.equal(b.none.sojournersAsked, 4077);

  assert.equal(b.move.daysMoved, 2937);
  assert.equal(b.move.displaced, 3102);
  assert.equal(b.move.restored, 9258);
  assert.equal(b.move.leftOut, 5885);
  assert.equal(b.move.stillBlocked, 1303);
  assert.equal(b.move.soloRestored, 0);

  assert.equal(b.volunteer.restored, 7030);
  assert.equal(b.volunteer.leftOut, 8408);
  assert.equal(b.volunteer.stillBlocked, 1008);
  assert.equal(b.volunteer.companionAsks, 15506);
  assert.equal(b.volunteer.companionDaysGiven, 8038);
  assert.equal(b.volunteer.companionBurnouts, 580);

  assert.equal(b.ordinance.restored, 14432);
  assert.equal(b.ordinance.stillBlocked, 2014);
  assert.equal(b.ordinance.soloRestored, 2647);
  assert.equal(b.ordinance.sojournersRestored, 3588);
  assert.equal(b.ordinance.openClaims, 2014);
  assert.equal(b.ordinance.noRemedy, 0);

  assert.equal(b.ordinance_record.restored, 14432);
  assert.equal(b.ordinance_record.openClaims, 0);
  assert.equal(b.ordinance_record.noRemedy, 2014);
});

check('determinism, presets, and seed overflow rejection', () => {
  Object.keys(S.PRESETS).forEach((key) => {
    const cfg = Object.assign({}, S.DEFAULT_CONFIG, S.PRESETS[key], { seed: 1 });
    const a = S.runBatch(cfg, 24);
    const b = S.runBatch(cfg, 24);
    assert.deepEqual(a.modes, b.modes);
    S.MODES.forEach((m) => assertConservation(a.modes[m]));
  });
  const nw = S.runBatch(S.PRESETS.no_wear, 24);
  assert.equal(nw.modes.volunteer.companionBurnouts, 0);
  assert.throws(() => S.runMode('unknown', {}), /Unknown second mode/);
  assert.throws(() => S.runBatch({ seed: S.MAX_SEED }, 2), /ensemble exceeds MAX_SEED/);
  assert.equal(S.runBatch({ seed: S.MAX_SEED }, 1).count, 1);
  assert.equal(S.runBatch({}, 0).count, 0);
});

if (ROBUST) {
  check('robust: fresh 1,000-company blocks preserve conservation and ordering', () => {
    [1, 5001, 20001].forEach((start) => {
      const m = S.runBatch({}, 1000, start).modes;
      S.MODES.forEach((k) => assertConservation(m[k]));
      assert.ok(m.ordinance_record.restored > m.move.restored);
      assert.ok(m.ordinance_record.restored > m.volunteer.restored);
      assert.equal(m.move.soloRestored, 0);
      assert.ok(m.ordinance_record.soloRestored > 0);
      assert.equal(m.ordinance_record.restored, m.ordinance.restored);
      assert.equal(m.ordinance_record.noRemedy, m.ordinance.openClaims);
      assert.ok(m.move.displaced > 0);
      assert.ok(m.volunteer.companionBurnouts > 0);
    });
  });

  check('robust: presets at 1,000 companies keep expected behavior', () => {
    const solo = S.runBatch(S.PRESETS.solo_heavy, 1000, 1).modes;
    assert.equal(solo.move.restored, 983);
    assert.equal(solo.ordinance_record.restored, 7171);

    const clust = S.runBatch(S.PRESETS.clustered, 1000, 1).modes;
    assert.equal(clust.move.restored, 12284);
    assert.equal(clust.ordinance_record.restored, 14456);

    const hard = S.runBatch(S.PRESETS.hard_second, 1000, 1).modes;
    assert.equal(hard.ordinance_record.noRemedy, 4162);

    const nw = S.runBatch(S.PRESETS.no_wear, 1000, 1).modes;
    assert.equal(nw.volunteer.companionBurnouts, 0);
    assert.equal(nw.volunteer.restored, 8711);
    assert.equal(nw.volunteer.leftOut, 6506);
  });

  check('robust: boundary controls (zero keptBack, zero secondBlocked)', () => {
    const zeroKb = S.runBatch({ keptBackProb: 0 }, 200, 1).modes;
    S.MODES.forEach((k) => {
      assertConservation(zeroKb[k]);
      assert.equal(zeroKb[k].asked, 0);
      assert.equal(zeroKb[k].restored, 0);
    });
    const zeroBlk = S.runBatch({ secondBlockedProb: 0 }, 200, 1).modes;
    S.MODES.forEach((k) => assertConservation(zeroBlk[k]));
    assert.equal(zeroBlk.ordinance_record.stillBlocked, 0);
    assert.equal(zeroBlk.ordinance_record.noRemedy, 0);
    assert.equal(zeroBlk.ordinance_record.restored, zeroBlk.ordinance_record.asked);
  });
}

console.log('bench/second: ' + passed + ' checks passed' + (ROBUST ? ' (robust).' : '.'));
