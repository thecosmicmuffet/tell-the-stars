(function (globalScope) {
  'use strict';

  const EPS = 1e-9;

  const MODES = [
    'one_hand',
    'soft_cap',
    'trust_word',
    'by_turns',
    'named_roster',
    'blind_tokens'
  ];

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
    proxyTokenLoss: 0.15
  };

  const PRESETS = {
    default: {
      label: 'Mixed (default)',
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
      proxyTokenLoss: 0.15
    },
    ruth: {
      label: 'Ruth & Naomi (pair)',
      baseSupply: 6,
      leanSupply: 3,
      leanProb: 0.20,
      soloCount: 5,
      carrierCount: 1,
      carrierDeps: 1,
      grabberCount: 0,
      grabSize: 4,
      sybilCount: 0,
      sybilNames: 2,
      basketCap: 2,
      visitProb: 1.00,
      shyProb: 0.00,
      proxyTokenLoss: 0.00
    },
    town_twin: {
      label: 'Hidden town (twin A)',
      baseSupply: 8,
      leanSupply: 4,
      leanProb: 0.20,
      soloCount: 4,
      carrierCount: 1,
      carrierDeps: 5,
      grabberCount: 0,
      grabSize: 6,
      sybilCount: 0,
      sybilNames: 2,
      basketCap: 2,
      visitProb: 1.00,
      shyProb: 0.00,
      proxyTokenLoss: 0.00
    },
    cloak_twin: {
      label: 'Cloak grabber (twin B)',
      baseSupply: 8,
      leanSupply: 4,
      leanProb: 0.20,
      soloCount: 4,
      carrierCount: 0,
      carrierDeps: 5,
      grabberCount: 1,
      grabSize: 6,
      sybilCount: 0,
      sybilNames: 2,
      basketCap: 2,
      visitProb: 1.00,
      shyProb: 0.00,
      proxyTokenLoss: 0.00
    },
    sybil: {
      label: 'Many names (Sybil)',
      baseSupply: 8,
      leanSupply: 4,
      leanProb: 0.20,
      soloCount: 4,
      carrierCount: 1,
      carrierDeps: 2,
      grabberCount: 0,
      grabSize: 4,
      sybilCount: 2,
      sybilNames: 3,
      basketCap: 2,
      visitProb: 1.00,
      shyProb: 0.20,
      proxyTokenLoss: 0.10
    },
    shy: {
      label: 'Privacy-shy homes (60%)',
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
      shyProb: 0.60,
      proxyTokenLoss: 0.15
    },
    lossy: {
      label: 'Lossy proxy road (40%)',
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
      proxyTokenLoss: 0.40
    },
    plenty: {
      label: 'Ample field (control)',
      baseSupply: 24,
      leanSupply: 24,
      leanProb: 0.00,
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
      proxyTokenLoss: 0.15
    }
  };

  function clamp(x, lo, hi) {
    return x < lo ? lo : (x > hi ? hi : x);
  }

  function num(val, fallback) {
    if (val === undefined || val === null || val === '') return fallback;
    const n = Number(val);
    return Number.isFinite(n) ? n : fallback;
  }

  function hasOwn(obj, key) {
    return Object.prototype.hasOwnProperty.call(obj, key);
  }

  // Shared keyed hash, uniform on [0, 1).
  function keyed(seed, tick, event) {
    let h = (seed | 0) ^ Math.imul((tick + 1) | 0, 0x9e3779b1) ^ Math.imul((event + 1) | 0, 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    h = (h ^ (h >>> 16)) >>> 0;
    return h / 4294967296;
  }

  function rollProb(prob, seed, idx, tag) {
    if (prob <= 0) return false;
    if (prob >= 1) return true;
    return keyed(seed, idx, tag) < prob;
  }

  function normalizeConfig(raw) {
    const c = Object.assign({}, DEFAULT_CONFIG, raw || {});
    const baseSupply = clamp(Math.floor(num(c.baseSupply, DEFAULT_CONFIG.baseSupply)), 0, 100);
    const leanSupply = clamp(Math.floor(num(c.leanSupply, DEFAULT_CONFIG.leanSupply)), 0, baseSupply);
    return {
      seed: Math.floor(num(c.seed, DEFAULT_CONFIG.seed)),
      seasons: clamp(Math.floor(num(c.seasons, DEFAULT_CONFIG.seasons)), 1, 80),
      baseSupply: baseSupply,
      leanSupply: leanSupply,
      leanProb: clamp(num(c.leanProb, DEFAULT_CONFIG.leanProb), 0, 1),
      soloCount: clamp(Math.floor(num(c.soloCount, DEFAULT_CONFIG.soloCount)), 0, 20),
      carrierCount: clamp(Math.floor(num(c.carrierCount, DEFAULT_CONFIG.carrierCount)), 0, 10),
      carrierDeps: clamp(Math.floor(num(c.carrierDeps, DEFAULT_CONFIG.carrierDeps)), 1, 10),
      grabberCount: clamp(Math.floor(num(c.grabberCount, DEFAULT_CONFIG.grabberCount)), 0, 10),
      grabSize: clamp(Math.floor(num(c.grabSize, DEFAULT_CONFIG.grabSize)), 1, 15),
      sybilCount: clamp(Math.floor(num(c.sybilCount, DEFAULT_CONFIG.sybilCount)), 0, 10),
      sybilNames: clamp(Math.floor(num(c.sybilNames, DEFAULT_CONFIG.sybilNames)), 1, 8),
      basketCap: clamp(Math.floor(num(c.basketCap, DEFAULT_CONFIG.basketCap)), 1, 20),
      visitProb: clamp(num(c.visitProb, DEFAULT_CONFIG.visitProb), 0, 1),
      shyProb: clamp(num(c.shyProb, DEFAULT_CONFIG.shyProb), 0, 1),
      proxyTokenLoss: clamp(num(c.proxyTokenLoss, DEFAULT_CONFIG.proxyTokenLoss), 0, 1)
    };
  }

  // Exact piecewise-linear water-filling: give[i] = clamp(L - base[i], 0, wants[i])
  // with sum(give) = min(supply, sum(wants)).
  function levelWithBase(base, wants, supply) {
    const m = wants.length;
    const give = new Array(m).fill(0);
    let totalWant = 0;
    for (let i = 0; i < m; i++) {
      if (wants[i] > 0) totalWant += wants[i];
    }
    const target = Math.min(Math.max(0, supply), totalWant);
    if (target <= 0) return give;
    if (target >= totalWant - 1e-12) {
      for (let i = 0; i < m; i++) give[i] = Math.max(0, wants[i]);
      return give;
    }

    const pts = [];
    for (let i = 0; i < m; i++) {
      if (wants[i] > 0) {
        pts.push(base[i]);
        pts.push(base[i] + wants[i]);
      }
    }
    pts.sort(function (a, b) { return a - b; });

    let acc = 0;
    let L = pts[0];
    for (let k = 0; k < pts.length - 1; k++) {
      const lo = pts[k];
      const hi = pts[k + 1];
      if (hi <= lo) continue;
      let slope = 0;
      for (let i = 0; i < m; i++) {
        if (wants[i] > 0 && base[i] <= lo && base[i] + wants[i] >= hi) {
          slope++;
        }
      }
      const gain = slope * (hi - lo);
      if (slope > 0 && acc + gain >= target - 1e-12) {
        L = lo + Math.max(0, target - acc) / slope;
        break;
      }
      acc += gain;
      L = hi;
    }

    for (let i = 0; i < m; i++) {
      if (wants[i] > 0) {
        const g = Math.max(0, Math.min(wants[i], L - base[i]));
        give[i] = g < 1e-12 ? 0 : g;
      }
    }
    return give;
  }

  function buildVillage(p, custom) {
    const hasCustomSupply = custom && Array.isArray(custom.supply);
    const S = hasCustomSupply ? custom.supply.length : p.seasons;
    const supply = new Array(S);
    const lean = new Array(S);
    for (let s = 0; s < S; s++) {
      if (hasCustomSupply) {
        supply[s] = Math.max(0, Number(custom.supply[s]));
        lean[s] = custom.lean && custom.lean[s] !== undefined ? Boolean(custom.lean[s]) : false;
      } else {
        const isLean = rollProb(p.leanProb, p.seed, s, 10);
        lean[s] = isLean;
        supply[s] = isLean ? p.leanSupply : p.baseSupply;
      }
    }

    const specs = [];
    if (custom && Array.isArray(custom.actors)) {
      for (let i = 0; i < custom.actors.length; i++) {
        specs.push(custom.actors[i]);
      }
    } else {
      for (let i = 0; i < p.soloCount; i++) specs.push({ kind: 'solo' });
      for (let i = 0; i < p.carrierCount; i++) specs.push({ kind: 'carrier', deps: p.carrierDeps });
      for (let i = 0; i < p.grabberCount; i++) specs.push({ kind: 'grabber', grabSize: p.grabSize });
      for (let i = 0; i < p.sybilCount; i++) specs.push({ kind: 'sybil', sybilNames: p.sybilNames });
    }

    const actors = [];
    const hands = [];
    for (let a = 0; a < specs.length; a++) {
      const sp = specs[a] || {};
      const kind = (sp.kind === 'carrier' || sp.kind === 'grabber' || sp.kind === 'sybil') ? sp.kind : 'solo';
      const deps = kind === 'carrier' ? clamp(Math.floor(num(sp.deps, p.carrierDeps)), 1, 20) : 0;
      const identities = kind === 'sybil' ? clamp(Math.floor(num(sp.sybilNames, p.sybilNames)), 1, 20) : 1;
      const claimTotal = kind === 'carrier'
        ? 1 + deps
        : (kind === 'grabber'
          ? clamp(Math.floor(num(sp.grabSize, p.grabSize)), 1, 50)
          : (kind === 'sybil' ? identities : 1));
      const trueMouths = 1 + deps;

      const shy = new Array(deps);
      for (let d = 0; d < deps; d++) {
        if (Array.isArray(sp.shy) && sp.shy[d] !== undefined) {
          shy[d] = Boolean(sp.shy[d]);
        } else {
          shy[d] = rollProb(p.shyProb, p.seed, a * 50 + d, 15);
        }
      }

      const handIds = [];
      for (let k = 0; k < identities; k++) {
        const hid = hands.length;
        handIds.push(hid);
        hands.push({
          id: hid,
          actorId: a,
          isPrimary: k === 0,
          claim: kind === 'sybil' ? 1 : claimTotal
        });
      }

      const visits = new Array(S);
      const tokenLost = new Array(S);
      const isCustomActor = Boolean(custom && Array.isArray(custom.actors));
      for (let s = 0; s < S; s++) {
        if (Array.isArray(sp.visits) && sp.visits[s] !== undefined) {
          visits[s] = Boolean(sp.visits[s]);
        } else if (isCustomActor) {
          visits[s] = true;
        } else {
          visits[s] = rollProb(p.visitProb, p.seed, s * 100 + a, 20);
        }

        if (deps > 0) {
          const tl = new Array(deps);
          const customRow = Array.isArray(sp.tokenLost) && Array.isArray(sp.tokenLost[s]) ? sp.tokenLost[s] : null;
          for (let d = 0; d < deps; d++) {
            if (customRow && customRow[d] !== undefined) {
              tl[d] = Boolean(customRow[d]);
            } else if (isCustomActor) {
              tl[d] = false;
            } else {
              tl[d] = rollProb(p.proxyTokenLoss, p.seed, s * 1000 + a * 20 + d, 30);
            }
          }
          tokenLost[s] = tl;
        } else {
          tokenLost[s] = null;
        }
      }

      let label = 'A' + (a + 1) + ' ';
      if (kind === 'solo') label += 'solo';
      else if (kind === 'carrier') label += 'car(1+' + deps + ')';
      else if (kind === 'grabber') label += 'grab(' + claimTotal + ')';
      else label += 'syb(×' + identities + ')';

      actors.push({
        id: a,
        kind: kind,
        label: label,
        deps: deps,
        trueMouths: trueMouths,
        identities: identities,
        claimTotal: claimTotal,
        shy: shy,
        handIds: handIds,
        visits: visits,
        tokenLost: tokenLost
      });
    }

    return {
      seasons: S,
      supply: supply,
      lean: lean,
      actors: actors,
      hands: hands,
      isVillage: true
    };
  }

  function runVillage(mode, raw, trace, customOrVillage) {
    if (MODES.indexOf(mode) === -1) {
      throw new Error('Unknown basket mode: ' + mode);
    }
    const p = normalizeConfig(raw);
    const keepTrace = trace === true;
    const v = (customOrVillage && customOrVillage.isVillage)
      ? customOrVillage
      : buildVillage(p, customOrVillage);

    const S = v.seasons;
    const A = v.actors.length;
    const H = v.hands.length;
    const zeros = new Array(H).fill(0);
    const cumHand = new Array(H).fill(0);

    const exposedDeps = {};
    const seenActors = {};
    const seenHands = {};

    let totalSupply = 0;
    let walkerNeed = 0;
    let soloNeed = 0;
    let homeboundNeed = 0;
    let walkerFed = 0;
    let soloFed = 0;
    let homeboundFed = 0;
    let excessTaken = 0;
    let grabberExcess = 0;
    let sybilExcess = 0;
    let leftover = 0;
    let bigActorGot = 0;
    let shyExcluded = 0;
    let tokensDropped = 0;
    let disclosedVisits = 0;
    let sybilBlocked = 0;

    const cumHomeboundSeries = keepTrace ? new Array(S) : null;
    const cumExcessSeries = keepTrace ? new Array(S) : null;
    const seasonLogs = keepTrace ? new Array(S) : null;

    for (let s = 0; s < S; s++) {
      const sup = v.supply[s];
      totalSupply += sup;

      const wants = new Array(H).fill(0);
      const actorClaimUsed = new Array(A).fill(0);

      for (let a = 0; a < A; a++) {
        const actor = v.actors[a];
        if (!actor.visits[s]) continue;

        walkerNeed += 1;
        if (actor.kind === 'solo') soloNeed += 1;
        homeboundNeed += actor.deps;

        if (mode === 'named_roster') {
          seenActors[a] = true;
          let namedDeps = 0;
          for (let d = 0; d < actor.deps; d++) {
            if (!actor.shy[d]) {
              namedDeps++;
              exposedDeps[a + ':' + d] = true;
            }
          }
          shyExcluded += (actor.deps - namedDeps);
          disclosedVisits += namedDeps;
          if (actor.identities > 1) sybilBlocked += (actor.identities - 1);
          const w = 1 + namedDeps;
          wants[actor.handIds[0]] = w;
          actorClaimUsed[a] = w;
        } else if (mode === 'blind_tokens') {
          let arrived = 0;
          for (let d = 0; d < actor.deps; d++) {
            if (!actor.tokenLost[s][d]) arrived++;
          }
          tokensDropped += (actor.deps - arrived);
          if (actor.identities > 1) sybilBlocked += (actor.identities - 1);
          const w = 1 + arrived;
          wants[actor.handIds[0]] = w;
          actorClaimUsed[a] = w;
        } else {
          let sumW = 0;
          for (let k = 0; k < actor.handIds.length; k++) {
            const hid = actor.handIds[k];
            if (mode === 'by_turns') seenHands[hid] = true;
            const hc = v.hands[hid].claim;
            let w = hc;
            if (mode === 'one_hand') w = Math.min(hc, 1);
            else if (mode === 'soft_cap') w = Math.min(hc, p.basketCap);
            wants[hid] = w;
            sumW += w;
          }
          actorClaimUsed[a] = sumW;
        }
      }

      const give = mode === 'by_turns'
        ? levelWithBase(cumHand, wants, sup)
        : levelWithBase(zeros, wants, sup);

      let distributed = 0;
      if (mode === 'by_turns') {
        for (let h = 0; h < H; h++) {
          cumHand[h] += give[h];
          distributed += give[h];
        }
      } else {
        for (let h = 0; h < H; h++) distributed += give[h];
      }

      const rem = sup - distributed;
      leftover += rem < 1e-12 ? 0 : rem;

      const rowLog = keepTrace ? new Array(A) : null;
      for (let a = 0; a < A; a++) {
        const actor = v.actors[a];
        if (!actor.visits[s]) {
          if (keepTrace) {
            rowLog[a] = {
              id: a,
              label: actor.label,
              kind: actor.kind,
              visited: false,
              trueMouths: actor.trueMouths,
              claimUsed: 0,
              got: 0,
              selfFed: 0,
              hbFed: 0,
              excess: 0
            };
          }
          continue;
        }

        let got = 0;
        for (let k = 0; k < actor.handIds.length; k++) {
          got += give[actor.handIds[k]];
        }
        const sFed = Math.min(got, 1);
        const hFed = Math.min(Math.max(0, got - 1), actor.deps);
        const ex = Math.max(0, got - actor.trueMouths);

        walkerFed += sFed;
        if (actor.kind === 'solo') soloFed += sFed;
        homeboundFed += hFed;
        excessTaken += ex;
        if (actor.kind === 'grabber') grabberExcess += ex;
        if (actor.kind === 'sybil') sybilExcess += ex;
        if (actor.kind === 'carrier' || actor.kind === 'grabber') bigActorGot += got;

        if (keepTrace) {
          rowLog[a] = {
            id: a,
            label: actor.label,
            kind: actor.kind,
            visited: true,
            trueMouths: actor.trueMouths,
            claimUsed: actorClaimUsed[a],
            got: got,
            selfFed: sFed,
            hbFed: hFed,
            excess: ex
          };
        }
      }

      if (keepTrace) {
        cumHomeboundSeries[s] = homeboundFed;
        cumExcessSeries[s] = excessTaken;
        seasonLogs[s] = {
          season: s + 1,
          supply: sup,
          lean: v.lean[s],
          distributed: distributed,
          leftover: rem < 1e-12 ? 0 : rem,
          actors: rowLog
        };
      }
    }

    const uniqueExposed = Object.keys(exposedDeps).length;
    let ledgerNames = 0;
    if (mode === 'by_turns') ledgerNames = Object.keys(seenHands).length;
    else if (mode === 'named_roster') ledgerNames = Object.keys(seenActors).length + uniqueExposed;

    return {
      mode: mode,
      config: p,
      seasons: S,
      actorCount: A,
      handCount: H,
      totalSupply: totalSupply,
      walkerNeed: walkerNeed,
      soloNeed: soloNeed,
      homeboundNeed: homeboundNeed,
      totalNeed: walkerNeed + homeboundNeed,
      walkerFed: walkerFed,
      soloFed: soloFed,
      homeboundFed: homeboundFed,
      homeboundUnfed: Math.max(0, homeboundNeed - homeboundFed),
      needFed: walkerFed + homeboundFed,
      excessTaken: excessTaken,
      grabberExcess: grabberExcess,
      sybilExcess: sybilExcess,
      leftover: leftover,
      bigActorGot: bigActorGot,
      shyExcluded: shyExcluded,
      tokensDropped: tokensDropped,
      disclosedVisits: disclosedVisits,
      uniqueExposed: uniqueExposed,
      ledgerNames: ledgerNames,
      sybilBlocked: sybilBlocked,
      cumHomeboundSeries: cumHomeboundSeries,
      cumExcessSeries: cumExcessSeries,
      seasonLogs: seasonLogs
    };
  }

  function runAll(raw, trace, custom) {
    const p = normalizeConfig(raw);
    const v = buildVillage(p, custom);
    const out = { config: p, village: v };
    MODES.forEach(function (m) {
      out[m] = runVillage(m, p, trace === true, v);
    });
    return out;
  }

  function runBatch(raw, count) {
    const p = normalizeConfig(raw);
    const n = Math.max(1, Math.floor(num(count, 24)));
    const agg = {};
    MODES.forEach(function (m) {
      agg[m] = {
        mode: m,
        count: n,
        totalSupply: 0,
        walkerNeed: 0,
        soloNeed: 0,
        homeboundNeed: 0,
        walkerFed: 0,
        soloFed: 0,
        homeboundFed: 0,
        excessTaken: 0,
        grabberExcess: 0,
        sybilExcess: 0,
        leftover: 0,
        bigActorGot: 0,
        shyExcluded: 0,
        tokensDropped: 0,
        disclosedVisits: 0,
        uniqueExposed: 0,
        ledgerNames: 0,
        sybilBlocked: 0
      };
    });

    for (let i = 0; i < n; i++) {
      const c = Object.assign({}, p, { seed: p.seed + i });
      const v = buildVillage(c, null);
      MODES.forEach(function (m) {
        const r = runVillage(m, c, false, v);
        const a = agg[m];
        a.totalSupply += r.totalSupply;
        a.walkerNeed += r.walkerNeed;
        a.soloNeed += r.soloNeed;
        a.homeboundNeed += r.homeboundNeed;
        a.walkerFed += r.walkerFed;
        a.soloFed += r.soloFed;
        a.homeboundFed += r.homeboundFed;
        a.excessTaken += r.excessTaken;
        a.grabberExcess += r.grabberExcess;
        a.sybilExcess += r.sybilExcess;
        a.leftover += r.leftover;
        a.bigActorGot += r.bigActorGot;
        a.shyExcluded += r.shyExcluded;
        a.tokensDropped += r.tokensDropped;
        a.disclosedVisits += r.disclosedVisits;
        a.uniqueExposed += r.uniqueExposed;
        a.ledgerNames += r.ledgerNames;
        a.sybilBlocked += r.sybilBlocked;
      });
    }

    return { config: p, count: n, modes: agg };
  }

  const api = {
    EPS: EPS,
    MODES: MODES,
    DEFAULT_CONFIG: DEFAULT_CONFIG,
    PRESETS: PRESETS,
    keyed: keyed,
    normalizeConfig: normalizeConfig,
    levelWithBase: levelWithBase,
    buildVillage: buildVillage,
    runVillage: runVillage,
    runAll: runAll,
    runBatch: runBatch
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    globalScope.BasketModel = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);

