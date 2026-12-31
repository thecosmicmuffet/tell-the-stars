(function (globalScope) {
  'use strict';

  const MODES = [
    'tag_first',
    'tag_newest',
    'tag_unique',
    'any_invite',
    'issuer',
    'keeper',
    'both'
  ];

  const NORMS = ['both', 'issuer', 'keeper'];

  const HISTORIES = [
    'shelf_copy',
    'joint',
    'issuer_only',
    'keeper_only',
    'stranger_claim',
    'retired'
  ];

  const HISTORY_OPTIONS = ['mixed', 'pair'].concat(HISTORIES);

  const HISTORY_LABELS = {
    shelf_copy: 'Shelf copy',
    joint: 'Joint migrate',
    issuer_only: 'Issuer only',
    keeper_only: 'Keeper only',
    stranger_claim: 'Stranger claim',
    retired: 'Retired + copy'
  };

  const DEFAULT_CONFIG = {
    seed: 1,
    ticks: 50,
    eventTick: 11,
    msgEvery: 1,
    history: 'mixed',
    norm: 'both',
    copyMinLag: 0,
    copyMaxLag: 8,
    invMinLag: 0,
    invMaxLag: 8,
    invLoss: 0.0
  };

  const PRESETS = {
    mixed: {
      label: 'Balanced mix (default)',
      history: 'mixed',
      norm: 'both',
      copyMinLag: 0,
      copyMaxLag: 8,
      invMinLag: 0,
      invMaxLag: 8,
      invLoss: 0.0
    },
    pair: {
      label: 'Shelf vs. Joint (pair)',
      history: 'pair',
      norm: 'both',
      copyMinLag: 0,
      copyMaxLag: 0,
      invMinLag: 0,
      invMaxLag: 0,
      invLoss: 0.0
    },
    copy_first: {
      label: 'Copy beats invite',
      history: 'mixed',
      norm: 'both',
      copyMinLag: 0,
      copyMaxLag: 2,
      invMinLag: 8,
      invMaxLag: 20,
      invLoss: 0.0
    },
    inv_first: {
      label: 'Invite beats copy',
      history: 'mixed',
      norm: 'both',
      copyMinLag: 8,
      copyMaxLag: 20,
      invMinLag: 0,
      invMaxLag: 2,
      invLoss: 0.0
    },
    lossy: {
      label: 'Lossy wire (30%)',
      history: 'mixed',
      norm: 'both',
      copyMinLag: 0,
      copyMaxLag: 6,
      invMinLag: 2,
      invMaxLag: 8,
      invLoss: 0.30
    },
    instant: {
      label: 'Zero lag (pure standing)',
      history: 'mixed',
      norm: 'both',
      copyMinLag: 0,
      copyMaxLag: 0,
      invMinLag: 0,
      invMaxLag: 0,
      invLoss: 0.0
    },
    retired: {
      label: 'Retired + stray copy',
      history: 'retired',
      norm: 'both',
      copyMinLag: 0,
      copyMaxLag: 4,
      invMinLag: 4,
      invMaxLag: 12,
      invLoss: 0.25
    },
    stranger: {
      label: 'Stranger claim',
      history: 'stranger_claim',
      norm: 'both',
      copyMinLag: 0,
      copyMaxLag: 4,
      invMinLag: 0,
      invMaxLag: 4,
      invLoss: 0.0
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

  // Shared keyed hash (Heard / Rest / Ricochet / Resignation / Rebase), uniform on [0, 1).
  function keyed(seed, tick, event) {
    let h = (seed | 0) ^ Math.imul((tick + 1) | 0, 0x9e3779b1) ^ Math.imul((event + 1) | 0, 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    h = (h ^ (h >>> 16)) >>> 0;
    return h / 4294967296;
  }

  function intInRange(seed, idx, tag, lo, hi) {
    if (hi <= lo) return lo;
    return lo + Math.floor(keyed(seed, idx, tag) * (hi - lo + 1));
  }

  function normalizeConfig(raw) {
    const c = Object.assign({}, DEFAULT_CONFIG, raw || {});
    const ticks = clamp(Math.floor(num(c.ticks, DEFAULT_CONFIG.ticks)), 2, 500);
    const eventTick = clamp(Math.floor(num(c.eventTick, DEFAULT_CONFIG.eventTick)), 1, ticks);
    const msgEvery = clamp(Math.floor(num(c.msgEvery, DEFAULT_CONFIG.msgEvery)), 1, 50);
    const history = HISTORY_OPTIONS.indexOf(c.history) >= 0 ? c.history : DEFAULT_CONFIG.history;
    const norm = NORMS.indexOf(c.norm) >= 0 ? c.norm : DEFAULT_CONFIG.norm;
    const copyMinLag = clamp(Math.floor(num(c.copyMinLag, DEFAULT_CONFIG.copyMinLag)), 0, 100);
    const copyMaxLag = clamp(Math.floor(num(c.copyMaxLag, DEFAULT_CONFIG.copyMaxLag)), copyMinLag, 100);
    const invMinLag = clamp(Math.floor(num(c.invMinLag, DEFAULT_CONFIG.invMinLag)), 0, 100);
    const invMaxLag = clamp(Math.floor(num(c.invMaxLag, DEFAULT_CONFIG.invMaxLag)), invMinLag, 100);
    const invLoss = clamp(num(c.invLoss, DEFAULT_CONFIG.invLoss), 0, 1);
    return {
      seed: Math.floor(num(c.seed, DEFAULT_CONFIG.seed)),
      ticks: ticks,
      eventTick: eventTick,
      msgEvery: msgEvery,
      history: history,
      norm: norm,
      copyMinLag: copyMinLag,
      copyMaxLag: copyMaxLag,
      invMinLag: invMinLag,
      invMaxLag: invMaxLag,
      invLoss: invLoss
    };
  }

  function pickHistory(p) {
    if (p.history === 'pair') {
      return Math.abs(p.seed) % 2 === 0 ? 'shelf_copy' : 'joint';
    }
    if (HISTORIES.indexOf(p.history) >= 0) return p.history;
    return HISTORIES[Math.floor(keyed(p.seed, 0, 11) * HISTORIES.length)];
  }

  function buildEventMsg(history) {
    if (history === 'joint') {
      return { version: 2, kind: 'issue', target: 1, hasIssuer: true, hasKeeper: true, signerLabel: 'issuer+keeper' };
    }
    if (history === 'issuer_only') {
      return { version: 2, kind: 'issue', target: 1, hasIssuer: true, hasKeeper: false, signerLabel: 'issuer' };
    }
    if (history === 'keeper_only') {
      return { version: 2, kind: 'issue', target: 1, hasIssuer: false, hasKeeper: true, signerLabel: 'keeper' };
    }
    if (history === 'stranger_claim') {
      return { version: 2, kind: 'issue', target: 1, hasIssuer: false, hasKeeper: false, signerLabel: 'stranger' };
    }
    if (history === 'retired') {
      return { version: 2, kind: 'revoke', target: null, hasIssuer: true, hasKeeper: true, signerLabel: 'issuer+keeper' };
    }
    return null; // shelf_copy sends no invitation or revocation
  }

  function postEventTruth(history, norm) {
    if (history === 'retired') return null;
    if (history === 'joint') return 1;
    if (history === 'issuer_only') return norm === 'issuer' ? 1 : 0;
    if (history === 'keeper_only') return norm === 'keeper' ? 1 : 0;
    return 0; // shelf_copy, stranger_claim
  }

  function buildTrial(p, custom) {
    if (custom) {
      const history = HISTORIES.indexOf(custom.history) >= 0 ? custom.history : 'joint';
      const eventMsg = buildEventMsg(history);
      const copyLag = Math.max(0, Math.floor(num(custom.copyLag, 0)));
      const invLag = Math.max(0, Math.floor(num(custom.invLag, 0)));
      const invLost = eventMsg !== null && Boolean(custom.invLost);
      return {
        history: history,
        eventMsg: eventMsg,
        hasEventMsg: eventMsg !== null,
        copyLag: copyLag,
        invLag: invLag,
        invLost: invLost,
        tCopy: p.eventTick + copyLag,
        tInv: eventMsg !== null && !invLost ? p.eventTick + invLag : Infinity
      };
    }
    const history = pickHistory(p);
    const eventMsg = buildEventMsg(history);
    const copyLag = intInRange(p.seed, 0, 21, p.copyMinLag, p.copyMaxLag);
    const invLag = intInRange(p.seed, 0, 22, p.invMinLag, p.invMaxLag);
    let invLost = false;
    if (eventMsg !== null && p.invLoss > 0) {
      invLost = p.invLoss >= 1 ? true : keyed(p.seed, 0, 31) < p.invLoss;
    }
    return {
      history: history,
      eventMsg: eventMsg,
      hasEventMsg: eventMsg !== null,
      copyLag: copyLag,
      invLag: invLag,
      invLost: invLost,
      tCopy: p.eventTick + copyLag,
      tInv: eventMsg !== null && !invLost ? p.eventTick + invLag : Infinity
    };
  }

  function acceptsStanding(mode, msg) {
    if (mode === 'any_invite') return true;
    if (mode === 'issuer') return msg.hasIssuer;
    if (mode === 'keeper') return msg.hasKeeper;
    if (mode === 'both') return msg.hasIssuer && msg.hasKeeper;
    return false;
  }

  function runTrial(mode, raw, trace, customOrTrial) {
    if (MODES.indexOf(mode) === -1) {
      throw new Error('Unknown standing mode: ' + mode);
    }
    const p = normalizeConfig(raw);
    const keepTrace = trace === true;
    const trial = (customOrTrial && typeof customOrTrial.tCopy === 'number')
      ? customOrTrial
      : buildTrial(p, customOrTrial);

    const isTagMode = mode === 'tag_first' || mode === 'tag_newest' || mode === 'tag_unique';
    let activeInv = { version: 1, kind: 'issue', target: 0, hasIssuer: true, hasKeeper: true, signerLabel: 'issuer+keeper' };
    let eventProcessed = false;

    const truthPost = postEventTruth(trial.history, p.norm);
    const copyBeforeInv = trial.hasEventMsg && trial.tCopy < trial.tInv;
    const invBeforeCopy = trial.hasEventMsg && trial.tInv < trial.tCopy;

    let postMessages = 0;
    let correct = 0;
    let correctDeliver = 0;
    let correctReturn = 0;
    let misdeliverCopy = 0;
    let misdeliverOrig = 0;
    let falseReturn = 0;
    let targetMissingReturn = 0;
    let uninvitedHit = 0;
    let luckyTagHit = 0;
    let misdeliverCopyUninvited = 0;
    let lagError = 0;
    let steadyError = 0;
    let crossingTicks = 0;
    let rejectedClaims = 0;
    let acceptedClaims = 0;

    const series = keepTrace ? new Array(p.ticks) : null;

    for (let t = 1; t <= p.ticks; t++) {
      const copyVisible = t >= trial.tCopy;
      const invArrived = trial.hasEventMsg && !trial.invLost && t >= trial.tInv;

      if (!isTagMode && invArrived && !eventProcessed) {
        eventProcessed = true;
        if (trial.eventMsg.version > activeInv.version) {
          if (acceptsStanding(mode, trial.eventMsg)) {
            activeInv = trial.eventMsg;
            acceptedClaims++;
          } else {
            rejectedClaims++;
          }
        }
      }

      const isPost = t >= p.eventTick;
      if (isPost && trial.hasEventMsg && copyVisible !== invArrived) {
        crossingTicks++;
      }

      const truth = isPost ? truthPost : 0;
      const isMsgTick = !isPost || ((t - p.eventTick) % p.msgEvery === 0);

      let dest = null;
      let hasAcceptedInvFor1 = false;
      let outcome = 'idle';

      if (isMsgTick) {
        if (mode === 'tag_first') {
          dest = 0;
        } else if (mode === 'tag_newest') {
          dest = copyVisible ? 1 : 0;
        } else if (mode === 'tag_unique') {
          dest = copyVisible ? null : 0;
        } else {
          hasAcceptedInvFor1 = activeInv.kind === 'issue' && activeInv.target === 1;
          if (activeInv.kind === 'revoke') {
            dest = null;
          } else if (activeInv.target === 0) {
            dest = 0;
          } else if (copyVisible) {
            dest = 1;
          } else {
            dest = null;
            if (isPost) targetMissingReturn++;
          }
        }

        if (isPost) {
          postMessages++;
          const uninv = dest === 1 && !hasAcceptedInvFor1;
          if (dest === truth) {
            correct++;
            if (dest === null) {
              correctReturn++;
              outcome = 'correct_return';
            } else {
              correctDeliver++;
              outcome = uninv ? 'lucky_tag' : 'correct';
            }
          } else {
            if (dest === 1) {
              misdeliverCopy++;
              outcome = 'wrong_copy';
            } else if (dest === 0) {
              misdeliverOrig++;
              outcome = 'wrong_orig';
            } else {
              falseReturn++;
              outcome = 'false_return';
            }
            const settled = trial.hasEventMsg ? (copyVisible && invArrived) : copyVisible;
            if (!settled) lagError++;
            else steadyError++;
          }

          if (uninv) {
            uninvitedHit++;
            if (truth === 1) luckyTagHit++;
            else misdeliverCopyUninvited++;
          }
        } else {
          outcome = 'pre_ok';
        }
      }

      if (keepTrace) {
        series[t - 1] = {
          tick: t,
          truth: truth,
          copyVisible: copyVisible,
          invState: isTagMode ? 'ignored' : (activeInv.kind === 'revoke' ? 'revoked' : (activeInv.target === 1 ? 'inv1' : 'inv0')),
          dest: dest,
          outcome: outcome,
          isPost: isPost
        };
      }
    }

    return {
      mode: mode,
      config: p,
      history: trial.history,
      norm: p.norm,
      truthPost: truthPost,
      hasEventMsg: trial.hasEventMsg,
      copyLag: trial.copyLag,
      invLag: trial.invLag,
      invLost: trial.invLost,
      tCopy: trial.tCopy,
      tInv: trial.tInv,
      copyBeforeInv: copyBeforeInv,
      invBeforeCopy: invBeforeCopy,
      crossingTicks: crossingTicks,
      postMessages: postMessages,
      correct: correct,
      correctDeliver: correctDeliver,
      correctReturn: correctReturn,
      misdeliverCopy: misdeliverCopy,
      misdeliverOrig: misdeliverOrig,
      falseReturn: falseReturn,
      targetMissingReturn: targetMissingReturn,
      uninvitedHit: uninvitedHit,
      luckyTagHit: luckyTagHit,
      misdeliverCopyUninvited: misdeliverCopyUninvited,
      lagError: lagError,
      steadyError: steadyError,
      acceptedClaims: acceptedClaims,
      rejectedClaims: rejectedClaims,
      series: series
    };
  }

  function runAll(raw, trace, custom) {
    const p = normalizeConfig(raw);
    const trial = buildTrial(p, custom);
    const out = { config: p, trial: trial };
    MODES.forEach(function (m) {
      out[m] = runTrial(m, p, trace === true, trial);
    });
    return out;
  }

  function runBatch(raw, count) {
    const p = normalizeConfig(raw);
    const n = Math.max(1, Math.floor(num(count, 24)));
    const agg = {};
    const histCounts = {};
    HISTORIES.forEach(function (h) { histCounts[h] = 0; });

    MODES.forEach(function (m) {
      agg[m] = {
        mode: m,
        trials: n,
        postMessages: 0,
        correct: 0,
        correctDeliver: 0,
        correctReturn: 0,
        misdeliverCopy: 0,
        misdeliverOrig: 0,
        falseReturn: 0,
        targetMissingReturn: 0,
        uninvitedHit: 0,
        luckyTagHit: 0,
        lagError: 0,
        steadyError: 0,
        crossingTicks: 0,
        acceptedClaims: 0,
        rejectedClaims: 0,
        invLostTrials: 0
      };
    });

    let copyBeforeInvTrials = 0;
    let invBeforeCopyTrials = 0;

    for (let i = 0; i < n; i++) {
      const c = Object.assign({}, p, { seed: p.seed + i });
      const trial = buildTrial(c, null);
      histCounts[trial.history]++;
      if (trial.hasEventMsg && trial.tCopy < trial.tInv) copyBeforeInvTrials++;
      if (trial.hasEventMsg && trial.tInv < trial.tCopy) invBeforeCopyTrials++;
      MODES.forEach(function (m) {
        const r = runTrial(m, c, false, trial);
        const a = agg[m];
        a.postMessages += r.postMessages;
        a.correct += r.correct;
        a.correctDeliver += r.correctDeliver;
        a.correctReturn += r.correctReturn;
        a.misdeliverCopy += r.misdeliverCopy;
        a.misdeliverOrig += r.misdeliverOrig;
        a.falseReturn += r.falseReturn;
        a.targetMissingReturn += r.targetMissingReturn;
        a.uninvitedHit += r.uninvitedHit;
        a.luckyTagHit += r.luckyTagHit;
        a.lagError += r.lagError;
        a.steadyError += r.steadyError;
        a.crossingTicks += r.crossingTicks;
        a.acceptedClaims += r.acceptedClaims;
        a.rejectedClaims += r.rejectedClaims;
        if (r.invLost) a.invLostTrials++;
      });
    }

    MODES.forEach(function (m) {
      const a = agg[m];
      const den = Math.max(1, a.postMessages);
      a.pctCorrect = (100 * a.correct) / den;
      a.pctWrongCopy = (100 * a.misdeliverCopy) / den;
      a.pctWrongOrig = (100 * a.misdeliverOrig) / den;
      a.pctFalseReturn = (100 * a.falseReturn) / den;
      a.pctUninvited = (100 * a.uninvitedHit) / den;
      a.pctLucky = (100 * a.luckyTagHit) / den;
      a.pctLagErr = (100 * a.lagError) / den;
      a.pctSteadyErr = (100 * a.steadyError) / den;
      a.avgRejected = a.rejectedClaims / n;
      a.avgCrossingTicks = a.crossingTicks / n;
    });

    return {
      config: p,
      count: n,
      histCounts: histCounts,
      copyBeforeInvTrials: copyBeforeInvTrials,
      invBeforeCopyTrials: invBeforeCopyTrials,
      modes: agg
    };
  }

  function runMatrix(raw, perHistory) {
    const p = normalizeConfig(raw);
    const n = Math.max(1, Math.floor(num(perHistory, 24)));
    const matrix = {};
    HISTORIES.forEach(function (h) {
      const b = runBatch(Object.assign({}, p, { history: h }), n);
      matrix[h] = {};
      MODES.forEach(function (m) {
        matrix[h][m] = b.modes[m].pctCorrect;
      });
    });
    return { perHistory: n, norm: p.norm, matrix: matrix };
  }

  const api = {
    MODES: MODES,
    NORMS: NORMS,
    HISTORIES: HISTORIES,
    HISTORY_OPTIONS: HISTORY_OPTIONS,
    HISTORY_LABELS: HISTORY_LABELS,
    DEFAULT_CONFIG: DEFAULT_CONFIG,
    PRESETS: PRESETS,
    keyed: keyed,
    normalizeConfig: normalizeConfig,
    postEventTruth: postEventTruth,
    buildTrial: buildTrial,
    runTrial: runTrial,
    runAll: runAll,
    runBatch: runBatch,
    runMatrix: runMatrix
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    globalScope.StandingModel = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);

