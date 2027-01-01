/*
 * The secretary bench — "Leave the promise with the people, not the register."
 *
 * Reuses Basket's released-corner supply, keyed hash, piecewise-linear
 * water-filling (levelWithBase), and actors (solo walkers, carriers for the
 * homebound, grabbers, and sybils) across 40 seasons.
 *
 * Compares seven matched policies on the same villages:
 *   1. no_secretary  — Trust the word (no secretary, no register; Basket parity)
 *   2. faithful      — Faithful private register (secretary alone reads names)
 *   3. refusing      — Refusing secretary (stipulated refusal rate on enrolment)
 *   4. duplicating   — Duplicating secretary (extra tokens redeemed by grabbers/sybils)
 *   5. leaking       — Leaking secretary (per-season chance register names go public)
 *   6. succession    — Succession with a lost register (secretary dies; successor "knew not")
 *   7. no_register   — Bearer tokens held by people, no list ("or not at all"; road loss/theft)
 *
 * Offers Z_REGISTER_AS_MEMORY: taking the keeper's register as the thing that
 * keeps faith with the homebound; when the keeper goes, the promise goes with
 * the list.
 *
 * Limits: stipulated rates, no real people, no coercion model beyond the
 * stipulated refusal/duplication/leak/theft parameters, and no restoration
 * payments, wagers, or loans.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('../basket/model.js'));
  } else {
    root.SecretaryModel = factory(root.BasketModel);
  }
}(typeof self !== 'undefined' ? self : this, function (Basket) {
  'use strict';

  if (!Basket) {
    throw new Error('SecretaryModel requires BasketModel');
  }

  const EPS = 1e-9;
  const MAX_SEED = 2147483647;

  const POLICIES = [
    'no_secretary',
    'faithful',
    'refusing',
    'duplicating',
    'leaking',
    'succession',
    'no_register'
  ];

  const LABELS = {
    no_secretary: 'No secretary (Trust word)',
    faithful: 'Faithful private register',
    refusing: 'Refusing secretary',
    duplicating: 'Duplicating secretary',
    leaking: 'Leaking secretary',
    succession: 'Succession (lost register)',
    no_register: 'No register (bearer)'
  };

  const DEFAULT_CONFIG = {
    seed: 1,
    seasons: 40,
    baseSupply: 10,
    leanSupply: 4,
    leanProb: 0.25,
    soloCount: 4,
    carrierCount: 2,
    carrierDeps: 3,
    grabberCount: 1,
    grabSize: 4,
    sybilCount: 1,
    sybilNames: 2,
    basketCap: 2,
    visitProb: 0.85,
    shyProb: 0.25,
    proxyTokenLoss: 0.15,
    refusalProb: 0.25,
    dupTokens: 2,
    leakProb: 0.05,
    successionSeason: 21,
    reenrolProb: 0.25,
    theftShare: 0.30,
    permanentTokenLoss: false
  };

  const PRESETS = {
    default: {
      label: 'Mixed (default)'
    },
    early_death: {
      label: 'Early succession (s.11)',
      successionSeason: 11,
      reenrolProb: 0.20
    },
    slow_reenrol: {
      label: 'Slow re-enrolment (10%)',
      successionSeason: 21,
      reenrolProb: 0.10
    },
    leaky: {
      label: 'Leaky register (15%/s)',
      leakProb: 0.15
    },
    heavy_dup: {
      label: 'Heavy duplication (+4)',
      dupTokens: 4
    },
    lossy_road: {
      label: 'Lossy road (35% / 50% theft)',
      proxyTokenLoss: 0.35,
      theftShare: 0.50
    },
    permanent_loss: {
      label: 'Permanent bearer loss (5%/s)',
      proxyTokenLoss: 0.05,
      permanentTokenLoss: true
    },
    plenty: {
      label: 'Ample field (control)',
      baseSupply: 24,
      leanSupply: 24,
      leanProb: 0.00
    }
  };

  const METRICS = [
    'totalSupply',
    'walkerNeed',
    'soloNeed',
    'homeboundNeed',
    'walkerFed',
    'soloFed',
    'homeboundFed',
    'homeboundUnfed',
    'excessTaken',
    'grabberExcess',
    'sybilExcess',
    'leftover',
    'namesDisclosed',
    'keeperDisclosed',
    'publicDisclosed',
    'lapseSeasons',
    'lapsePersonSeasons',
    'worstHomeboundShort',
    'refusedCount',
    'dupTokensPresented',
    'dupTokensRedeemed',
    'leakedVillages',
    'tokensLost',
    'tokensStolen',
    'tokensStolenRedeemed'
  ];

  function clamp(x, lo, hi) {
    return x < lo ? lo : (x > hi ? hi : x);
  }

  function num(value, fallback) {
    if (value === undefined || value === null || value === '') return fallback;
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }

  function rollProb(prob, seed, idx, tag) {
    if (prob <= 0) return false;
    if (prob >= 1) return true;
    return Basket.keyed(seed, idx, tag) < prob;
  }

  function normalizeConfig(raw) {
    const c = Object.assign({}, DEFAULT_CONFIG, raw || {});
    const b = Basket.normalizeConfig(c);
    const seed = clamp(Math.floor(num(c.seed, DEFAULT_CONFIG.seed)), 0, MAX_SEED);
    const seasons = b.seasons;
    return Object.assign({}, b, {
      seed: seed,
      refusalProb: clamp(num(c.refusalProb, DEFAULT_CONFIG.refusalProb), 0, 1),
      dupTokens: clamp(Math.floor(num(c.dupTokens, DEFAULT_CONFIG.dupTokens)), 0, 10),
      leakProb: clamp(num(c.leakProb, DEFAULT_CONFIG.leakProb), 0, 1),
      successionSeason: clamp(Math.floor(num(c.successionSeason, DEFAULT_CONFIG.successionSeason)), 1, seasons + 1),
      reenrolProb: clamp(num(c.reenrolProb, DEFAULT_CONFIG.reenrolProb), 0, 1),
      theftShare: clamp(num(c.theftShare, DEFAULT_CONFIG.theftShare), 0, 1),
      permanentTokenLoss: Boolean(c.permanentTokenLoss)
    });
  }

  function buildVillage(raw, custom) {
    const p = normalizeConfig(raw);
    const bv = Basket.buildVillage(p, custom);
    const S = bv.seasons;
    const A = bv.actors.length;
    const hasCustomEvents = Boolean(custom && custom.secretary);
    const secCustom = hasCustomEvents ? custom.secretary : {};

    // Per-dependent enrolment refusal (tag 110)
    const refused = new Array(A);
    // Per-season leak event (tag 120)
    const leaked = new Array(S);
    // Per-season per-dependent re-enrolment roll after succession (tag 130)
    const reenrolRoll = new Array(A);
    // Per-season per-dependent road token theft roll when lost (tag 140)
    const stolenRoll = new Array(A);

    for (let s = 0; s < S; s++) {
      if (Array.isArray(secCustom.leaked) && secCustom.leaked[s] !== undefined) {
        leaked[s] = Boolean(secCustom.leaked[s]);
      } else if (hasCustomEvents) {
        leaked[s] = false;
      } else {
        leaked[s] = rollProb(p.leakProb, p.seed, s, 120);
      }
    }

    for (let a = 0; a < A; a++) {
      const actor = bv.actors[a];
      const deps = actor.deps;
      if (deps > 0) {
        const refRow = new Array(deps);
        const reRow = new Array(S);
        const stRow = new Array(S);
        const customRef = Array.isArray(secCustom.refused) ? secCustom.refused[a] : null;
        const customRe = Array.isArray(secCustom.reenrolRoll) ? secCustom.reenrolRoll[a] : null;
        const customSt = Array.isArray(secCustom.stolenRoll) ? secCustom.stolenRoll[a] : null;
        for (let d = 0; d < deps; d++) {
          if (Array.isArray(customRef) && customRef[d] !== undefined) {
            refRow[d] = Boolean(customRef[d]);
          } else if (hasCustomEvents) {
            refRow[d] = false;
          } else {
            refRow[d] = rollProb(p.refusalProb, p.seed, a * 20 + d, 110);
          }
        }
        for (let s = 0; s < S; s++) {
          const rs = new Array(deps);
          const ss = new Array(deps);
          const cReS = Array.isArray(customRe) ? customRe[s] : null;
          const cStS = Array.isArray(customSt) ? customSt[s] : null;
          for (let d = 0; d < deps; d++) {
            if (Array.isArray(cReS) && cReS[d] !== undefined) {
              rs[d] = Boolean(cReS[d]);
            } else if (hasCustomEvents) {
              rs[d] = false;
            } else {
              rs[d] = rollProb(p.reenrolProb, p.seed, s * 1000 + a * 20 + d, 130);
            }
            if (Array.isArray(cStS) && cStS[d] !== undefined) {
              ss[d] = Boolean(cStS[d]);
            } else if (hasCustomEvents) {
              ss[d] = false;
            } else {
              ss[d] = rollProb(p.theftShare, p.seed, s * 1000 + a * 20 + d, 140);
            }
          }
          reRow[s] = rs;
          stRow[s] = ss;
        }
        refused[a] = refRow;
        reenrolRoll[a] = reRow;
        stolenRoll[a] = stRow;
      } else {
        refused[a] = null;
        reenrolRoll[a] = null;
        stolenRoll[a] = null;
      }
    }

    return {
      isSecretaryVillage: true,
      basket: bv,
      seasons: S,
      supply: bv.supply,
      lean: bv.lean,
      actors: bv.actors,
      hands: bv.hands,
      refused: refused,
      leaked: leaked,
      reenrolRoll: reenrolRoll,
      stolenRoll: stolenRoll
    };
  }

  function emptyResult(policy, p) {
    const r = {
      policy: policy,
      label: LABELS[policy],
      seasons: 0,
      config: Object.assign({}, p)
    };
    METRICS.forEach(function (field) { r[field] = 0; });
    return r;
  }

  function runBuiltVillage(policy, raw, v, trace) {
    if (POLICIES.indexOf(policy) === -1) {
      throw new Error('Unknown secretary policy: ' + policy);
    }
    if (!v || v.isSecretaryVillage !== true || !v.basket || !Array.isArray(v.supply) ||
        !Array.isArray(v.actors) || !Array.isArray(v.hands)) {
      throw new Error('A built Secretary village is required');
    }
    const p = normalizeConfig(raw);
    const S = v.supply.length;
    if (S < 1 || S > 80) {
      throw new Error('Secretary villages must have 1 to 80 seasons');
    }

    const keepTrace = trace === true;
    const r = emptyResult(policy, p);
    r.seasons = S;
    if (keepTrace) r.seasonLogs = [];

    const A = v.actors.length;
    const H = v.hands.length;
    const zeros = new Array(H).fill(0);

    // Per-carrier homebound accounting for worst-off homebound household
    const carrierHbNeed = new Array(A).fill(0);
    const carrierHbFed = new Array(A).fill(0);
    const bearerAlive = new Array(A);
    for (let a = 0; a < A; a++) {
      if (v.actors[a].deps > 0) {
        bearerAlive[a] = new Array(v.actors[a].deps).fill(true);
      } else {
        bearerAlive[a] = null;
      }
    }

    // Enrolment state per homebound dependent (for register policies)
    const enrolled = new Array(A);
    let totalHomebound = 0;
    let initialEnrolled = 0;
    for (let a = 0; a < A; a++) {
      const actor = v.actors[a];
      if (actor.deps > 0) {
        totalHomebound += actor.deps;
        const row = new Array(actor.deps);
        for (let d = 0; d < actor.deps; d++) {
          if (policy === 'refusing') {
            const isRefused = Boolean(v.refused[a][d]);
            row[d] = !isRefused;
            if (isRefused) r.refusedCount++;
            else initialEnrolled++;
          } else if (policy === 'faithful' || policy === 'duplicating' ||
                     policy === 'leaking' || policy === 'succession') {
            row[d] = true;
            initialEnrolled++;
          } else {
            row[d] = false;
          }
        }
        enrolled[a] = row;
      } else {
        enrolled[a] = null;
      }
    }

    // Initial keeper disclosures for register policies
    if (policy === 'faithful' || policy === 'refusing' ||
        policy === 'duplicating' || policy === 'leaking' || policy === 'succession') {
      r.keeperDisclosed += initialEnrolled;
    }

    let hasLeaked = false;
    const successionIdx = p.successionSeason - 1; // 0-based season index when secretary dies

    for (let s = 0; s < S; s++) {
      const sup = Number(v.supply[s]);
      if (!Number.isFinite(sup) || sup < 0) {
        throw new Error('Supply must be finite and nonnegative at season ' + (s + 1));
      }
      r.totalSupply += sup;

      // Succession event at start of succession season: register is lost
      if (policy === 'succession' && s === successionIdx) {
        for (let a = 0; a < A; a++) {
          if (enrolled[a]) {
            for (let d = 0; d < enrolled[a].length; d++) {
              enrolled[a][d] = false;
            }
          }
        }
      }

      // Re-enrolment attempts on and after succession season
      let seasonLapsedCount = 0;
      let seasonReenrolled = 0;
      if (policy === 'succession' && s >= successionIdx) {
        for (let a = 0; a < A; a++) {
          if (!enrolled[a]) continue;
          for (let d = 0; d < enrolled[a].length; d++) {
            if (!enrolled[a][d]) {
              if (v.reenrolRoll[a][s][d]) {
                enrolled[a][d] = true;
                r.keeperDisclosed += 1;
                seasonReenrolled += 1;
              } else {
                seasonLapsedCount += 1;
              }
            }
          }
        }
        if (seasonLapsedCount > 0) {
          r.lapseSeasons += 1;
          r.lapsePersonSeasons += seasonLapsedCount;
        }
      }

      // Leak event for leaking secretary
      let leakedThisSeason = false;
      if (policy === 'leaking' && v.leaked[s]) {
        leakedThisSeason = true;
        if (!hasLeaked) {
          hasLeaked = true;
          r.publicDisclosed += initialEnrolled;
          r.leakedVillages = 1;
        }
      }

      const wants = new Array(H).fill(0);
      let stolenThisSeason = 0;
      let dupThisSeason = 0;
      const dupByActor = new Array(A).fill(0);
      const stolenByActor = new Array(A).fill(0);

      // Identify visiting grabbers/sybils for stolen bearer token redemption
      const badVisitors = [];
      for (let a = 0; a < A; a++) {
        const actor = v.actors[a];
        if (actor.visits[s] && (actor.kind === 'grabber' || actor.kind === 'sybil')) {
          badVisitors.push(a);
        }
      }

      for (let a = 0; a < A; a++) {
        const actor = v.actors[a];
        if (!actor.visits[s]) continue;

        r.walkerNeed += 1;
        if (actor.kind === 'solo') r.soloNeed += 1;
        if (actor.deps > 0) {
          r.homeboundNeed += actor.deps;
          carrierHbNeed[a] += actor.deps;
        }

        if (policy === 'no_secretary') {
          // Exact Basket trust_word allocation
          for (let k = 0; k < actor.handIds.length; k++) {
            const hid = actor.handIds[k];
            wants[hid] = v.hands[hid].claim;
          }
        } else if (policy === 'no_register') {
          // Bearer tokens held by people, no list; road loss and theft
          let arrived = 0;
          for (let d = 0; d < actor.deps; d++) {
            if (p.permanentTokenLoss && !bearerAlive[a][d]) {
              continue;
            }
            if (actor.tokenLost[s][d]) {
              r.tokensLost += 1;
              if (p.permanentTokenLoss) bearerAlive[a][d] = false;
              if (badVisitors.length > 0 && v.stolenRoll[a][s][d]) {
                stolenThisSeason += 1;
                r.tokensStolen += 1;
              }
            } else {
              arrived += 1;
            }
          }
          wants[actor.handIds[0]] = 1 + arrived;
        } else {
          // Register policies: faithful, refusing, duplicating, leaking, succession
          let activeDeps = 0;
          if (actor.deps > 0 && enrolled[a]) {
            for (let d = 0; d < actor.deps; d++) {
              if (enrolled[a][d]) activeDeps += 1;
            }
          }
          let extra = 0;
          if (policy === 'duplicating' && (actor.kind === 'grabber' || actor.kind === 'sybil')) {
            extra = p.dupTokens;
            dupThisSeason += extra;
            dupByActor[a] = extra;
            r.dupTokensPresented += extra;
          }
          wants[actor.handIds[0]] = 1 + activeDeps + extra;
        }
      }

      // Assign stolen bearer tokens round-robin to visiting grabbers/sybils
      if (policy === 'no_register' && stolenThisSeason > 0 && badVisitors.length > 0) {
        for (let t = 0; t < stolenThisSeason; t++) {
          const thiefIdx = badVisitors[t % badVisitors.length];
          const thief = v.actors[thiefIdx];
          wants[thief.handIds[0]] += 1;
          stolenByActor[thiefIdx] += 1;
        }
      }

      const give = Basket.levelWithBase(zeros, wants, sup);
      let distributed = 0;
      for (let h = 0; h < H; h++) distributed += give[h];
      const rem = sup - distributed;
      const seasonLeftover = rem < 1e-12 ? 0 : rem;
      r.leftover += seasonLeftover;

      let sWalkerFed = 0;
      let sHomeboundFed = 0;
      let sExcess = 0;

      for (let a = 0; a < A; a++) {
        const actor = v.actors[a];
        if (!actor.visits[s]) continue;
        let got = 0;
        for (let k = 0; k < actor.handIds.length; k++) {
          got += give[actor.handIds[k]];
        }
        const selfFed = Math.min(got, 1);
        const afterSelf = Math.max(0, got - selfFed);
        const hbFed = Math.min(afterSelf, actor.deps);
        const ex = Math.max(0, got - selfFed - hbFed);

        r.walkerFed += selfFed;
        if (actor.kind === 'solo') r.soloFed += selfFed;
        r.homeboundFed += hbFed;
        if (actor.deps > 0) carrierHbFed[a] += hbFed;
        r.excessTaken += ex;
        if (actor.kind === 'grabber') r.grabberExcess += ex;
        else if (actor.kind === 'sybil') r.sybilExcess += ex;
        if (policy === 'duplicating' && dupByActor[a] > 0 && ex > EPS) {
          r.dupTokensRedeemed += Math.min(dupByActor[a], Math.ceil(ex - EPS));
        }
        if (policy === 'no_register' && stolenByActor[a] > 0 && ex > EPS) {
          r.tokensStolenRedeemed += Math.min(stolenByActor[a], Math.ceil(ex - EPS));
        }

        sWalkerFed += selfFed;
        sHomeboundFed += hbFed;
        sExcess += ex;
      }

      if (keepTrace) {
        r.seasonLogs.push({
          season: s + 1,
          supply: sup,
          distributed: distributed,
          leftover: seasonLeftover,
          walkerFed: sWalkerFed,
          homeboundFed: sHomeboundFed,
          excessTaken: sExcess,
          lapsedCount: seasonLapsedCount,
          reenrolled: seasonReenrolled,
          leakedThisSeason: leakedThisSeason,
          stolenTokens: stolenThisSeason,
          dupTokens: dupThisSeason
        });
      }
    }

    r.homeboundUnfed = Math.max(0, r.homeboundNeed - r.homeboundFed);
    r.namesDisclosed = r.keeperDisclosed + r.publicDisclosed;

    let worstShort = 0;
    for (let a = 0; a < A; a++) {
      if (v.actors[a].deps > 0) {
        const sh = Math.max(0, carrierHbNeed[a] - carrierHbFed[a]);
        if (sh > worstShort) worstShort = sh;
      }
    }
    r.worstHomeboundShort = worstShort;
    r.totalHomebound = totalHomebound;
    return r;
  }

  function runAll(raw, trace, customOrVillage) {
    const p = normalizeConfig(raw);
    const v = (customOrVillage && customOrVillage.isSecretaryVillage)
      ? customOrVillage
      : buildVillage(p, customOrVillage);
    const out = {};
    POLICIES.forEach(function (policy) {
      out[policy] = runBuiltVillage(policy, p, v, trace === true);
    });
    return out;
  }

  function runVillage(policy, raw, trace, customOrVillage) {
    if (POLICIES.indexOf(policy) === -1) {
      throw new Error('Unknown secretary policy: ' + policy);
    }
    return runAll(raw, trace, customOrVillage)[policy];
  }

  function accountingIssues(r) {
    const issues = [];
    function near(a, b, label) {
      if (!Number.isFinite(a) || !Number.isFinite(b) || Math.abs(a - b) > 1e-6) {
        issues.push(label + ': ' + a + ' vs ' + b);
      }
    }
    near(r.walkerFed + r.homeboundFed + r.excessTaken + r.leftover, r.totalSupply, 'supply conservation');
    near(r.grabberExcess + r.sybilExcess, r.excessTaken, 'excess split');
    near(r.keeperDisclosed + r.publicDisclosed, r.namesDisclosed, 'disclosure split');
    near(Math.max(0, r.homeboundNeed - r.homeboundFed), r.homeboundUnfed, 'homebound unfed');
    if (r.walkerFed > r.walkerNeed + EPS) issues.push('walkerFed exceeds walkerNeed');
    if (r.homeboundFed > r.homeboundNeed + EPS) issues.push('homeboundFed exceeds homeboundNeed');
    return issues;
  }

  function runBatch(raw, count, start) {
    const p = normalizeConfig(raw);
    const requestedSeed = Math.floor(num(raw && raw.seed, DEFAULT_CONFIG.seed));
    const n = Math.max(0, Math.floor(num(count, 24)));
    const offset = start === undefined || start === null || start === ''
      ? 0
      : Math.max(0, Math.floor(num(start, 0)));

    if (n > 0 && (requestedSeed > MAX_SEED || requestedSeed < 0 || p.seed + offset + n - 1 > MAX_SEED)) {
      throw new Error('ensemble exceeds MAX_SEED ' + MAX_SEED +
        '; reduce the seed, offset, or batch size');
    }

    const modes = {};
    POLICIES.forEach(function (policy) {
      const a = { policy: policy, label: LABELS[policy], count: n };
      METRICS.forEach(function (field) { a[field] = 0; });
      modes[policy] = a;
    });

    let conservationViolations = 0;
    for (let i = 0; i < n; i++) {
      const c = Object.assign({}, p, { seed: p.seed + offset + i });
      const out = runAll(c, false, null);
      POLICIES.forEach(function (policy) {
        const src = out[policy];
        const dst = modes[policy];
        METRICS.forEach(function (field) { dst[field] += src[field]; });
        if (accountingIssues(src).length > 0) conservationViolations++;
      });
    }

    return {
      config: p,
      count: n,
      start: offset,
      modes: modes,
      diagnostics: {
        conservationViolations: conservationViolations
      }
    };
  }

  return {
    EPS: EPS,
    MAX_SEED: MAX_SEED,
    POLICIES: POLICIES,
    LABELS: LABELS,
    DEFAULT_CONFIG: DEFAULT_CONFIG,
    PRESETS: PRESETS,
    METRICS: METRICS,
    normalizeConfig: normalizeConfig,
    buildVillage: buildVillage,
    runBuiltVillage: runBuiltVillage,
    runAll: runAll,
    runVillage: runVillage,
    accountingIssues: accountingIssues,
    runBatch: runBatch
  };
}));
