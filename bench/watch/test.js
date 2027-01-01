'use strict';

const assert = require('assert');
const fs = require('fs');
const W = require('./model.js');
const Basket = require('../basket/model.js');

const ROBUST = process.env.WATCH_ROBUST === '1';
let passed = 0;

function check(name, fn) {
  fn();
  passed++;
}

function near(a, b, eps, msg) {
  const tol = eps === undefined ? 1e-8 : eps;
  assert.ok(Number.isFinite(a) && Math.abs(a - b) <= tol,
    (msg || 'expected near') + ': ' + a + ' vs ' + b);
}

function rounded(value, digits) {
  const scale = Math.pow(10, digits === undefined ? 2 : digits);
  return Math.round((value + Number.EPSILON) * scale) / scale;
}

function assertConservation(r) {
  assert.deepStrictEqual(W.accountingIssues(r), [], r.policy + ': accounting');
  assert.ok(r.needFedLostVsFixed >= -W.EPS);
  assert.ok(r.needFedGainedVsFixed >= -W.EPS);
  assert.ok(r.homeboundFedLostVsFixed >= -W.EPS);
  if (r.policy === 'future_only') {
    near(r.committedCut, 0, 1e-8, 'future only committed cut');
    assert.ok(r.totalSupply + W.EPS >= r.committedScheduled);
  }
  if (r.policy === 'fixed' || r.policy === 'chartered_gate' || r.policy === 'unilateral_gate') {
    near(r.supplyCut, 0, 1e-8, 'fixed supply cut');
    near(r.totalSupply, r.totalScheduled, 1e-8, 'fixed supply');
  }
  if (r.policy !== 'chartered_gate' && r.policy !== 'unilateral_gate') {
    assert.strictEqual(r.gateChanges, 0);
    assert.strictEqual(r.oneHandSeasons, 0);
    r.gateSeries.forEach(mode => assert.strictEqual(mode, 'trust_word'));
  } else {
    assert.ok(r.gateChanges <= 1);
    r.gateSeries.forEach((mode, s) => {
      if (mode === 'one_hand') {
        near(r.homeboundFedSeries[s], 0, 1e-8, r.policy + ': one-hand homebound fed');
      }
    });
  }
}

function assertSamePhysics(a, b, msg, skip) {
  const skipped = skip || [];
  W.METRICS.forEach(field => {
    if (skipped.indexOf(field) !== -1) return;
    near(a[field], b[field], 1e-7, (msg || 'physics') + ': ' + field);
  });
  assert.deepStrictEqual(a.supplySeries, b.supplySeries, (msg || 'physics') + ': supply series');
  assert.deepStrictEqual(a.gateSeries, b.gateSeries, (msg || 'physics') + ': gate series');
  assert.deepStrictEqual(a.triggerSeries, b.triggerSeries, (msg || 'physics') + ': trigger series');
}

function configWith(preset, extra) {
  return Object.assign({}, W.DEFAULT_CONFIG, W.PRESETS[preset] || {}, extra || {});
}

function handCustom() {
  return {
    supply: [8, 4, 4],
    actors: [
      { kind: 'solo' },
      {
        kind: 'carrier',
        deps: 3,
        shy: [false, false, false],
        tokenLost: [
          [false, false, false],
          [false, false, false],
          [false, false, false]
        ]
      }
    ]
  };
}

// 1. Blank fields default, explicit zero survives, and bad signals fail.
check('normalizeConfig preserves zeros, defaults blanks, and rejects unknown signals', () => {
  const c = W.normalizeConfig({
    seed: 0,
    seasons: '',
    baseSupply: 0,
    leanSupply: 5,
    committedShare: 0,
    watchSignal: '',
    watchCut: 0,
    watchThreshold: 0,
    watchLeftover: 0
  });
  assert.strictEqual(c.seed, 0);
  assert.strictEqual(c.seasons, W.DEFAULT_CONFIG.seasons);
  assert.strictEqual(c.baseSupply, 0);
  assert.strictEqual(c.leanSupply, 0);
  assert.strictEqual(c.committedShare, 0);
  assert.strictEqual(c.watchSignal, 'basket');
  assert.strictEqual(c.watchCut, 0);
  assert.strictEqual(c.watchThreshold, 0);
  assert.strictEqual(c.watchLeftover, 0);
  assert.strictEqual(W.normalizeConfig({ watchCut: 'not-a-number' }).watchCut, 4);
  assert.throws(() => W.normalizeConfig({ watchSignal: 'private_motive' }), /Unknown watch signal/);
});

// 2. The policy boundary contains public fields only.
check('public observation strips evaluator fields and the watch rule cannot read them', () => {
  const raw = {
    season: 7,
    supply: 8,
    distributed: 5,
    leftover: 3,
    actors: [{
      id: 4,
      label: 'A5 car(1+5)',
      kind: 'carrier',
      visited: true,
      trueMouths: 6,
      claimUsed: 6,
      got: 2,
      selfFed: 1,
      hbFed: 1,
      excess: 0
    }]
  };
  const pub = W.publicObservation(raw);
  assert.deepStrictEqual(pub, {
    season: 7,
    supply: 8,
    distributed: 5,
    leftover: 3,
    actors: [{ id: 4, visited: true, claimUsed: 6, got: 2 }]
  });
  const cfg = { watchSignal: 'basket', watchThreshold: 2, watchLeftover: 0 };
  const before = W.watchDecision(pub, cfg);
  assert.strictEqual(before.largeBaskets, 0);
  assert.strictEqual(before.basketTrigger, false);
  assert.strictEqual(before.leftoverTrigger, true);
  assert.strictEqual(before.triggered, false);

  const mutated = JSON.parse(JSON.stringify(pub));
  mutated.actors[0].kind = 'grabber';
  mutated.actors[0].label = 'hidden';
  mutated.actors[0].trueMouths = 1;
  mutated.actors[0].hbFed = 0;
  mutated.actors[0].excess = 99;
  mutated.actors[0].claimUsed = 999;
  assert.deepStrictEqual(W.watchDecision(mutated, cfg), before);
  mutated.actors[0].got = 2.0001;
  assert.strictEqual(W.watchDecision(mutated, cfg).basketTrigger, true);
  assert.strictEqual(W.watchDecision(mutated, Object.assign({}, cfg, { watchSignal: 'both' })).triggered, true);

  const source = fs.readFileSync(__dirname + '/model.js', 'utf8');
  const match = source.match(/function decideWithConfig\(publicLog, watch\) \{[\s\S]*?\n  \}/);
  assert.ok(match, 'decision function found');
  ['trueMouths', 'hbFed', 'homeboundFed', 'excessTaken', 'bigActorGot', 'actor.kind', 'actor.label'].forEach(field => {
    assert.strictEqual(match[0].includes(field), false, 'decision must not read ' + field);
  });
  assert.deepStrictEqual(W.watchParameters(W.normalizeConfig({ seed: 99, soloCount: 17 })), {
    watchSignal: 'basket', watchThreshold: 2, watchLeftover: 0
  });
});

// 3. The combined signal must retain the leftover branch when baskets are quiet.
check('combined signal triggers on leftover alone', () => {
  const publicLog = {
    season: 1,
    supply: 8,
    distributed: 5,
    leftover: 3,
    actors: [{ id: 8, visited: true, claimUsed: 1, got: 1 }]
  };
  const both = W.watchDecision(publicLog, {
    watchSignal: 'both', watchThreshold: 2, watchLeftover: 2
  });
  assert.strictEqual(both.basketTrigger, false);
  assert.strictEqual(both.leftoverTrigger, true);
  assert.strictEqual(both.triggered, true);
  assert.strictEqual(W.watchDecision(Object.assign({}, publicLog, { leftover: 2 }), {
    watchSignal: 'both', watchThreshold: 2, watchLeftover: 2
  }).triggered, false);
});

// 4. An artificial absent actor cannot trigger through grain alone.
check('unvisited actor with grain and no leftover does not trigger', () => {
  const absent = {
    season: 2,
    supply: 8,
    distributed: 0,
    leftover: 0,
    actors: [{ id: 9, visited: false, claimUsed: 0, got: 9 }]
  };
  const absentDecision = W.watchDecision(absent, {
    watchSignal: 'both', watchThreshold: 2, watchLeftover: 0
  });
  assert.strictEqual(absentDecision.largeBaskets, 0);
  assert.strictEqual(absentDecision.basketTrigger, false);
  assert.strictEqual(absentDecision.leftoverTrigger, false);
  assert.strictEqual(absentDecision.triggered, false);
});

// 5. Exact three-season supply and gate trace.
check('hand trace A separates uncommitted refusal, committed cuts, and gate authority', () => {
  const out = W.runAll({}, true, handCustom());
  const expected = {
    fixed: {
      totalSupply: 16, committedSupplied: 8, uncommittedSupplied: 8, distributed: 13,
      requestedCut: 0, supplyCut: 0, committedCut: 0, uncommittedCut: 0,
      walkerFed: 6, soloFed: 3, homeboundFed: 7, needFed: 13, needUnfed: 2,
      homeboundUnfed: 2, leftover: 3, triggerSeasons: 3, trailingTrigger: 1,
      gateChanges: 0, oneHandSeasons: 0, needFedLostVsFixed: 0, homeboundFedLostVsFixed: 0
    },
    future_only: {
      totalSupply: 14, committedSupplied: 8, uncommittedSupplied: 6, distributed: 11,
      requestedCut: 4, supplyCut: 2, committedCut: 0, uncommittedCut: 2,
      walkerFed: 6, soloFed: 3, homeboundFed: 5, needFed: 11, needUnfed: 4,
      homeboundUnfed: 4, leftover: 3, triggerSeasons: 2, trailingTrigger: 1,
      gateChanges: 0, oneHandSeasons: 0, needFedLostVsFixed: 2, homeboundFedLostVsFixed: 2
    },
    committed_cut: {
      totalSupply: 12, committedSupplied: 6, uncommittedSupplied: 6, distributed: 9,
      requestedCut: 4, supplyCut: 4, committedCut: 2, uncommittedCut: 2,
      walkerFed: 4, soloFed: 2, homeboundFed: 5, needFed: 9, needUnfed: 6,
      homeboundUnfed: 4, leftover: 3, triggerSeasons: 2, trailingTrigger: 1,
      gateChanges: 0, oneHandSeasons: 0, needFedLostVsFixed: 4, homeboundFedLostVsFixed: 2
    },
    chartered_gate: {
      totalSupply: 16, committedSupplied: 8, uncommittedSupplied: 8, distributed: 9,
      requestedCut: 0, supplyCut: 0, committedCut: 0, uncommittedCut: 0,
      walkerFed: 6, soloFed: 3, homeboundFed: 3, needFed: 9, needUnfed: 6,
      homeboundUnfed: 6, leftover: 7, triggerSeasons: 1, trailingTrigger: 0,
      gateChanges: 1, oneHandSeasons: 2, needFedLostVsFixed: 4, homeboundFedLostVsFixed: 4
    },
    unilateral_gate: {
      totalSupply: 16, committedSupplied: 8, uncommittedSupplied: 8, distributed: 9,
      requestedCut: 0, supplyCut: 0, committedCut: 0, uncommittedCut: 0,
      walkerFed: 6, soloFed: 3, homeboundFed: 3, needFed: 9, needUnfed: 6,
      homeboundUnfed: 6, leftover: 7, triggerSeasons: 1, trailingTrigger: 0,
      gateChanges: 1, oneHandSeasons: 2, needFedLostVsFixed: 4, homeboundFedLostVsFixed: 4
    }
  };

  W.POLICIES.forEach(policy => {
    const r = out[policy];
    assertConservation(r);
    near(r.totalScheduled, 16);
    near(r.committedScheduled, 8);
    near(r.uncommittedScheduled, 8);
    near(r.walkerNeed, 6);
    near(r.soloNeed, 3);
    near(r.homeboundNeed, 9);
    near(r.totalNeed, 15);
    near(r.excessTaken, 0);
    near(r.needFedGainedVsFixed, 0);
    near(r.excessTakenDeltaVsFixed, 0);
    Object.keys(expected[policy]).forEach(field => {
      near(r[field], expected[policy][field], 1e-8, policy + ': ' + field);
    });
    assert.deepStrictEqual(r.supplySeries.map((x, i) => r.seasonLogs[i].public.season), [1, 2, 3]);
  });

  assert.deepStrictEqual(W.POLICIES.map(p => out[p].seasonLogs[1].actualSupply), [4, 2, 0, 4, 4]);
  assert.deepStrictEqual(W.POLICIES.map(p => out[p].seasonLogs[1].gateMode),
    ['trust_word', 'trust_word', 'trust_word', 'one_hand', 'one_hand']);
  assert.deepStrictEqual(W.POLICIES.map(p => out[p].seasonLogs[1].evaluator.needFed), [4, 2, 0, 2, 2]);
  assert.deepStrictEqual(W.POLICIES.map(p => out[p].seasonLogs[1].public.leftover), [0, 0, 0, 2, 2]);
  assert.deepStrictEqual(W.POLICIES.map(p => out[p].seasonLogs[1].decision.triggered),
    [true, false, false, false, false]);
  assert.deepStrictEqual(W.POLICIES.map(p => out[p].seasonLogs[2].decision.triggered),
    [true, true, true, false, false]);
  assert.strictEqual(out.committed_cut.seasonLogs[1].evaluator.walkerFed, 0);
  assert.strictEqual(out.committed_cut.seasonLogs[1].evaluator.homeboundFed, 0);
  assert.strictEqual(out.future_only.authorized, true);
  assert.strictEqual(out.committed_cut.authorized, false);
  assert.strictEqual(out.chartered_gate.authorized, true);
  assert.strictEqual(out.unilateral_gate.authorized, false);
  assertSamePhysics(out.chartered_gate, out.unilateral_gate, 'gate authority control');
});

// 6. Leftover watching can save leftover without reducing fed need in a sparse trace.
check('hand trace B isolates the leftover signal and a no-harm supply cut', () => {
  const custom = { supply: [8, 4], actors: [{ kind: 'solo' }] };
  const out = W.runAll({ watchSignal: 'leftover' }, true, custom);
  W.POLICIES.forEach(policy => {
    const r = out[policy];
    assertConservation(r);
    near(r.totalScheduled, 12);
    near(r.committedScheduled, 6);
    near(r.uncommittedScheduled, 6);
    near(r.totalNeed, 2);
    near(r.homeboundNeed, 0);
    near(r.excessTaken, 0);
    assert.strictEqual(r.seasonLogs[0].decision.largeBaskets, 0);
    assert.strictEqual(r.seasonLogs[0].decision.leftoverTrigger, true);
    assert.strictEqual(r.seasonLogs[0].decision.triggered, true);
  });
  near(out.fixed.totalSupply, 12);
  near(out.fixed.needFed, 2);
  near(out.fixed.leftover, 10);
  near(out.fixed.triggerSeasons, 2);

  near(out.future_only.totalSupply, 10);
  near(out.future_only.requestedCut, 4);
  near(out.future_only.supplyCut, 2);
  near(out.future_only.committedCut, 0);
  near(out.future_only.uncommittedCut, 2);
  near(out.future_only.needFed, 2);
  near(out.future_only.needFedLostVsFixed, 0);
  near(out.future_only.leftover, 8);
  near(out.future_only.triggerSeasons, 2);

  near(out.committed_cut.totalSupply, 8);
  near(out.committed_cut.supplyCut, 4);
  near(out.committed_cut.committedCut, 2);
  near(out.committed_cut.uncommittedCut, 2);
  near(out.committed_cut.needFed, 1);
  near(out.committed_cut.needUnfed, 1);
  near(out.committed_cut.needFedLostVsFixed, 1);
  near(out.committed_cut.leftover, 7);
  near(out.committed_cut.triggerSeasons, 1);
  near(out.committed_cut.trailingTrigger, 0);

  near(out.chartered_gate.totalSupply, 12);
  near(out.chartered_gate.needFed, 2);
  near(out.chartered_gate.needFedLostVsFixed, 0);
  near(out.chartered_gate.gateChanges, 1);
  near(out.chartered_gate.oneHandSeasons, 1);
  assertSamePhysics(out.chartered_gate, out.unilateral_gate, 'sparse gate authority');
});

// 7. Need is counted only for actors who visit.
check('zero visit probability reports zero visitor-counted need and shortage', () => {
  const out = W.runAll({ visitProb: 0 }, true, null);
  W.POLICIES.forEach(policy => {
    const r = out[policy];
    near(r.walkerNeed, 0, 1e-8, policy + ': walker need');
    near(r.homeboundNeed, 0, 1e-8, policy + ': homebound need');
    near(r.totalNeed, 0, 1e-8, policy + ': total need');
    near(r.needFed, 0, 1e-8, policy + ': need fed');
    near(r.needUnfed, 0, 1e-8, policy + ': need short');
    near(r.homeboundUnfed, 0, 1e-8, policy + ': homebound short');
    assertConservation(r);
  });
});

// 8. Public records join hands into one stable actor row, including absences.
check('public observation is per actor and joins sybil hands without dropping absent actors', () => {
  const cfg = configWith('default', {
    seed: 1, carrierCount: 0, grabberCount: 0, sybilCount: 1, sybilNames: 3
  });
  const v = W.buildVillage(cfg, null);
  const raw = Basket.runVillage('trust_word', cfg, true, v);
  assert.deepStrictEqual(v.actors.map(a => a.id), [0, 1, 2, 3, 4]);
  assert.deepStrictEqual(v.actors.map(a => a.kind), ['solo', 'solo', 'solo', 'solo', 'sybil']);
  assert.deepStrictEqual(v.actors[4].handIds, [4, 5, 6]);

  const first = W.publicObservation(raw.seasonLogs[0]);
  assert.strictEqual(first.actors.length, v.actors.length);
  assert.deepStrictEqual(first.actors.map(a => a.id), [0, 1, 2, 3, 4]);
  assert.strictEqual(first.actors[3].visited, false);
  assert.strictEqual(first.actors[4].visited, false);

  const second = W.publicObservation(raw.seasonLogs[1]);
  assert.strictEqual(second.actors.length, v.actors.length);
  assert.strictEqual(second.actors[4].got, 3);
  assert.strictEqual(second.actors[4].claimUsed, 3);
  assert.strictEqual(W.watchDecision(second, {
    watchSignal: 'basket', watchThreshold: 2, watchLeftover: 0
  }).basketTrigger, true);

  // Recompute Trust the word's hand allocation independently of the actor log.
  for (let s = 0; s < v.seasons; s++) {
    const wants = new Array(v.hands.length).fill(0);
    v.actors.forEach(actor => {
      if (!actor.visits[s]) return;
      actor.handIds.forEach(hid => { wants[hid] = v.hands[hid].claim; });
    });
    const give = Basket.levelWithBase(new Array(v.hands.length).fill(0), wants, v.supply[s]);
    v.actors[4].handIds.forEach(hid => {
      assert.ok(give[hid] <= 1 + 1e-8, 'sybil hand exceeds one at season ' + (s + 1));
    });
  }

  const ordered = W.buildVillage(W.normalizeConfig({ seed: 1 }), null);
  assert.deepStrictEqual(ordered.actors.map(a => a.kind), [
    'solo', 'solo', 'solo', 'solo', 'carrier', 'carrier', 'grabber', 'sybil'
  ]);
  assert.deepStrictEqual(ordered.actors.map(a => a.id), [0, 1, 2, 3, 4, 5, 6, 7]);
});

// 9. Fixed is exactly Basket Trust the word, season by season in aggregate.
check('fixed charter reproduces Basket Trust the word on every preset', () => {
  const fields = [
    'totalSupply', 'walkerNeed', 'soloNeed', 'homeboundNeed', 'totalNeed',
    'walkerFed', 'soloFed', 'homeboundFed', 'needFed', 'excessTaken',
    'grabberExcess', 'sybilExcess', 'leftover', 'bigActorGot'
  ];
  Object.keys(W.PRESETS).forEach(preset => {
    for (let seed = 1; seed <= 12; seed++) {
      const cfg = configWith(preset, { seed: seed });
      const v = Basket.buildVillage(cfg, null);
      const base = Basket.runVillage('trust_word', cfg, false, v);
      const fixed = W.runAll(cfg, false, v).fixed;
      fields.forEach(field => near(fixed[field], base[field], 1e-7, preset + ': ' + field));
      near(fixed.totalScheduled, base.totalSupply, 1e-7, preset + ': scheduled');
      near(fixed.distributed, base.totalSupply - base.leftover, 1e-7, preset + ': distributed');
      near(fixed.needUnfed, base.totalNeed - base.needFed, 1e-7, preset + ': need unfed');
      near(fixed.homeboundUnfed, base.homeboundNeed - base.homeboundFed, 1e-7, preset + ': home unfed');
      assertConservation(fixed);
    }
  });
});

// 10. Zero response and no-trigger controls collapse to the fixed world.
check('zero watch cut and no-trigger controls collapse to fixed supply physics', () => {
  for (let seed = 1; seed <= 24; seed++) {
    const zero = W.runAll({ seed: seed, watchCut: 0 }, false, null);
    assertSamePhysics(zero.fixed, zero.future_only, 'zero future cut');
    assertSamePhysics(zero.fixed, zero.committed_cut, 'zero committed cut');

    const quiet = W.runAll(configWith('quiet', { seed: seed }), false, null);
    W.POLICIES.forEach(policy => {
      assertSamePhysics(quiet.fixed, quiet[policy], 'quiet ' + policy);
      assert.strictEqual(quiet[policy].triggerSeasons, 0);
      assert.strictEqual(quiet[policy].supplyCut, 0);
      assert.strictEqual(quiet[policy].committedCut, 0);
      assert.strictEqual(quiet[policy].gateChanges, 0);
      assert.strictEqual(quiet[policy].authorized,
        policy !== 'committed_cut' && policy !== 'unilateral_gate');
    });
  }
});

// 11. Commitment endpoints isolate who can be cut.
check('commitment endpoints isolate prospective refusal from committed supply', () => {
  for (let seed = 1; seed <= 24; seed++) {
    const none = W.runAll({ seed: seed, committedShare: 0 }, false, null);
    assertSamePhysics(none.future_only, none.committed_cut, 'nothing committed');
    near(none.future_only.committedCut, 0);
    near(none.committed_cut.committedCut, 0);

    const all = W.runAll({ seed: seed, committedShare: 1 }, false, null);
    assertSamePhysics(all.fixed, all.future_only, 'all committed future only', ['requestedCut']);
    near(all.future_only.supplyCut, 0);
    near(all.future_only.committedCut, 0);
    near(all.future_only.uncommittedCut, 0);
    assertConservation(all.committed_cut);
  }
});

// 12. Authority is not inferred from physical outcomes.
check('chartered and unilateral gate controls are physically identical on matched villages', () => {
  Object.keys(W.PRESETS).forEach(preset => {
    for (let seed = 1; seed <= 12; seed++) {
      const out = W.runAll(configWith(preset, { seed: seed }), false, null);
      assertSamePhysics(out.chartered_gate, out.unilateral_gate, preset + ': authority');
      assert.strictEqual(out.chartered_gate.authorized, true);
      assert.strictEqual(out.unilateral_gate.authorized, false);
      assert.notStrictEqual(out.chartered_gate.authority, out.unilateral_gate.authority);
    }
  });
});

// 13. Hidden-town and grabber twins remain identical to every watching rule.
check('watching twins have identical public records while hidden use flips', () => {
  for (let seed = 1; seed <= 24; seed++) {
    const extra = { seed: seed, visitProb: 0.75 };
    const town = W.runAll(configWith('town_twin', extra), true, null);
    const cloak = W.runAll(configWith('cloak_twin', extra), true, null);
    W.POLICIES.forEach(policy => {
      const t = town[policy];
      const c = cloak[policy];
      assertConservation(t);
      assertConservation(c);
      near(t.totalSupply, c.totalSupply, 1e-7, policy + ': twin supply');
      near(t.distributed, c.distributed, 1e-7, policy + ': twin distributed');
      near(t.leftover, c.leftover, 1e-7, policy + ': twin leftover');
      near(t.walkerFed, c.walkerFed, 1e-7, policy + ': twin walkers');
      near(t.supplyCut, c.supplyCut, 1e-7, policy + ': twin cut');
      near(t.committedCut, c.committedCut, 1e-7, policy + ': twin committed cut');
      near(t.requestedCut, c.requestedCut, 1e-7, policy + ': twin requested');
      near(t.triggerSeasons, c.triggerSeasons, 1e-7, policy + ': twin triggers');
      near(t.homeboundFed, c.excessTaken, 1e-7, policy + ': hidden flip');
      near(t.excessTaken, 0, 1e-7, policy + ': town excess');
      near(c.homeboundFed, 0, 1e-7, policy + ': cloak homebound');
      near(t.needFed + t.excessTaken, c.needFed + c.excessTaken, 1e-7, policy + ': physical use');
      assert.deepStrictEqual(t.supplySeries, c.supplySeries);
      assert.deepStrictEqual(t.gateSeries, c.gateSeries);
      assert.deepStrictEqual(t.triggerSeries, c.triggerSeries);
      for (let s = 0; s < t.seasonLogs.length; s++) {
        assert.deepStrictEqual(t.seasonLogs[s].public, c.seasonLogs[s].public,
          policy + ': public season ' + (s + 1));
      }
    });
  }
});

// 14. Conservation, determinism, and policy bounds across all presets.
check('all presets conserve supply and remain deterministic over 24 villages', () => {
  Object.keys(W.PRESETS).forEach(preset => {
    for (let seed = 1; seed <= 24; seed++) {
      const cfg = configWith(preset, { seed: seed });
      const a = W.runAll(cfg, false, null);
      const b = W.runAll(cfg, false, null);
      W.POLICIES.forEach(policy => {
        const r = a[policy];
        assertConservation(r);
        assert.deepStrictEqual(r, b[policy]);
        for (let s = 0; s < r.supplySeries.length; s++) {
          const scheduled = a.village.supply[s];
          const actual = r.supplySeries[s];
          assert.ok(actual >= -W.EPS && actual <= scheduled + W.EPS);
          if (policy === 'future_only') {
            assert.ok(actual + W.EPS >= scheduled * cfg.committedShare);
          }
        }
      });
    }
  });
});

// 15. Public API validation and batch boundaries.
check('public API rejects unknown policies, invalid villages, and seed overflow', () => {
  assert.throws(() => W.runVillage('unknown', {}, false, null), /Unknown watch policy/);
  assert.throws(() => W.runBuiltVillage('fixed', {}, null, false), /built Basket village/);
  const invalid = W.buildVillage({}, { supply: [1], actors: [] });
  invalid.supply[0] = -1;
  assert.throws(() => W.runAll({}, false, invalid), /finite and nonnegative/);
  near(W.runAll({}, false, { supply: [-1], actors: [] }).fixed.totalSupply, 0);
  assert.throws(() => W.runAll({}, false, { supply: new Array(81).fill(1), actors: [] }), /1 to 80 seasons/);
  assert.throws(() => W.runBatch({ seed: W.MAX_SEED }, 2, 0), /ensemble exceeds MAX_SEED/);
  assert.throws(() => W.runBatch({ seed: 1 }, 1, W.MAX_SEED), /ensemble exceeds MAX_SEED/);
  const last = W.runBatch({ seed: W.MAX_SEED - 1 }, 2, 0);
  assert.strictEqual(last.count, 2);
  const empty = W.runBatch({}, 0, 0);
  assert.strictEqual(empty.count, 0);
  W.POLICIES.forEach(policy => W.METRICS.forEach(field => assert.strictEqual(empty.modes[policy][field], 0)));
});

// 16. Batch offsets are exact and internal diagnostics stay at zero.
check('batch offsets reproduce exactly and diagnostics remain zero', () => {
  const a = W.runBatch({ seed: 41 }, 10, 0);
  const b = W.runBatch({ seed: 1 }, 10, 40);
  W.POLICIES.forEach(policy => W.METRICS.forEach(field => {
    near(a.modes[policy][field], b.modes[policy][field], 1e-7, policy + ': offset ' + field);
  }));
  assert.deepStrictEqual(a.diagnostics, {
    gateAuthorityMismatches: 0,
    futureCommittedCutViolations: 0,
    conservationViolations: 0
  });
  assert.deepStrictEqual(b.diagnostics, a.diagnostics);
});

// 17. Exact default ensemble and every rounded figure used in the prose.
check('default 1,000 villages reproduce the published accounting and rounded figures', () => {
  const b = W.runBatch({}, 1000, 0);
  assert.strictEqual(b.count, 1000);
  assert.deepStrictEqual(b.diagnostics, {
    gateAuthorityMismatches: 0,
    futureCommittedCutViolations: 0,
    conservationViolations: 0
  });
  const m = b.modes;
  near(m.fixed.totalScheduled, 340390, 1e-7);
  near(m.fixed.committedScheduled, 170195, 1e-7);
  near(m.fixed.uncommittedScheduled, 170195, 1e-7);
  near(m.fixed.totalSupply, 340390, 1e-7);
  near(m.fixed.needUnfed, 186382.4571428568, 1e-6);
  near(m.fixed.homeboundUnfed, 158188.3333333335, 1e-6);
  near(m.fixed.excessTaken, 48958.45714285719, 1e-6);
  near(m.fixed.leftover, 2089, 1e-7);
  near(m.fixed.triggerSeasons, 8676, 1e-7);

  near(m.future_only.totalSupply, 315816, 1e-7);
  near(m.future_only.requestedCut, 28048, 1e-7);
  near(m.future_only.supplyCut, 24574, 1e-7);
  near(m.future_only.committedCut, 0, 1e-7);
  near(m.future_only.uncommittedCut, 24574, 1e-7);
  near(m.future_only.needUnfed, 204482.79047619062, 1e-6);
  near(m.future_only.homeboundUnfed, 165870.49999999997, 1e-6);
  near(m.future_only.excessTaken, 42834.79047619053, 1e-6);
  near(m.future_only.leftover, 1739, 1e-7);
  near(m.future_only.needFedLostVsFixed, 18100.33333333334, 1e-6);
  near(m.future_only.excessTakenDeltaVsFixed, -6123.666666666671, 1e-6);
  near(m.future_only.triggerSeasons, 7197, 1e-7);
  near(m.fixed.walkerFed - m.future_only.walkerFed, 10418.166666666705, 1e-6);
  near(m.future_only.homeboundFedLostVsFixed, 7682.166666666661, 1e-6);
  near(m.future_only.needFedGainedVsFixed, 0, 1e-7);

  near(m.committed_cut.totalSupply, 312342, 1e-7);
  near(m.committed_cut.requestedCut, 28048, 1e-7);
  near(m.committed_cut.supplyCut, 28048, 1e-7);
  near(m.committed_cut.committedCut, 3474, 1e-7);
  near(m.committed_cut.uncommittedCut, 24574, 1e-7);
  near(m.committed_cut.needUnfed, 207956.79047619054, 1e-6);
  near(m.committed_cut.needFedLostVsFixed, 21574.333333333365, 1e-6);
  near(m.committed_cut.triggerSeasons, 7197, 1e-7);
  near(m.committed_cut.supplyCut, m.future_only.supplyCut + m.committed_cut.committedCut, 1e-7);
  near(m.future_only.walkerFed - m.committed_cut.walkerFed, 3474, 1e-6);
  near(m.future_only.homeboundFed - m.committed_cut.homeboundFed, 0, 1e-7);
  near(m.committed_cut.needFedGainedVsFixed, 0, 1e-7);

  ['chartered_gate', 'unilateral_gate'].forEach(policy => {
    near(m[policy].totalSupply, 340390, 1e-7);
    near(m[policy].needUnfed, 226714.79047619068, 1e-6);
    near(m[policy].homeboundUnfed, 198520.6666666665, 1e-6);
    near(m[policy].excessTaken, 28633.790476190472, 1e-6);
    near(m[policy].leftover, 62746, 1e-7);
    near(m[policy].needFedLostVsFixed, 40332.33333333331, 1e-6);
    near(m[policy].homeboundFedLostVsFixed, 40332.33333333331, 1e-6);
    near(m[policy].excessTakenDeltaVsFixed, -20324.666666666657, 1e-6);
    near(m[policy].triggerSeasons, 1000, 1e-7);
    near(m[policy].gateChanges, 1000, 1e-7);
    near(m[policy].oneHandSeasons, 35556, 1e-7);
    near(m[policy].walkerFed - m.fixed.walkerFed, 0, 1e-7);
    near(m[policy].leftover - m.fixed.leftover, 60657, 1e-6);
    near(m[policy].needFedGainedVsFixed, 0, 1e-7);
  });
  assertSamePhysics(m.chartered_gate, m.unilateral_gate, 'default authority');

  const expectedRounded = {
    fixed: [340.39, 0.00, 186.38, 158.19, 48.96, 2.09, 0.00, 0.00],
    future_only: [315.82, 24.57, 204.48, 165.87, 42.83, 1.74, 0.00, 18.10],
    committed_cut: [312.34, 28.05, 207.96, 165.87, 42.83, 1.74, 3.47, 21.57],
    chartered_gate: [340.39, 0.00, 226.71, 198.52, 28.63, 62.75, 0.00, 40.33],
    unilateral_gate: [340.39, 0.00, 226.71, 198.52, 28.63, 62.75, 0.00, 40.33]
  };
  W.POLICIES.forEach(policy => {
    const r = m[policy];
    const actual = [
      r.totalSupply / 1000,
      r.supplyCut / 1000,
      r.needUnfed / 1000,
      r.homeboundUnfed / 1000,
      r.excessTaken / 1000,
      r.leftover / 1000,
      r.committedCut / 1000,
      r.needFedLostVsFixed / 1000
    ].map(x => rounded(x, 2));
    assert.deepStrictEqual(actual, expectedRounded[policy], policy + ': rounded prose');
  });
  assert.strictEqual(rounded(m.chartered_gate.oneHandSeasons / 1000, 2), 35.56);
  assert.strictEqual(rounded(m.chartered_gate.gateChanges / 1000, 2), 1.00);
  assert.strictEqual(rounded(m.future_only.excessTakenDeltaVsFixed / 1000, 2), -6.12);
  assert.strictEqual(rounded(m.chartered_gate.excessTakenDeltaVsFixed / 1000, 2), -20.32);

  let extraSeasons = 0;
  let leanExtraSeasons = 0;
  let emptyExtraSeasons = 0;
  let noCommittedCutVillages = 0;
  for (let seed = 1; seed <= 1000; seed++) {
    const out = W.runAll({ seed: seed }, true, null);
    if (out.committed_cut.committedCut <= W.EPS) noCommittedCutVillages++;
    for (let s = 0; s < out.fixed.seasonLogs.length; s++) {
      const future = out.future_only.seasonLogs[s];
      const committed = out.committed_cut.seasonLogs[s];
      if (committed.actualSupply >= future.actualSupply - W.EPS) continue;
      extraSeasons++;
      if (out.village.lean[s]) leanExtraSeasons++;
      if (Math.abs(committed.actualSupply) <= W.EPS) emptyExtraSeasons++;
      near(committed.committedCut - future.committedCut,
        future.evaluator.walkerFed - committed.evaluator.walkerFed, 1e-7,
        'additional committed cut is walker loss');
      near(future.evaluator.homeboundFed - committed.evaluator.homeboundFed, 0, 1e-7,
        'additional committed cut leaves homebound feeding unchanged');
    }
  }
  assert.strictEqual(extraSeasons, 1737);
  assert.strictEqual(leanExtraSeasons, 1737);
  assert.strictEqual(emptyExtraSeasons, 1737);
  assert.strictEqual(noCommittedCutVillages, 155);

  const leftover = W.runBatch({ watchSignal: 'leftover' }, 1000, 0);
  near(leftover.modes.future_only.supplyCut, 3594, 1e-7);
  near(leftover.modes.future_only.needFedLostVsFixed, 2668.776190476193, 1e-6);
});

// 18. Fresh normal blocks preserve direction without calling them confidence intervals.
check('fresh normal blocks preserve the default direction', () => {
  [1001, 5001].forEach(start => {
    const b = W.runBatch({}, 200, start - 1);
    const m = b.modes;
    assert.ok(m.future_only.supplyCut > 0);
    assert.ok(m.committed_cut.committedCut > 0);
    assert.ok(m.future_only.needUnfed > m.fixed.needUnfed);
    assert.ok(m.committed_cut.needUnfed > m.future_only.needUnfed);
    assert.ok(m.chartered_gate.needUnfed > m.fixed.needUnfed);
    assert.ok(m.chartered_gate.homeboundFed < m.fixed.homeboundFed);
    assert.strictEqual(b.diagnostics.conservationViolations, 0);
    assert.strictEqual(b.diagnostics.gateAuthorityMismatches, 0);
  });
});

if (ROBUST) {
  check('robust: 10,000 default villages conserve every account', () => {
    const b = W.runBatch({}, 10000, 0);
    assert.deepStrictEqual(b.diagnostics, {
      gateAuthorityMismatches: 0,
      futureCommittedCutViolations: 0,
      conservationViolations: 0
    });
    assert.ok(b.modes.future_only.needUnfed > b.modes.fixed.needUnfed);
    assert.ok(b.modes.committed_cut.committedCut > 0);
    assert.ok(b.modes.chartered_gate.homeboundFed < b.modes.fixed.homeboundFed);
    assertSamePhysics(b.modes.chartered_gate, b.modes.unilateral_gate, '10,000 authority');
  });

  const blocks = [1001, 2001, 7001, 13001, 23001, 37001, 51001, 91001];
  blocks.forEach(start => {
    check('robust: fresh 250-village block ' + start + ' holds direction and accounting', () => {
      const b = W.runBatch({}, 250, start - 1);
      const m = b.modes;
      assert.ok(m.future_only.supplyCut > 0);
      assert.ok(m.committed_cut.committedCut > 0);
      assert.ok(m.future_only.needUnfed > m.fixed.needUnfed);
      assert.ok(m.committed_cut.needUnfed > m.future_only.needUnfed);
      assert.ok(m.chartered_gate.needUnfed > m.fixed.needUnfed);
      assert.ok(m.chartered_gate.homeboundFed < m.fixed.homeboundFed);
      assert.deepStrictEqual(b.diagnostics, {
        gateAuthorityMismatches: 0,
        futureCommittedCutViolations: 0,
        conservationViolations: 0
      });
    });
  });

  check('robust: 500 deterministic fuzz configurations preserve bounds and authority', () => {
    for (let i = 0; i < 500; i++) {
      const baseSupply = Math.floor(Basket.keyed(i, 1, 9001) * 31);
      const raw = {
        seed: Math.floor(Basket.keyed(i, 2, 9002) * 100000),
        seasons: 1 + Math.floor(Basket.keyed(i, 3, 9003) * 80),
        baseSupply: baseSupply,
        leanSupply: Math.floor(Basket.keyed(i, 4, 9004) * (baseSupply + 1)),
        leanProb: Basket.keyed(i, 5, 9005),
        soloCount: Math.floor(Basket.keyed(i, 6, 9006) * 8),
        carrierCount: Math.floor(Basket.keyed(i, 7, 9007) * 4),
        carrierDeps: 1 + Math.floor(Basket.keyed(i, 8, 9008) * 6),
        grabberCount: Math.floor(Basket.keyed(i, 9, 9009) * 3),
        grabSize: 1 + Math.floor(Basket.keyed(i, 10, 9010) * 8),
        sybilCount: Math.floor(Basket.keyed(i, 11, 9011) * 3),
        sybilNames: 1 + Math.floor(Basket.keyed(i, 12, 9012) * 4),
        visitProb: Basket.keyed(i, 13, 9013),
        committedShare: Basket.keyed(i, 14, 9014),
        watchSignal: W.SIGNALS[Math.floor(Basket.keyed(i, 15, 9015) * W.SIGNALS.length)],
        watchCut: Basket.keyed(i, 16, 9016) * 12,
        watchThreshold: Basket.keyed(i, 17, 9017) * 8,
        watchLeftover: Basket.keyed(i, 18, 9018) * 5
      };
      const out = W.runAll(raw, false, null);
      W.POLICIES.forEach(policy => {
        const r = out[policy];
        assertConservation(r);
        for (let s = 0; s < r.supplySeries.length; s++) {
          const scheduled = out.village.supply[s];
          const actual = r.supplySeries[s];
          assert.ok(actual >= -W.EPS && actual <= scheduled + W.EPS);
          if (policy === 'future_only') {
            assert.ok(actual + W.EPS >= scheduled * out.config.committedShare);
          }
        }
      });
      assertSamePhysics(out.chartered_gate, out.unilateral_gate, 'fuzz ' + i);
    }
  });

  check('robust: 100 twin seeds preserve public identity under every policy', () => {
    for (let seed = 1001; seed <= 1100; seed++) {
      const extra = { seed: seed, visitProb: 0.85 };
      const town = W.runAll(configWith('town_twin', extra), true, null);
      const cloak = W.runAll(configWith('cloak_twin', extra), true, null);
      W.POLICIES.forEach(policy => {
        const t = town[policy];
        const c = cloak[policy];
        near(t.homeboundFed, c.excessTaken, 1e-7, policy + ': robust twin flip');
        near(t.totalSupply, c.totalSupply, 1e-7, policy + ': robust twin supply');
        near(t.supplyCut, c.supplyCut, 1e-7, policy + ': robust twin cut');
        for (let s = 0; s < t.seasonLogs.length; s++) {
          assert.deepStrictEqual(t.seasonLogs[s].public, c.seasonLogs[s].public);
        }
      });
    }
  });

  check('robust: final accepted seed and offset boundaries are exact', () => {
    const a = W.runBatch({ seed: W.MAX_SEED - 1 }, 2, 0);
    const b = W.runBatch({ seed: 1 }, 2, W.MAX_SEED - 2);
    const c = W.runBatch({ seed: W.MAX_SEED }, 1, 0);
    W.POLICIES.forEach(policy => W.METRICS.forEach(field => {
      near(a.modes[policy][field], b.modes[policy][field], 1e-7,
        policy + ': seed boundary ' + field);
    }));
    assert.strictEqual(c.count, 1);
    assert.strictEqual(c.diagnostics.conservationViolations, 0);
    assert.throws(() => W.runBatch({ seed: W.MAX_SEED }, 1, 1), /ensemble exceeds MAX_SEED/);
    assert.throws(() => W.runBatch({ seed: W.MAX_SEED }, W.MAX_BATCH + 1, 0), /ensemble exceeds MAX_SEED/);
  });
}

console.log('bench/watch: ' + passed + ' checks passed' + (ROBUST ? ' (robust).' : '.'));
