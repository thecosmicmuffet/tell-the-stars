(function (globalScope) {
  'use strict';

  const MAX_STAKE = 3;

  const MODES = [
    'guard',
    'reuben',
    'iou',
    'escrow_step',
    'escrow_full',
    'escrow_then_grant'
  ];

  // Conditional probabilities of a reply arriving on stake step 1, 2, or 3
  // (given the wager reached Dissent's day-5 gate). Remainder is failure.
  const ROAD_SHAPES = {
    uniform: {
      label: 'Uniform (Dissent odds)',
      probs: [13 / 108, 13 / 108, 13 / 108]
    },
    early: {
      label: 'Early-skewed replies',
      probs: [0.24, 0.12, 0.06]
    },
    late: {
      label: 'Late-skewed replies',
      probs: [0.06, 0.12, 0.24]
    },
    dead: {
      label: 'Dead road (no replies)',
      probs: [0, 0, 0]
    }
  };

  const SHAPE_KEYS = Object.keys(ROAD_SHAPES);

  const DEFAULT_CONFIG = {
    seed: 1,
    waves: 5,
    waveSize: 8,
    needProb: 0.40,
    purse: 18,
    stipendPerWave: 0,
    roadShape: 'uniform',
    roadCorr: 0.30,
    worthMax: 18
  };

  const PRESETS = {
    default: {
      label: 'Mixed (default)',
      waves: 5,
      waveSize: 8,
      needProb: 0.40,
      purse: 18,
      stipendPerWave: 0,
      roadShape: 'uniform',
      roadCorr: 0.30,
      worthMax: 18
    },
    indep: {
      label: 'Independent roads',
      waves: 5,
      waveSize: 8,
      needProb: 0.40,
      purse: 18,
      stipendPerWave: 0,
      roadShape: 'uniform',
      roadCorr: 0.00,
      worthMax: 18
    },
    shared: {
      label: 'Shared road (correlated)',
      waves: 5,
      waveSize: 8,
      needProb: 0.40,
      purse: 18,
      stipendPerWave: 0,
      roadShape: 'uniform',
      roadCorr: 1.00,
      worthMax: 18
    },
    tight: {
      label: 'Tight purse (6 units)',
      waves: 5,
      waveSize: 8,
      needProb: 0.40,
      purse: 6,
      stipendPerWave: 0,
      roadShape: 'uniform',
      roadCorr: 0.00,
      worthMax: 18
    },
    early: {
      label: 'Early replies (middling grants)',
      waves: 5,
      waveSize: 8,
      needProb: 0.40,
      purse: 12,
      stipendPerWave: 0,
      roadShape: 'early',
      roadCorr: 0.00,
      worthMax: 18
    },
    funded: {
      label: 'Replenished (+6/wave)',
      waves: 5,
      waveSize: 8,
      needProb: 0.40,
      purse: 12,
      stipendPerWave: 6,
      roadShape: 'uniform',
      roadCorr: 0.30,
      worthMax: 18
    },
    dead: {
      label: 'Dead road (no replies)',
      waves: 5,
      waveSize: 8,
      needProb: 0.40,
      purse: 18,
      stipendPerWave: 0,
      roadShape: 'dead',
      roadCorr: 0.00,
      worthMax: 18
    },
    ample: {
      label: 'Ample purse (control)',
      waves: 5,
      waveSize: 8,
      needProb: 0.40,
      purse: 120,
      stipendPerWave: 0,
      roadShape: 'uniform',
      roadCorr: 0.00,
      worthMax: 18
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
    const roadShape = SHAPE_KEYS.indexOf(c.roadShape) >= 0 ? c.roadShape : DEFAULT_CONFIG.roadShape;
    return {
      seed: Math.floor(num(c.seed, DEFAULT_CONFIG.seed)),
      waves: clamp(Math.floor(num(c.waves, DEFAULT_CONFIG.waves)), 1, 20),
      waveSize: clamp(Math.floor(num(c.waveSize, DEFAULT_CONFIG.waveSize)), 1, 24),
      needProb: clamp(num(c.needProb, DEFAULT_CONFIG.needProb), 0, 1),
      purse: clamp(Math.floor(num(c.purse, DEFAULT_CONFIG.purse)), 0, 1000),
      stipendPerWave: clamp(Math.floor(num(c.stipendPerWave, DEFAULT_CONFIG.stipendPerWave)), 0, 100),
      roadShape: roadShape,
      roadCorr: clamp(num(c.roadCorr, DEFAULT_CONFIG.roadCorr), 0, 1),
      worthMax: clamp(Math.floor(num(c.worthMax, DEFAULT_CONFIG.worthMax)), 2, 60)
    };
  }

  function drawWinStep(u, probs) {
    const p1 = probs[0];
    const p2 = probs[1];
    const p3 = probs[2];
    if (u < p1) return 1;
    if (u < p1 + p2) return 2;
    if (u < p1 + p2 + p3) return 3;
    return 0;
  }

  // Optimal personal grant (0..3) under true road odds. Ties go to the smaller stake.
  function chooseGrant(worth, roadShape) {
    const shape = ROAD_SHAPES[roadShape] || ROAD_SHAPES.uniform;
    const probs = shape.probs;
    let best = 0;
    let bestVal = 1e-9;
    let cumWin = 0;
    let cumCost = 0;
    let alive = 1;
    for (let k = 1; k <= MAX_STAKE; k++) {
      cumCost += alive;
      cumWin += probs[k - 1];
      alive -= probs[k - 1];
      const v = worth * cumWin - cumCost;
      if (v > bestVal) {
        bestVal = v;
        best = k;
      }
    }
    return best;
  }

  function buildCareer(p, custom) {
    const W = custom && Array.isArray(custom.waves) ? custom.waves.length : p.waves;
    const probs = ROAD_SHAPES[p.roadShape].probs;
    const waves = new Array(W);
    let maxWaveSize = 0;

    for (let w = 0; w < W; w++) {
      const cw = custom && Array.isArray(custom.waves) ? custom.waves[w] : null;
      const K = cw ? cw.length : p.waveSize;
      if (K > maxWaveSize) maxWaveSize = K;

      const shared = rollProb(p.roadCorr, p.seed, w, 20);
      const sharedU = keyed(p.seed, w, 21);
      const list = new Array(K);

      for (let i = 0; i < K; i++) {
        const ct = cw && cw[i] ? cw[i] : null;
        const keyIdx = w * 100 + i;

        const needsStake = ct && hasOwn(ct, 'needsStake')
          ? Boolean(ct.needsStake)
          : rollProb(p.needProb, p.seed, keyIdx, 11);

        const worth = ct && hasOwn(ct, 'worth')
          ? Math.max(1, Math.floor(Number(ct.worth)))
          : 1 + Math.floor(keyed(p.seed, keyIdx, 12) * p.worthMax);

        let winStep = 0;
        if (needsStake) {
          if (ct && hasOwn(ct, 'winStep')) {
            winStep = clamp(Math.floor(Number(ct.winStep)), 0, MAX_STAKE);
          } else {
            const u = shared ? sharedU : keyed(p.seed, keyIdx, 22);
            winStep = drawWinStep(u, probs);
          }
        }

        const grant = ct && hasOwn(ct, 'grant')
          ? clamp(Math.floor(Number(ct.grant)), 0, MAX_STAKE)
          : chooseGrant(worth, p.roadShape);

        list[i] = {
          wave: w + 1,
          idx: i,
          needsStake: needsStake,
          worth: worth,
          winStep: winStep,
          grant: grant
        };
      }

      waves[w] = { wave: w + 1, shared: shared, travellers: list };
    }

    return {
      wavesCount: W,
      maxWaveSize: maxWaveSize,
      roadShape: p.roadShape,
      waves: waves,
      isCareer: true
    };
  }

  function runCareer(mode, raw, trace, customOrCareer) {
    if (MODES.indexOf(mode) === -1) {
      throw new Error('Unknown surety mode: ' + mode);
    }
    const p = normalizeConfig(raw);
    const keepTrace = trace === true;
    const career = (customOrCareer && customOrCareer.isCareer)
      ? customOrCareer
      : buildCareer(p, customOrCareer);

    const hasPurse = mode !== 'guard' && mode !== 'reuben';
    let cash = hasPurse ? p.purse : 0;
    let totalFunded = hasPurse ? p.purse : 0;
    let locked = 0;

    let totalTravellers = 0;
    let totalNeed = 0;
    let middlingGrants = 0;
    let sharedWaves = 0;

    let started = 0;
    let skipped = 0;
    let won = 0;
    let staked = 0;
    let repaid = 0;
    let defaulted = 0;
    let ownCare = 0;
    let unwantedCare = 0;
    let stranded = 0;
    let defaultedWagers = 0;
    let worthWon = 0;

    let wonPaid = 0;
    let wonUnpaid = 0;
    let expiredPaid = 0;
    let strandedPaid = 0;
    let lostUnpaid = 0;

    const W = career.wavesCount;
    const cashSeries = keepTrace ? new Array(W + 1) : null;
    const cumDefaultSeries = keepTrace ? new Array(W + 1) : null;
    const grid = keepTrace ? new Array(W) : null;
    if (keepTrace) {
      cashSeries[0] = cash;
      cumDefaultSeries[0] = 0;
    }

    function close(s, didWin) {
      if (!s.open) return;
      s.open = false;
      s.won = Boolean(didWin);
      if (s.staked === 0) return;

      if (s.source === 'reuben') {
        s.defaulted = s.staked;
        s.unwanted = Math.max(0, s.staked - s.tr.grant);
      } else if (s.source === 'grant') {
        s.ownCare = s.staked;
      } else if (s.source === 'purse') {
        if (s.locked > 0) {
          locked -= s.locked;
          s.locked = 0;
        }
        const pay = Math.min(cash, s.staked);
        cash -= pay;
        s.repaid = pay;
        s.defaulted = s.staked - pay;
        if (!s.won && s.staked < MAX_STAKE) {
          s.stranded = true;
        }
      }
    }

    for (let w = 0; w < W; w++) {
      if (w > 0 && hasPurse && p.stipendPerWave > 0) {
        cash += p.stipendPerWave;
        totalFunded += p.stipendPerWave;
      }

      const wObj = career.waves[w];
      if (wObj.shared) sharedWaves++;
      const K = wObj.travellers.length;
      const states = new Array(K);

      for (let i = 0; i < K; i++) {
        const tr = wObj.travellers[i];
        totalTravellers++;
        if (tr.needsStake) {
          totalNeed++;
          if (tr.grant === 1 || tr.grant === 2) middlingGrants++;
        }
        states[i] = {
          tr: tr,
          open: tr.needsStake,
          source: null,
          staked: 0,
          locked: 0,
          won: false,
          stranded: false,
          repaid: 0,
          defaulted: 0,
          ownCare: 0,
          unwanted: 0
        };
      }

      for (let step = 1; step <= MAX_STAKE; step++) {
        // 1. Purchase decision for each open traveller in wave order.
        for (let i = 0; i < K; i++) {
          const s = states[i];
          if (!s.open) continue;

          if (mode === 'guard') {
            close(s, false);
          } else if (mode === 'reuben') {
            s.source = 'reuben';
            s.staked++;
          } else if (mode === 'iou') {
            if (cash >= 1) {
              s.source = 'purse';
              s.staked++;
            } else {
              close(s, false);
            }
          } else if (mode === 'escrow_step') {
            if (cash - locked >= 1) {
              s.source = 'purse';
              s.staked++;
              s.locked++;
              locked++;
            } else {
              close(s, false);
            }
          } else if (mode === 'escrow_full') {
            if (step === 1) {
              if (cash - locked >= MAX_STAKE) {
                s.source = 'purse';
                s.locked = MAX_STAKE;
                locked += MAX_STAKE;
                s.staked++;
              } else {
                close(s, false);
              }
            } else {
              s.staked++;
            }
          } else if (mode === 'escrow_then_grant') {
            if (step === 1) {
              if (cash - locked >= MAX_STAKE) {
                s.source = 'purse';
                s.locked = MAX_STAKE;
                locked += MAX_STAKE;
                s.staked++;
              } else if (s.tr.grant >= 1) {
                s.source = 'grant';
                s.staked++;
              } else {
                close(s, false);
              }
            } else if (s.source === 'purse') {
              s.staked++;
            } else if (s.source === 'grant' && s.staked < s.tr.grant) {
              s.staked++;
            } else {
              close(s, false);
            }
          }
        }

        // 2. Outcome check and settlement.
        for (let i = 0; i < K; i++) {
          const s = states[i];
          if (!s.open) continue;
          if (s.tr.winStep === step) {
            close(s, true);
          } else if (step === MAX_STAKE) {
            close(s, false);
          }
        }
      }

      const row = keepTrace ? new Array(K) : null;
      for (let i = 0; i < K; i++) {
        const s = states[i];
        const tr = s.tr;
        if (tr.needsStake) {
          if (s.staked === 0) {
            skipped++;
          } else {
            started++;
            staked += s.staked;
            repaid += s.repaid;
            defaulted += s.defaulted;
            ownCare += s.ownCare;
            unwantedCare += s.unwanted;
            if (s.stranded) stranded++;
            if (s.defaulted > 0) defaultedWagers++;
            if (s.won) {
              won++;
              worthWon += tr.worth;
              if (s.defaulted > 0) wonUnpaid++;
              else wonPaid++;
            } else {
              if (s.defaulted > 0) lostUnpaid++;
              else if (s.stranded) strandedPaid++;
              else expiredPaid++;
            }
          }
        }

        if (keepTrace) {
          if (!tr.needsStake) {
            row[i] = { needsStake: false, code: 'none', label: '' };
          } else if (s.staked === 0) {
            row[i] = { needsStake: true, code: 'skipped', label: '·' };
          } else if (s.won) {
            if (s.defaulted > 0) {
              row[i] = { needsStake: true, code: 'won_unpaid', label: 'w!' + s.defaulted };
            } else if (s.source === 'grant') {
              row[i] = { needsStake: true, code: 'won_grant', label: 'g' + s.staked };
            } else {
              row[i] = { needsStake: true, code: 'won_purse', label: 'w' + s.staked };
            }
          } else if (s.defaulted > 0) {
            row[i] = { needsStake: true, code: 'lost_unpaid', label: 'd' + s.defaulted };
          } else if (s.stranded) {
            row[i] = { needsStake: true, code: 'stranded_paid', label: 's' + s.staked };
          } else if (s.source === 'grant') {
            row[i] = { needsStake: true, code: 'expired_grant', label: 'xg' + s.staked };
          } else {
            row[i] = { needsStake: true, code: 'expired_paid', label: 'x' + s.staked };
          }
        }
      }

      if (keepTrace) {
        cashSeries[w + 1] = cash;
        cumDefaultSeries[w + 1] = defaulted;
        grid[w] = { wave: w + 1, shared: wObj.shared, cells: row };
      }
    }

    return {
      mode: mode,
      config: p,
      hasPurse: hasPurse,
      wavesCount: W,
      maxWaveSize: career.maxWaveSize,
      totalTravellers: totalTravellers,
      totalNeed: totalNeed,
      middlingGrants: middlingGrants,
      sharedWaves: sharedWaves,
      totalFunded: totalFunded,
      cashEnd: cash,
      lockedEnd: locked,
      depleted: hasPurse && cash === 0,
      started: started,
      skipped: skipped,
      won: won,
      worthWon: worthWon,
      staked: staked,
      repaid: repaid,
      defaulted: defaulted,
      ownCare: ownCare,
      unwantedCare: unwantedCare,
      stranded: stranded,
      defaultedWagers: defaultedWagers,
      wonPaid: wonPaid,
      wonUnpaid: wonUnpaid,
      expiredPaid: expiredPaid,
      strandedPaid: strandedPaid,
      lostUnpaid: lostUnpaid,
      cashSeries: cashSeries,
      cumDefaultSeries: cumDefaultSeries,
      grid: grid
    };
  }

  function runAll(raw, trace, custom) {
    const p = normalizeConfig(raw);
    const career = buildCareer(p, custom);
    const out = { config: p, career: career };
    MODES.forEach(function (m) {
      out[m] = runCareer(m, p, trace === true, career);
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
        hasPurse: m !== 'guard' && m !== 'reuben',
        totalTravellers: 0,
        totalNeed: 0,
        middlingGrants: 0,
        totalFunded: 0,
        cashEnd: 0,
        depletedCareers: 0,
        defaultedCareers: 0,
        started: 0,
        skipped: 0,
        won: 0,
        worthWon: 0,
        staked: 0,
        repaid: 0,
        defaulted: 0,
        ownCare: 0,
        unwantedCare: 0,
        stranded: 0,
        defaultedWagers: 0,
        wonPaid: 0,
        wonUnpaid: 0,
        expiredPaid: 0,
        strandedPaid: 0,
        lostUnpaid: 0
      };
    });

    for (let i = 0; i < n; i++) {
      const c = Object.assign({}, p, { seed: p.seed + i });
      const career = buildCareer(c, null);
      MODES.forEach(function (m) {
        const r = runCareer(m, c, false, career);
        const a = agg[m];
        a.totalTravellers += r.totalTravellers;
        a.totalNeed += r.totalNeed;
        a.middlingGrants += r.middlingGrants;
        a.totalFunded += r.totalFunded;
        a.cashEnd += r.cashEnd;
        if (r.depleted) a.depletedCareers++;
        if (r.defaulted > 0) a.defaultedCareers++;
        a.started += r.started;
        a.skipped += r.skipped;
        a.won += r.won;
        a.worthWon += r.worthWon;
        a.staked += r.staked;
        a.repaid += r.repaid;
        a.defaulted += r.defaulted;
        a.ownCare += r.ownCare;
        a.unwantedCare += r.unwantedCare;
        a.stranded += r.stranded;
        a.defaultedWagers += r.defaultedWagers;
        a.wonPaid += r.wonPaid;
        a.wonUnpaid += r.wonUnpaid;
        a.expiredPaid += r.expiredPaid;
        a.strandedPaid += r.strandedPaid;
        a.lostUnpaid += r.lostUnpaid;
      });
    }

    return { config: p, count: n, modes: agg };
  }

  const api = {
    MAX_STAKE: MAX_STAKE,
    MODES: MODES,
    ROAD_SHAPES: ROAD_SHAPES,
    SHAPE_KEYS: SHAPE_KEYS,
    DEFAULT_CONFIG: DEFAULT_CONFIG,
    PRESETS: PRESETS,
    keyed: keyed,
    normalizeConfig: normalizeConfig,
    chooseGrant: chooseGrant,
    buildCareer: buildCareer,
    runCareer: runCareer,
    runAll: runAll,
    runBatch: runBatch
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    globalScope.SuretyModel = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);

