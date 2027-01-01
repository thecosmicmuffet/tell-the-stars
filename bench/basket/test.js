'use strict';

const assert = require('assert');
const M = require('./model.js');

const ROBUST = process.env.BASKET_ROBUST === '1';

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
}

function near(a, b, eps, msg) {
  const tol = eps === undefined ? 1e-9 : eps;
  assert.ok(Math.abs(a - b) <= tol, (msg || 'expected near') + ': ' + a + ' vs ' + b);
}

function assertConservation(r) {
  near(r.walkerFed + r.homeboundFed + r.excessTaken + r.leftover, r.totalSupply, 1e-8, r.mode + ': supply');
  near(r.excessTaken, r.grabberExcess + r.sybilExcess, 1e-8, r.mode + ': excess split');
  near(r.needFed, r.walkerFed + r.homeboundFed, 1e-8, r.mode + ': needFed');
  assert.ok(r.walkerFed <= r.walkerNeed + 1e-8);
  assert.ok(r.soloFed <= r.soloNeed + 1e-8);
  assert.ok(r.homeboundFed <= r.homeboundNeed + 1e-8);
  assert.ok(r.leftover >= -1e-9);
  assert.strictEqual(r.totalNeed, r.walkerNeed + r.homeboundNeed);

  if (r.mode === 'one_hand') {
    near(r.homeboundFed, 0);
    near(r.grabberExcess, 0);
    assert.strictEqual(r.disclosedVisits, 0);
    assert.strictEqual(r.ledgerNames, 0);
  }
  if (r.mode === 'soft_cap' || r.mode === 'trust_word') {
    assert.strictEqual(r.disclosedVisits, 0);
    assert.strictEqual(r.ledgerNames, 0);
  }
  if (r.mode === 'by_turns') {
    assert.strictEqual(r.disclosedVisits, 0);
  }
  if (r.mode === 'named_roster') {
    near(r.excessTaken, 0);
    assert.strictEqual(r.tokensDropped, 0);
    assert.strictEqual(r.shyExcluded + r.disclosedVisits, r.homeboundNeed);
  }
  if (r.mode === 'blind_tokens') {
    near(r.excessTaken, 0);
    assert.strictEqual(r.disclosedVisits, 0);
    assert.strictEqual(r.uniqueExposed, 0);
    assert.strictEqual(r.ledgerNames, 0);
    assert.strictEqual(r.shyExcluded, 0);
  }
  if (r.mode !== 'named_roster' && r.mode !== 'blind_tokens') {
    assert.strictEqual(r.sybilBlocked, 0);
  }
}

// 1. levelWithBase exact water-filling
check('levelWithBase solves exact water-filling with zero and nonzero bases', () => {
  const g1 = M.levelWithBase([0, 0, 0, 0, 0], [1, 4, 4, 1, 1], 8);
  near(g1[0], 1); near(g1[1], 2.5); near(g1[2], 2.5); near(g1[3], 1); near(g1[4], 1);

  const g2 = M.levelWithBase([1, 3, 1, 1], [1, 3, 1, 1], 3);
  near(g2[0], 1); near(g2[1], 0); near(g2[2], 1); near(g2[3], 1);

  const g3 = M.levelWithBase([0, 0], [2, 3], 10);
  near(g3[0], 2); near(g3[1], 3);

  const g4 = M.levelWithBase([0, 0], [2, 3], 0);
  near(g4[0], 0); near(g4[1], 0);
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

// 3. normalizeConfig preserves explicit zeros and guards blank strings
check('normalizeConfig preserves explicit zeros and defaults on blank strings', () => {
  const c = M.normalizeConfig({
    seed: 0,
    baseSupply: 0,
    leanSupply: 5,
    leanProb: 0,
    grabberCount: 0,
    sybilCount: 0,
    shyProb: 0,
    proxyTokenLoss: 0,
    basketCap: ''
  });
  assert.strictEqual(c.seed, 0);
  assert.strictEqual(c.baseSupply, 0);
  assert.strictEqual(c.leanSupply, 0);
  assert.strictEqual(c.leanProb, 0);
  assert.strictEqual(c.grabberCount, 0);
  assert.strictEqual(c.sybilCount, 0);
  assert.strictEqual(c.shyProb, 0);
  assert.strictEqual(c.proxyTokenLoss, 0);
  assert.strictEqual(c.basketCap, M.DEFAULT_CONFIG.basketCap);
});

// 4. Hand trace A: 1 season, supply = 8, basketCap = 2
check('hand trace A: 1 season, supply=8 matches exact hand-worked counts across all 6 modes', () => {
  const custom = {
    supply: [8],
    actors: [
      { kind: 'solo' },
      { kind: 'carrier', deps: 3, shy: [true, false, false], tokenLost: [[false, true, false]] },
      { kind: 'grabber', grabSize: 4 },
      { kind: 'sybil', sybilNames: 2 }
    ]
  };
  const res = M.runAll({ basketCap: 2 }, true, custom);
  M.MODES.forEach((m) => assertConservation(res[m]));

  near(res.one_hand.walkerFed, 4); near(res.one_hand.homeboundFed, 0); near(res.one_hand.excessTaken, 1); near(res.one_hand.leftover, 3);
  near(res.soft_cap.walkerFed, 4); near(res.soft_cap.homeboundFed, 1); near(res.soft_cap.excessTaken, 2); near(res.soft_cap.leftover, 1);
  near(res.soft_cap.grabberExcess, 1); near(res.soft_cap.sybilExcess, 1);
  near(res.trust_word.walkerFed, 4); near(res.trust_word.homeboundFed, 1.5); near(res.trust_word.excessTaken, 2.5); near(res.trust_word.leftover, 0);
  near(res.trust_word.grabberExcess, 1.5); near(res.trust_word.sybilExcess, 1);
  near(res.by_turns.walkerFed, 4); near(res.by_turns.homeboundFed, 1.5); near(res.by_turns.excessTaken, 2.5);
  assert.strictEqual(res.by_turns.ledgerNames, 5);

  near(res.named_roster.walkerFed, 4); near(res.named_roster.homeboundFed, 2); near(res.named_roster.excessTaken, 0); near(res.named_roster.leftover, 2);
  assert.strictEqual(res.named_roster.shyExcluded, 1);
  assert.strictEqual(res.named_roster.disclosedVisits, 2);
  assert.strictEqual(res.named_roster.uniqueExposed, 2);
  assert.strictEqual(res.named_roster.ledgerNames, 6);
  assert.strictEqual(res.named_roster.sybilBlocked, 1);

  near(res.blind_tokens.walkerFed, 4); near(res.blind_tokens.homeboundFed, 2); near(res.blind_tokens.excessTaken, 0); near(res.blind_tokens.leftover, 2);
  assert.strictEqual(res.blind_tokens.tokensDropped, 1);
  assert.strictEqual(res.blind_tokens.disclosedVisits, 0);
  assert.strictEqual(res.blind_tokens.ledgerNames, 0);
  assert.strictEqual(res.blind_tokens.sybilBlocked, 1);
});

// 5. Hand trace B: 2 seasons, supply = [6, 3], by_turns starves carrier
check('hand trace B: 2 seasons [6, 3] shows by_turns starving honest carrier in lean season', () => {
  const custom = {
    supply: [6, 3],
    actors: [
      { kind: 'solo' },
      { kind: 'carrier', deps: 2, shy: [false, false], tokenLost: [[false, false], [false, false]] },
      { kind: 'sybil', sybilNames: 2 }
    ]
  };
  const res = M.runAll({}, true, custom);
  M.MODES.forEach((m) => assertConservation(res[m]));

  near(res.trust_word.walkerFed, 5.5); near(res.trust_word.soloFed, 1.75); near(res.trust_word.homeboundFed, 2); near(res.trust_word.excessTaken, 1.5);
  near(res.by_turns.walkerFed, 5); near(res.by_turns.soloFed, 2); near(res.by_turns.homeboundFed, 2); near(res.by_turns.excessTaken, 2);
  assert.strictEqual(res.by_turns.ledgerNames, 4);
  near(res.by_turns.seasonLogs[1].actors[1].got, 0);

  near(res.named_roster.walkerFed, 6); near(res.named_roster.homeboundFed, 2); near(res.named_roster.excessTaken, 0); near(res.named_roster.leftover, 1);
  assert.strictEqual(res.named_roster.disclosedVisits, 4);
  assert.strictEqual(res.named_roster.uniqueExposed, 2);
  assert.strictEqual(res.named_roster.ledgerNames, 5);
  assert.strictEqual(res.named_roster.sybilBlocked, 2);

  near(res.blind_tokens.walkerFed, 6); near(res.blind_tokens.homeboundFed, 2); near(res.blind_tokens.excessTaken, 0); near(res.blind_tokens.leftover, 1);
  assert.strictEqual(res.blind_tokens.disclosedVisits, 0);
  assert.strictEqual(res.blind_tokens.ledgerNames, 0);
});

// 6. Hand trace C: exact town_twin vs cloak_twin indistinguishability
check('hand trace C: town_twin and cloak_twin are indistinguishable on all four proof-free policies', () => {
  for (let s = 1; s <= 24; s++) {
    const t = M.runAll(Object.assign({}, M.PRESETS.town_twin, { seed: s, visitProb: 0.75 }), false);
    const c = M.runAll(Object.assign({}, M.PRESETS.cloak_twin, { seed: s, visitProb: 0.75 }), false);
    ['one_hand', 'soft_cap', 'trust_word', 'by_turns'].forEach((m) => {
      near(t[m].soloFed, c[m].soloFed, 1e-9, m + ' soloFed');
      near(t[m].walkerFed, c[m].walkerFed, 1e-9, m + ' walkerFed');
      near(t[m].bigActorGot, c[m].bigActorGot, 1e-9, m + ' bigActorGot');
      near(t[m].leftover, c[m].leftover, 1e-9, m + ' leftover');
      near(t[m].homeboundFed, c[m].excessTaken, 1e-9, m + ' flip');
      near(t[m].excessTaken, 0);
      near(c[m].homeboundFed, 0);
      assert.strictEqual(t[m].ledgerNames, c[m].ledgerNames);
    });
  }
});

// 7. Cross-world exact equivalences
check('shyProb=0 and proxyTokenLoss=0 makes named_roster and blind_tokens match on allocation', () => {
  for (let s = 1; s <= 12; s++) {
    const res = M.runAll({ seed: s, shyProb: 0, proxyTokenLoss: 0 }, false);
    near(res.named_roster.walkerFed, res.blind_tokens.walkerFed);
    near(res.named_roster.homeboundFed, res.blind_tokens.homeboundFed);
    near(res.named_roster.leftover, res.blind_tokens.leftover);
    assert.ok(res.named_roster.disclosedVisits > 0);
    assert.strictEqual(res.blind_tokens.disclosedVisits, 0);
  }
});

check('basketCap=1 matches one_hand; basketCap=20 matches trust_word', () => {
  const r1 = M.runAll({ seed: 7, basketCap: 1 }, false);
  near(r1.soft_cap.walkerFed, r1.one_hand.walkerFed);
  near(r1.soft_cap.homeboundFed, r1.one_hand.homeboundFed);
  near(r1.soft_cap.excessTaken, r1.one_hand.excessTaken);

  const r20 = M.runAll({ seed: 7, basketCap: 20 }, false);
  near(r20.soft_cap.walkerFed, r20.trust_word.walkerFed);
  near(r20.soft_cap.homeboundFed, r20.trust_word.homeboundFed);
  near(r20.soft_cap.excessTaken, r20.trust_word.excessTaken);
});

check('shyProb=1 zeroes named_roster homebound; proxyTokenLoss=1 zeroes blind_tokens homebound', () => {
  const rs = M.runAll({ seed: 9, shyProb: 1 }, false);
  near(rs.named_roster.homeboundFed, 0);
  assert.strictEqual(rs.named_roster.disclosedVisits, 0);
  assert.strictEqual(rs.named_roster.shyExcluded, rs.named_roster.homeboundNeed);

  const rl = M.runAll({ seed: 9, proxyTokenLoss: 1 }, false);
  near(rl.blind_tokens.homeboundFed, 0);
  assert.strictEqual(rl.blind_tokens.tokensDropped, rl.blind_tokens.homeboundNeed);
});

// 8. Determinism and per-preset conservation across 24 villages
check('runAll is strictly deterministic', () => {
  const r1 = M.runAll(M.DEFAULT_CONFIG, true);
  const r2 = M.runAll(M.DEFAULT_CONFIG, true);
  assert.deepStrictEqual(r1, r2);
});

Object.keys(M.PRESETS).forEach((presetKey) => {
  check('preset ' + presetKey + ' obeys conservation over 24 villages', () => {
    for (let s = 1; s <= 24; s++) {
      const res = M.runAll(Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS[presetKey], { seed: s }), false);
      M.MODES.forEach((m) => assertConservation(res[m]));
      assert.ok(res.trust_word.excessTaken + 1e-9 >= res.one_hand.excessTaken);
    }
  });
});

// 9. Unknown mode throws
check('unknown mode throws', () => {
  assert.throws(() => M.runVillage('unknown', M.DEFAULT_CONFIG), /Unknown basket mode/);
});

// 10. Optional robust suite (BASKET_ROBUST=1)
if (ROBUST) {
  check('keyed mean over 600,000 draws is unbiased', () => {
    let sum = 0;
    for (let s = 41; s <= 1040; s++) {
      for (let t = 1; t <= 600; t++) sum += M.keyed(s, t, 12);
    }
    near(sum / 600000, 0.5, 0.005);
  });

  check('1,000-village default preserves exact conservation and separation', () => {
    const b = M.runBatch(Object.assign({}, M.PRESETS.default, { seed: 1 }), 1000);
    M.MODES.forEach((m) => {
      const a = b.modes[m];
      near(a.walkerFed + a.homeboundFed + a.excessTaken + a.leftover, a.totalSupply, 1e-6);
    });
    near(b.modes.one_hand.homeboundFed, 0);
    near(b.modes.named_roster.excessTaken, 0);
    near(b.modes.blind_tokens.excessTaken, 0);
    assert.strictEqual(b.modes.blind_tokens.disclosedVisits, 0);
    assert.ok(b.modes.named_roster.disclosedVisits > 0);
    assert.ok(b.modes.trust_word.excessTaken > b.modes.one_hand.excessTaken);
    assert.ok(b.modes.blind_tokens.homeboundFed > 0);
  });

  check('1,000-village shy and lossy presets flip blind_tokens vs named_roster', () => {
    const shy = M.runBatch(Object.assign({}, M.PRESETS.shy, { seed: 1 }), 1000);
    assert.ok(shy.modes.blind_tokens.homeboundFed > shy.modes.named_roster.homeboundFed);
    const lossy = M.runBatch(Object.assign({}, M.PRESETS.lossy, { seed: 1 }), 1000);
    assert.ok(lossy.modes.named_roster.homeboundFed > lossy.modes.blind_tokens.homeboundFed);
  });

  const blocks = [1001, 2001, 7001, 13001, 23001, 37001, 51001, 91001];
  blocks.forEach((startSeed) => {
    check('fresh 250-village block ' + startSeed + ' holds default separation', () => {
      const b = M.runBatch(Object.assign({}, M.PRESETS.default, { seed: startSeed }), 250);
      near(b.modes.one_hand.homeboundFed, 0);
      near(b.modes.named_roster.excessTaken, 0);
      near(b.modes.blind_tokens.excessTaken, 0);
      assert.strictEqual(b.modes.blind_tokens.disclosedVisits, 0);
      assert.ok(b.modes.named_roster.disclosedVisits > 0);
      assert.ok(b.modes.trust_word.excessTaken > b.modes.one_hand.excessTaken);
    });
  });
}

console.log('bench/basket: ' + passed + ' checks passed' + (ROBUST ? ' (robust).' : '.'));

