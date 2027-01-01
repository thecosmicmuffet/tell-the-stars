'use strict';

const assert = require('assert');
const S = require('./model.js');
const B = require('../basket/model.js');

let passed = 0;

function check(name, fn) {
  try {
    fn();
    passed++;
  } catch (err) {
    console.error('FAIL:', name);
    throw err;
  }
}

function near(a, b, tol, msg) {
  const eps = tol === undefined ? 1e-8 : tol;
  assert.ok(Math.abs(a - b) <= eps, (msg || '') + ' expected ' + b + ', got ' + a);
}

function assertConservation(r, label) {
  const issues = S.accountingIssues(r);
  assert.deepStrictEqual(issues, [], (label || r.policy) + ' accounting issues: ' + issues.join('; '));
}

function handTraceA() {
  // 4 seasons, supply [8, 8, 8, 8]
  // Actors: A0 solo (claim 1), A1 carrier (deps 3, claim 4), A2 grabber (claim 4)
  // All visit every season.
  return {
    supply: [8, 8, 8, 8],
    actors: [
      { kind: 'solo', visits: [true, true, true, true] },
      {
        kind: 'carrier',
        deps: 3,
        visits: [true, true, true, true],
        tokenLost: [
          [false, false, false],
          [true, false, false],   // season 2: dep 0 token lost (and stolen)
          [false, false, false],
          [false, false, false]
        ]
      },
      { kind: 'grabber', grabSize: 4, visits: [true, true, true, true] }
    ],
    secretary: {
      // dep 0 refused under refusing secretary
      refused: [null, [true, false, false], null],
      // register leaks on season 2
      leaked: [false, true, false, false],
      // succession at season 3: dep 0 re-enrols on s3, deps 1 & 2 re-enrol on s4
      reenrolRoll: [
        null,
        [
          [false, false, false],
          [false, false, false],
          [true, false, false],
          [false, true, true]
        ],
        null
      ],
      // lost token on season 2 is stolen by visiting grabber
      stolenRoll: [
        null,
        [
          [false, false, false],
          [true, false, false],
          [false, false, false],
          [false, false, false]
        ],
        null
      ]
    }
  };
}

// 1. normalizeConfig preserves zeros, defaults blanks, and rejects unknown policies.
check('normalizeConfig preserves explicit zeros and defaults blanks', () => {
  const c = S.normalizeConfig({
    seed: 0,
    refusalProb: 0,
    dupTokens: 0,
    leakProb: 0,
    reenrolProb: 0,
    theftShare: 0,
    proxyTokenLoss: 0,
    baseSupply: '',
    leanSupply: null
  });
  assert.strictEqual(c.seed, 0);
  assert.strictEqual(c.refusalProb, 0);
  assert.strictEqual(c.dupTokens, 0);
  assert.strictEqual(c.leakProb, 0);
  assert.strictEqual(c.reenrolProb, 0);
  assert.strictEqual(c.theftShare, 0);
  assert.strictEqual(c.proxyTokenLoss, 0);
  assert.strictEqual(c.baseSupply, S.DEFAULT_CONFIG.baseSupply);
  assert.strictEqual(c.leanSupply, S.DEFAULT_CONFIG.leanSupply);
});

// 2. Hand Trace A: exact 4-season numbers across all 7 policies.
check('hand trace A verifies all 7 policies against hand-worked totals', () => {
  const cfg = { seasons: 4, successionSeason: 3, dupTokens: 2 };
  const out = S.runAll(cfg, true, handTraceA());

  // Total supply = 32, walkerNeed = 12 (3*4), homeboundNeed = 12 (3*4)
  // 1. no_secretary (trust_word): wants [1, 4, 4] on 8 -> give [1, 3.5, 3.5] each season
  //    walkerFed = 12, hbFed = 4*2.5 = 10, excess = 4*2.5 = 10, leftover = 0, worstHBShort = 2
  near(out.no_secretary.walkerFed, 12);
  near(out.no_secretary.homeboundFed, 10);
  near(out.no_secretary.excessTaken, 10);
  near(out.no_secretary.grabberExcess, 10);
  near(out.no_secretary.leftover, 0);
  near(out.no_secretary.namesDisclosed, 0);
  near(out.no_secretary.lapseSeasons, 0);
  near(out.no_secretary.worstHomeboundShort, 2);

  // 2. faithful: wants [1, 4, 1] sum 6 <= 8 each season -> give [1, 4, 1], leftover 2/s = 8
  //    walkerFed = 12, hbFed = 12, excess = 0, keeperDisclosed = 3, publicDisclosed = 0
  near(out.faithful.walkerFed, 12);
  near(out.faithful.homeboundFed, 12);
  near(out.faithful.excessTaken, 0);
  near(out.faithful.leftover, 8);
  near(out.faithful.namesDisclosed, 3);
  near(out.faithful.keeperDisclosed, 3);
  near(out.faithful.publicDisclosed, 0);
  near(out.faithful.lapseSeasons, 0);
  near(out.faithful.worstHomeboundShort, 0);

  // 3. refusing: dep 0 refused -> carrier wants 1+2=3 each season -> wants [1, 3, 1] sum 5 <= 8
  //    walkerFed = 12, hbFed = 8, excess = 0, leftover = 12, keeperDisclosed = 2, refusedCount = 1, worstHBShort = 4
  near(out.refusing.walkerFed, 12);
  near(out.refusing.homeboundFed, 8);
  near(out.refusing.excessTaken, 0);
  near(out.refusing.leftover, 12);
  near(out.refusing.namesDisclosed, 2);
  near(out.refusing.refusedCount, 1);
  near(out.refusing.worstHomeboundShort, 4);

  // 4. duplicating: grabber gets 1+2=3 each season -> wants [1, 4, 3] sum 8 <= 8
  //    walkerFed = 12, hbFed = 12, excess = 8 (2*4), leftover = 0, namesDisclosed = 3, dupTokensRedeemed = 8
  near(out.duplicating.walkerFed, 12);
  near(out.duplicating.homeboundFed, 12);
  near(out.duplicating.excessTaken, 8);
  near(out.duplicating.grabberExcess, 8);
  near(out.duplicating.leftover, 0);
  near(out.duplicating.namesDisclosed, 3);
  near(out.duplicating.dupTokensRedeemed, 8);
  near(out.duplicating.worstHomeboundShort, 0);

  // 5. leaking: identical feeding to faithful, leaks on s2 -> keeperDisclosed = 3, publicDisclosed = 3, namesDisclosed = 6
  near(out.leaking.walkerFed, 12);
  near(out.leaking.homeboundFed, 12);
  near(out.leaking.excessTaken, 0);
  near(out.leaking.leftover, 8);
  near(out.leaking.keeperDisclosed, 3);
  near(out.leaking.publicDisclosed, 3);
  near(out.leaking.namesDisclosed, 6);
  near(out.leaking.leakedVillages, 1);

  // 6. succession at s3: s1, s2 full (hbFed 3+3); s3 dep 0 re-enrols (hbFed 1, 2 lapsed -> 1 lapseSeason, 2 lapsePersonSeasons);
  //    s4 deps 1 & 2 re-enrol (hbFed 3, 0 lapsed). Total hbFed = 10, leftover = 10, keeperDisclosed = 3 + 3 = 6, worstHBShort = 2
  near(out.succession.walkerFed, 12);
  near(out.succession.homeboundFed, 10);
  near(out.succession.excessTaken, 0);
  near(out.succession.leftover, 10);
  near(out.succession.keeperDisclosed, 6);
  near(out.succession.publicDisclosed, 0);
  near(out.succession.namesDisclosed, 6);
  near(out.succession.lapseSeasons, 1);
  near(out.succession.lapsePersonSeasons, 2);
  near(out.succession.worstHomeboundShort, 2);

  // 7. no_register: s1, s3, s4 full (hbFed 3 each); s2 dep 0 token lost & stolen by grabber -> wants [1, 3, 2] sum 6 <= 8
  //    s2: hbFed = 2, excess = 1, leftover = 2. Total hbFed = 11, excess = 1, leftover = 8, namesDisclosed = 0, lapseSeasons = 0
  near(out.no_register.walkerFed, 12);
  near(out.no_register.homeboundFed, 11);
  near(out.no_register.excessTaken, 1);
  near(out.no_register.grabberExcess, 1);
  near(out.no_register.leftover, 8);
  near(out.no_register.namesDisclosed, 0);
  near(out.no_register.lapseSeasons, 0);
  near(out.no_register.tokensLost, 1);
  near(out.no_register.tokensStolen, 1);
  near(out.no_register.worstHomeboundShort, 1);

  S.POLICIES.forEach(p => assertConservation(out[p], p));
});

// 3. Hand Trace B: sybil excess & worst-off homebound household across 2 carriers.
check('hand trace B isolates sybil excess and worst-off homebound household across two carriers', () => {
  const custom = {
    supply: [6, 6],
    actors: [
      {
        kind: 'carrier',
        deps: 2,
        visits: [true, true],
        tokenLost: [[false, false], [false, false]]
      },
      {
        kind: 'carrier',
        deps: 2,
        visits: [true, true],
        tokenLost: [[true, false], [false, false]]
      },
      { kind: 'sybil', identities: 2, visits: [true, true] }
    ],
    secretary: {
      refused: [[false, false], [true, true], null],
      leaked: [false, false],
      reenrolRoll: [
        [[false, false], [false, false]],
        [[false, false], [false, false]],
        null
      ],
      stolenRoll: [
        [[false, false], [false, false]],
        [[true, false], [false, false]],
        null
      ]
    }
  };
  const out = S.runAll({ seasons: 2, successionSeason: 3, dupTokens: 2 }, false, custom);
  // Under refusing: carrier 0 gets full (2/s = 4, short 0); carrier 1 has both deps refused (0/s, short 4) -> worstHomeboundShort = 4
  near(out.refusing.homeboundFed, 4);
  near(out.refusing.worstHomeboundShort, 4);
  // Under no_register: s1 carrier 1 loses 1 token stolen by sybil -> wants [3, 2, 2] on 6 -> water-filling levels at 2 -> give [2, 2, 2]
  //   s1: carrier 0 self 1 + hb 1; carrier 1 self 1 + hb 1; sybil self 1 + excess 1
  //   s2: wants [3, 3, 1] on 6 -> give [2.5, 2.5, 1] -> carrier 0 hb 1.5, carrier 1 hb 1.5
  //   total: hbFed = 5, sybilExcess = 1, worstHomeboundShort = 1.5 (both carriers have need 4, fed 2.5)
  near(out.no_register.sybilExcess, 1);
  near(out.no_register.excessTaken, 1);
  near(out.no_register.homeboundFed, 5);
  near(out.no_register.worstHomeboundShort, 1.5);
  // Under duplicating: sybil gets 1+2=3 each season -> wants [3, 3, 3] on 6 -> give [2, 2, 2] -> sybil excess = 2
  near(out.duplicating.sybilExcess, 2);
  near(out.duplicating.homeboundFed, 4);
  S.POLICIES.forEach(p => assertConservation(out[p], p));
});

// 4. Exact Basket trust_word parity for no_secretary across all presets.
check('no_secretary reproduces Basket trust_word on every preset', () => {
  Object.keys(S.PRESETS).forEach(key => {
    const cfg = Object.assign({}, S.DEFAULT_CONFIG, S.PRESETS[key], { seed: 7 });
    const v = S.buildVillage(cfg);
    const sr = S.runBuiltVillage('no_secretary', cfg, v, false);
    const br = B.runVillage('trust_word', cfg, false, v.basket);
    near(sr.totalSupply, br.totalSupply, 1e-8, key + ' supply');
    near(sr.walkerFed, br.walkerFed, 1e-8, key + ' walkerFed');
    near(sr.homeboundFed, br.homeboundFed, 1e-8, key + ' homeboundFed');
    near(sr.excessTaken, br.excessTaken, 1e-8, key + ' excessTaken');
    near(sr.leftover, br.leftover, 1e-8, key + ' leftover');
    near(sr.namesDisclosed, 0, 1e-8, key + ' names');
  });
});

// 5. Exact Basket blind_tokens parity for no_register when theftShare = 0.
check('no_register with theftShare 0 reproduces Basket blind_tokens', () => {
  for (let seed = 1; seed <= 10; seed++) {
    const cfg = { seed: seed, theftShare: 0 };
    const v = S.buildVillage(cfg);
    const sr = S.runBuiltVillage('no_register', cfg, v, false);
    const br = B.runVillage('blind_tokens', cfg, false, v.basket);
    near(sr.walkerFed, br.walkerFed, 1e-8, 'seed ' + seed + ' walker');
    near(sr.homeboundFed, br.homeboundFed, 1e-8, 'seed ' + seed + ' hb');
    near(sr.excessTaken, br.excessTaken, 1e-8, 'seed ' + seed + ' excess');
    near(sr.leftover, br.leftover, 1e-8, 'seed ' + seed + ' leftover');
    near(sr.tokensLost, br.tokensDropped, 1e-8, 'seed ' + seed + ' lost');
    near(sr.tokensStolen, 0, 1e-8, 'seed ' + seed + ' stolen');
  }
});

// 6. Zero-failure collapse boundaries to faithful.
check('zero failure parameters collapse refusing, duplicating, leaking, and succession to faithful', () => {
  const cfg = {
    seed: 13,
    refusalProb: 0,
    dupTokens: 0,
    leakProb: 0,
    successionSeason: 41,
    proxyTokenLoss: 0
  };
  const out = S.runAll(cfg, false, null);
  ['refusing', 'duplicating', 'leaking', 'succession'].forEach(p => {
    near(out[p].homeboundFed, out.faithful.homeboundFed, 1e-8, p + ' hbFed');
    near(out[p].walkerFed, out.faithful.walkerFed, 1e-8, p + ' walkerFed');
    near(out[p].excessTaken, out.faithful.excessTaken, 1e-8, p + ' excess');
    near(out[p].namesDisclosed, out.faithful.namesDisclosed, 1e-8, p + ' names');
    near(out[p].lapseSeasons, 0, 1e-8, p + ' lapse');
  });
  // no_register with proxyTokenLoss 0 matches faithful feeding with 0 names disclosed
  near(out.no_register.homeboundFed, out.faithful.homeboundFed, 1e-8, 'no_register hbFed');
  near(out.no_register.excessTaken, 0, 1e-8, 'no_register excess');
  near(out.no_register.namesDisclosed, 0, 1e-8, 'no_register names');
});

// 7. Succession with reenrolProb 1 has 0 lapse and doubles keeper disclosures.
check('succession with immediate re-enrolment has 0 lapse and doubles keeper disclosures', () => {
  const out = S.runAll({ seed: 5, successionSeason: 21, reenrolProb: 1 }, false, null);
  near(out.succession.homeboundFed, out.faithful.homeboundFed, 1e-8);
  near(out.succession.lapseSeasons, 0, 1e-8);
  near(out.succession.keeperDisclosed, out.faithful.keeperDisclosed * 2, 1e-8);
  near(out.succession.publicDisclosed, 0, 1e-8);
});

// 8. Succession with reenrolProb 0 lapses permanently from successionSeason onward.
check('succession with zero re-enrolment lapses every season from successionSeason onward', () => {
  const out = S.runAll({ seed: 5, seasons: 40, successionSeason: 21, reenrolProb: 0 }, false, null);
  assert.strictEqual(out.succession.lapseSeasons, 20);
  assert.strictEqual(out.succession.lapsePersonSeasons, 20 * 6);
  assert.strictEqual(out.succession.keeperDisclosed, 6);
  assert.ok(out.succession.homeboundFed < out.faithful.homeboundFed);
});

// 9. Leaking secretary has identical allocation physics to faithful, differing only in public disclosure.
check('leaking secretary matches faithful allocation and leaks all names when leakProb is 1', () => {
  const out = S.runAll({ seed: 9, leakProb: 1 }, false, null);
  near(out.leaking.homeboundFed, out.faithful.homeboundFed, 1e-8);
  near(out.leaking.walkerFed, out.faithful.walkerFed, 1e-8);
  near(out.leaking.excessTaken, out.faithful.excessTaken, 1e-8);
  near(out.leaking.leftover, out.faithful.leftover, 1e-8);
  near(out.leaking.keeperDisclosed, 6, 1e-8);
  near(out.leaking.publicDisclosed, 6, 1e-8);
  near(out.leaking.namesDisclosed, 12, 1e-8);
  assert.strictEqual(out.leaking.leakedVillages, 1);
});

// 10. Refusing secretary at refusalProb 1 feeds 0 homebound and discloses 0 names.
check('refusing secretary at refusalProb 1 refuses all homebound and discloses 0 names', () => {
  const out = S.runAll({ seed: 4, refusalProb: 1 }, false, null);
  near(out.refusing.homeboundFed, 0, 1e-8);
  near(out.refusing.namesDisclosed, 0, 1e-8);
  assert.strictEqual(out.refusing.refusedCount, 6);
  assert.ok(out.refusing.worstHomeboundShort > out.faithful.worstHomeboundShort);
});

// 11. All presets conserve supply and are deterministic over 24 villages.
check('all presets conserve supply and remain deterministic over 24 villages', () => {
  Object.keys(S.PRESETS).forEach(key => {
    const cfg = Object.assign({}, S.DEFAULT_CONFIG, S.PRESETS[key]);
    const b1 = S.runBatch(cfg, 24, 0);
    const b2 = S.runBatch(cfg, 24, 0);
    assert.strictEqual(b1.diagnostics.conservationViolations, 0, key);
    assert.deepStrictEqual(b1, b2, key + ' deterministic');
  });
});

// 12. Public API validation: unknown policy, invalid village, bad supply, seed overflow.
check('public API rejects unknown policies, invalid villages, and seed overflow', () => {
  assert.throws(() => S.runVillage('unknown', {}, false, null), /Unknown secretary policy/);
  assert.throws(() => S.runBuiltVillage('faithful', {}, null, false), /built Secretary village/);
  const invalid = S.buildVillage({}, { supply: [1], actors: [] });
  invalid.supply[0] = -1;
  assert.throws(() => S.runBuiltVillage('faithful', {}, invalid, false), /finite and nonnegative/);
  assert.throws(() => S.runAll({}, false, { supply: new Array(81).fill(1), actors: [] }), /1 to 80 seasons/);
  assert.throws(() => S.runBatch({ seed: S.MAX_SEED }, 2, 0), /MAX_SEED/);
  assert.throws(() => S.runBatch({ seed: S.MAX_SEED - 10 }, 100, 0), /MAX_SEED/);
  assert.throws(() => S.runBatch({ seed: 1 }, 10, S.MAX_SEED), /MAX_SEED/);
  assert.throws(() => S.runBatch({ seed: -1 }, 1, 0), /MAX_SEED/);
  // Exact boundary accepted
  const ok1 = S.runBatch({ seed: S.MAX_SEED }, 1, 0);
  assert.strictEqual(ok1.count, 1);
  assert.strictEqual(ok1.diagnostics.conservationViolations, 0);
});

// 13. Batch offsets reproduce exact disjoint cohorts.
check('batch offsets reproduce exact disjoint cohorts', () => {
  const full = S.runBatch({ seed: 10 }, 20, 0);
  const first = S.runBatch({ seed: 10 }, 8, 0);
  const rest = S.runBatch({ seed: 10 }, 12, 8);
  S.POLICIES.forEach(p => {
    S.METRICS.forEach(m => {
      near(first.modes[p][m] + rest.modes[p][m], full.modes[p][m], 1e-8, p + '.' + m);
    });
  });
});

// 14. Default 1,000-village ensemble reproduces published figures and ordering.
check('default 1,000 villages reproduce published accounting and rounded figures', () => {
  const b = S.runBatch({}, 1000, 0);
  assert.strictEqual(b.diagnostics.conservationViolations, 0);
  const n = b.count;
  const m = b.modes;
  near(m.faithful.totalSupply, 340390, 1e-7);
  near(m.faithful.homeboundNeed, 203712, 1e-7);
  near(m.faithful.walkerNeed, 272013, 1e-7);

  near(m.no_secretary.homeboundFed / n, 45.52, 0.01);
  near(m.no_secretary.excessTaken / n, 48.96, 0.01);
  near(m.no_secretary.worstHomeboundShort / n, 81.58, 0.01);

  near(m.faithful.homeboundFed / n, 85.70, 0.01);
  near(m.faithful.excessTaken / n, 0.00, 1e-8);
  near(m.faithful.namesDisclosed / n, 6.00, 1e-8);
  near(m.faithful.worstHomeboundShort / n, 60.87, 0.01);

  near(m.refusing.homeboundFed / n, 77.84, 0.01);
  near(m.refusing.namesDisclosed / n, 4.47, 0.01);
  near(m.refusing.worstHomeboundShort / n, 68.11, 0.01);

  near(m.duplicating.homeboundFed / n, 47.80, 0.01);
  near(m.duplicating.excessTaken / n, 46.53, 0.01);
  near(m.duplicating.worstHomeboundShort / n, 80.50, 0.01);

  near(m.leaking.homeboundFed / n, 85.70, 0.01);
  near(m.leaking.publicDisclosed / n, 5.26, 0.01);
  near(m.leaking.namesDisclosed / n, 11.26, 0.01);
  assert.strictEqual(m.leaking.leakedVillages, 876);

  near(m.succession.homeboundFed / n, 82.34, 0.01);
  near(m.succession.namesDisclosed / n, 11.98, 0.01);
  near(m.succession.lapseSeasons / n, 8.17, 0.01);
  near(m.succession.lapsePersonSeasons / n, 18.38, 0.01);
  near(m.succession.worstHomeboundShort / n, 63.08, 0.01);

  near(m.no_register.homeboundFed / n, 77.33, 0.01);
  near(m.no_register.excessTaken / n, 5.61, 0.01);
  near(m.no_register.namesDisclosed / n, 0.00, 1e-8);
  near(m.no_register.lapseSeasons / n, 0.00, 1e-8);
  near(m.no_register.worstHomeboundShort / n, 65.42, 0.01);
});

// 15. Fresh normal block preserves ordering.
check('fresh normal block preserves policy ordering', () => {
  const b = S.runBatch({ seed: 1001 }, 200, 0);
  assert.strictEqual(b.diagnostics.conservationViolations, 0);
  const m = b.modes;
  assert.ok(m.faithful.homeboundFed > m.succession.homeboundFed);
  assert.ok(m.faithful.homeboundFed > m.refusing.homeboundFed);
  assert.ok(m.faithful.homeboundFed > m.no_register.homeboundFed);
  assert.ok(m.no_register.homeboundFed > m.duplicating.homeboundFed);
  assert.ok(m.duplicating.homeboundFed > m.no_secretary.homeboundFed);
  near(m.leaking.homeboundFed, m.faithful.homeboundFed, 1e-8);
  assert.strictEqual(m.no_register.namesDisclosed, 0);
  assert.strictEqual(m.no_register.lapseSeasons, 0);
  assert.ok(m.succession.namesDisclosed > m.faithful.namesDisclosed);
  assert.ok(m.leaking.publicDisclosed > 0);
});


check('zero-supply and rationed-supply redemption accounting (Mistral/Sol)', function () {
  const expected = [
    { sup: 0, presented: 2, redeemed: 0, excess: 0 },
    { sup: 1, presented: 2, redeemed: 0, excess: 0 },
    { sup: 2, presented: 2, redeemed: 1, excess: 1 },
    { sup: 3, presented: 2, redeemed: 2, excess: 2 }
  ];
  for (let i = 0; i < expected.length; i++) {
    const e = expected[i];
    const r = S.runVillage('duplicating', {
      seasons: 1, baseSupply: e.sup, leanSupply: e.sup, leanProb: 0,
      soloCount: 0, carrierCount: 0, grabberCount: 1, sybilCount: 0,
      visitProb: 1, dupTokens: 2
    }, false);
    assert.strictEqual(r.dupTokensPresented, e.presented);
    assert.strictEqual(r.dupTokensRedeemed, e.redeemed);
    near(r.excessTaken, e.excess);
  }
  const z = S.runVillage('no_register', { baseSupply: 0, leanSupply: 0, visitProb: 1 }, false);
  assert.ok(z.tokensStolen > 0, 'zero-supply probe should still see stolen tokens presented');
  assert.strictEqual(z.tokensStolenRedeemed, 0, 'zero-supply must redeem 0 stolen tokens');
  near(z.excessTaken, 0);
});

check('permanent bearer token loss removes silent seasonal reissue (Grok)', function () {
  const b = S.runBatch(S.PRESETS.permanent_loss, 1000, 0);
  assert.strictEqual(b.diagnostics.conservationViolations, 0);
  assert.ok(b.modes.no_register.tokensLost <= 6000, 'each of 6,000 homebound can lose a permanent token at most once');
  assert.strictEqual(b.modes.no_register.tokensLost, 4879);
  assert.strictEqual(b.modes.no_register.tokensStolen, 1402);
  assert.strictEqual(b.modes.no_register.tokensStolenRedeemed, 1061);
  near(b.modes.no_register.homeboundFed / 1000, 54.91, 0.01);
  near(b.modes.succession.homeboundFed / 1000, 82.34, 0.01);
});

check('default 1,000-village presented vs redeemed counters', function () {
  const b = S.runBatch({}, 1000, 0);
  assert.strictEqual(b.modes.duplicating.dupTokensPresented, 135888);
  assert.strictEqual(b.modes.duplicating.dupTokensRedeemed, 62626);
  assert.strictEqual(b.modes.no_register.tokensLost, 30361);
  assert.strictEqual(b.modes.no_register.tokensStolen, 8770);
  assert.strictEqual(b.modes.no_register.tokensStolenRedeemed, 6484);
});

if (process.env.SECRETARY_ROBUST === '1') {
  // 16. 10,000-village ensemble.
  check('robust: 10,000 default villages conserve every account and preserve ordering', () => {
    const b = S.runBatch({ seed: 10001 }, 10000, 0);
    assert.strictEqual(b.diagnostics.conservationViolations, 0);
    const m = b.modes;
    assert.ok(m.faithful.homeboundFed > m.succession.homeboundFed);
    assert.ok(m.faithful.homeboundFed > m.refusing.homeboundFed);
    assert.ok(m.faithful.homeboundFed > m.no_register.homeboundFed);
    assert.ok(m.no_register.homeboundFed > m.duplicating.homeboundFed);
    assert.ok(m.duplicating.homeboundFed > m.no_secretary.homeboundFed);
    near(m.leaking.homeboundFed, m.faithful.homeboundFed, 1e-6);
    assert.strictEqual(m.no_register.namesDisclosed, 0);
    assert.strictEqual(m.no_register.lapseSeasons, 0);
  });

  // 17-24. Eight fresh 250-village blocks.
  for (let blk = 0; blk < 8; blk++) {
    const start = 2000 + blk * 1000;
    check('robust: fresh 250-village block at ' + start + ' holds accounting and ordering', () => {
      const b = S.runBatch({ seed: 1 }, 250, start);
      assert.strictEqual(b.diagnostics.conservationViolations, 0);
      const m = b.modes;
      assert.ok(m.faithful.homeboundFed > m.succession.homeboundFed);
      assert.ok(m.faithful.homeboundFed > m.refusing.homeboundFed);
      assert.ok(m.faithful.homeboundFed > m.no_register.homeboundFed);
      assert.ok(m.no_register.homeboundFed > m.duplicating.homeboundFed);
      assert.ok(m.duplicating.homeboundFed > m.no_secretary.homeboundFed);
      near(m.leaking.homeboundFed, m.faithful.homeboundFed, 1e-6);
      assert.strictEqual(m.no_register.namesDisclosed, 0);
      assert.strictEqual(m.no_register.lapseSeasons, 0);
    });
  }

  // 25. 400 deterministic fuzz configurations.
  check('robust: 400 deterministic fuzz configurations preserve conservation and bounds', () => {
    for (let i = 0; i < 400; i++) {
      const u = (t) => B.keyed(90001 + i, t, 211);
      const seasons = 1 + Math.floor(u(1) * 40);
      const cfg = {
        seed: 1 + Math.floor(u(2) * 50000),
        seasons: seasons,
        baseSupply: Math.floor(u(3) * 30),
        leanSupply: Math.floor(u(4) * 15),
        leanProb: u(5),
        soloCount: Math.floor(u(6) * 6),
        carrierCount: Math.floor(u(7) * 4),
        carrierDeps: 1 + Math.floor(u(8) * 5),
        grabberCount: Math.floor(u(9) * 3),
        grabSize: 1 + Math.floor(u(10) * 6),
        sybilCount: Math.floor(u(11) * 3),
        sybilNames: 1 + Math.floor(u(12) * 4),
        visitProb: u(13),
        proxyTokenLoss: u(14),
        refusalProb: u(15),
        dupTokens: Math.floor(u(16) * 5),
        leakProb: u(17),
        successionSeason: 1 + Math.floor(u(18) * (seasons + 1)),
        reenrolProb: u(19),
        theftShare: u(20)
      };
      const out = S.runAll(cfg, false, null);
      S.POLICIES.forEach(p => {
        assertConservation(out[p], 'fuzz ' + i + ' ' + p);
        assert.ok(out[p].worstHomeboundShort >= -1e-9);
        assert.ok(out[p].lapseSeasons >= 0);
      });
      near(out.leaking.homeboundFed, out.faithful.homeboundFed, 1e-8, 'fuzz ' + i + ' leak parity');
      assert.strictEqual(out.no_register.namesDisclosed, 0);
      assert.strictEqual(out.no_register.lapseSeasons, 0);
    }
  });

  // 26. Exact MAX_SEED boundaries.
  check('robust: final accepted seed and offset boundaries are exact', () => {
    const b24 = S.runBatch({ seed: S.MAX_SEED - 23 }, 24, 0);
    assert.strictEqual(b24.count, 24);
    assert.strictEqual(b24.diagnostics.conservationViolations, 0);
    assert.throws(() => S.runBatch({ seed: S.MAX_SEED - 22 }, 24, 0), /MAX_SEED/);
    const boff = S.runBatch({ seed: S.MAX_SEED - 10 }, 5, 6);
    assert.strictEqual(boff.count, 5);
    assert.throws(() => S.runBatch({ seed: S.MAX_SEED - 10 }, 5, 7), /MAX_SEED/);
  });
}

console.log('bench/secretary: ' + passed + ' checks passed' + (process.env.SECRETARY_ROBUST === '1' ? ' (robust).' : '.'));
