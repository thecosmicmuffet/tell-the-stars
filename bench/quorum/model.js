(function (globalScope) {
  'use strict';

  const MODES = [
    'tag_follow',
    'any_signature',
    'issuer_only',
    'keeper_only',
    'two_arrivals',
    'hold_old',
    'return_pending'
  ];

  const HISTORIES = [
    'shelf_copy',
    'joint',
    'issuer_only',
    'keeper_only',
    'stranger_claim',
    'mismatched_version',
    'mismatched_target',
    'replay',
    'retire'
  ];

  const HISTORY_OPTIONS = ['mixed'].concat(HISTORIES);
  const SIGN_ORDERS = ['mixed', 'issuer_first', 'keeper_first'];

  const HISTORY_LABELS = {
    shelf_copy: 'Shelf copy',
    joint: 'Joint migrate',
    issuer_only: 'Issuer only',
    keeper_only: 'Keeper only',
    stranger_claim: 'Stranger claim',
    mismatched_version: 'Mismatched version',
    mismatched_target: 'Mismatched target',
    replay: 'Replayed signature',
    retire: 'Joint retire'
  };

  const DEFAULT_CONFIG = {
    seed: 1,
    ticks: 50,
    eventTick: 11,
    msgEvery: 1,
    history: 'mixed',
    signOrder: 'mixed',
    copyMinLag: 0,
    copyMaxLag: 8,
    signGapMin: 1,
    signGapMax: 6,
    issuerMinLag: 0,
    issuerMaxLag: 8,
    keeperMinLag: 0,
    keeperMaxLag: 8,
    issuerLoss: 0.15,
    keeperLoss: 0.15
  };

  const PRESETS = {
    mixed: {
      label: 'Mixed split wires (default)',
      history: 'mixed',
      signOrder: 'mixed',
      copyMinLag: 0,
      copyMaxLag: 8,
      signGapMin: 1,
      signGapMax: 6,
      issuerMinLag: 0,
      issuerMaxLag: 8,
      keeperMinLag: 0,
      keeperMaxLag: 8,
      issuerLoss: 0.15,
      keeperLoss: 0.15
    },
    joint_split: {
      label: 'Joint migrate, split signing',
      history: 'joint',
      signOrder: 'mixed',
      copyMinLag: 0,
      copyMaxLag: 8,
      signGapMin: 2,
      signGapMax: 6,
      issuerMinLag: 0,
      issuerMaxLag: 8,
      keeperMinLag: 0,
      keeperMaxLag: 8,
      issuerLoss: 0.0,
      keeperLoss: 0.0
    },
    issuer_first: {
      label: 'Issuer signs first',
      history: 'joint',
      signOrder: 'issuer_first',
      copyMinLag: 0,
      copyMaxLag: 4,
      signGapMin: 4,
      signGapMax: 4,
      issuerMinLag: 0,
      issuerMaxLag: 3,
      keeperMinLag: 0,
      keeperMaxLag: 3,
      issuerLoss: 0.0,
      keeperLoss: 0.0
    },
    keeper_first: {
      label: 'Keeper signs first',
      history: 'joint',
      signOrder: 'keeper_first',
      copyMinLag: 0,
      copyMaxLag: 4,
      signGapMin: 4,
      signGapMax: 4,
      issuerMinLag: 0,
      issuerMaxLag: 3,
      keeperMinLag: 0,
      keeperMaxLag: 3,
      issuerLoss: 0.0,
      keeperLoss: 0.0
    },
    lossy: {
      label: 'Two lossy wires (35%)',
      history: 'mixed',
      signOrder: 'mixed',
      copyMinLag: 0,
      copyMaxLag: 6,
      signGapMin: 1,
      signGapMax: 6,
      issuerMinLag: 1,
      issuerMaxLag: 8,
      keeperMinLag: 1,
      keeperMaxLag: 8,
      issuerLoss: 0.35,
      keeperLoss: 0.35
    },
    instant: {
      label: 'Split signing, instant wires',
      history: 'mixed',
      signOrder: 'mixed',
      copyMinLag: 0,
      copyMaxLag: 0,
      signGapMin: 4,
      signGapMax: 4,
      issuerMinLag: 0,
      issuerMaxLag: 0,
      keeperMinLag: 0,
      keeperMaxLag: 0,
      issuerLoss: 0.0,
      keeperLoss: 0.0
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
    const signOrder = SIGN_ORDERS.indexOf(c.signOrder) >= 0 ? c.signOrder : DEFAULT_CONFIG.signOrder;
    const copyMinLag = clamp(Math.floor(num(c.copyMinLag, 0)), 0, 100);
    const copyMaxLag = clamp(Math.floor(num(c.copyMaxLag, copyMinLag)), copyMinLag, 100);
    const signGapMin = clamp(Math.floor(num(c.signGapMin, 0)), 0, 100);
    const signGapMax = clamp(Math.floor(num(c.signGapMax, signGapMin)), signGapMin, 100);
    const issuerMinLag = clamp(Math.floor(num(c.issuerMinLag, 0)), 0, 100);
    const issuerMaxLag = clamp(Math.floor(num(c.issuerMaxLag, issuerMinLag)), issuerMinLag, 100);
    const keeperMinLag = clamp(Math.floor(num(c.keeperMinLag, 0)), 0, 100);
    const keeperMaxLag = clamp(Math.floor(num(c.keeperMaxLag, keeperMinLag)), keeperMinLag, 100);
    return {
      seed: Math.floor(num(c.seed, 1)),
      ticks: ticks,
      eventTick: eventTick,
      msgEvery: msgEvery,
      history: history,
      signOrder: signOrder,
      copyMinLag: copyMinLag,
      copyMaxLag: copyMaxLag,
      signGapMin: signGapMin,
      signGapMax: signGapMax,
      issuerMinLag: issuerMinLag,
      issuerMaxLag: issuerMaxLag,
      keeperMinLag: keeperMinLag,
      keeperMaxLag: keeperMaxLag,
      issuerLoss: clamp(num(c.issuerLoss, 0), 0, 1),
      keeperLoss: clamp(num(c.keeperLoss, 0), 0, 1)
    };
  }

  function pickHistory(p) {
    if (HISTORIES.indexOf(p.history) >= 0) return p.history;
    return HISTORIES[Math.floor(keyed(p.seed, 0, 41) * HISTORIES.length)];
  }

  function claimKey(msg) {
    return msg.version + '|' + msg.kind + '|' + String(msg.target);
  }

  function makeMessage(wire, signer, version, kind, target, signTick, signatureId) {
    return {
      wire: wire,
      signer: signer,
      version: version,
      kind: kind,
      target: target,
      signTick: signTick,
      signatureId: signatureId || (signer + '|' + version + '|' + kind + '|' + String(target)),
      claim: version + '|' + kind + '|' + String(target)
    };
  }

  function messagePair(history, issuerSignTick, keeperSignTick) {
    let issuer = makeMessage('issuer', 'issuer', 2, 'issue', 1, issuerSignTick);
    let keeper = makeMessage('keeper', 'keeper', 2, 'issue', 1, keeperSignTick);
    if (history === 'shelf_copy') return [null, null];
    if (history === 'issuer_only') return [issuer, null];
    if (history === 'keeper_only') return [null, keeper];
    if (history === 'stranger_claim') {
      issuer = makeMessage('issuer', 'stranger', 2, 'issue', 1, issuerSignTick, 'stranger|2|issue|1');
      return [issuer, keeper];
    }
    if (history === 'mismatched_version') {
      keeper = makeMessage('keeper', 'keeper', 3, 'issue', 1, keeperSignTick);
      return [issuer, keeper];
    }
    if (history === 'mismatched_target') {
      keeper = makeMessage('keeper', 'keeper', 2, 'issue', 0, keeperSignTick);
      return [issuer, keeper];
    }
    if (history === 'replay') {
      const replayTick = Math.min(issuerSignTick, keeperSignTick);
      issuer = makeMessage('issuer', 'issuer', 2, 'issue', 1, replayTick, 'issuer|2|issue|1');
      keeper = makeMessage('keeper', 'issuer', 2, 'issue', 1, replayTick, 'issuer|2|issue|1');
      return [issuer, keeper];
    }
    if (history === 'retire') {
      issuer = makeMessage('issuer', 'issuer', 2, 'revoke', null, issuerSignTick);
      keeper = makeMessage('keeper', 'keeper', 2, 'revoke', null, keeperSignTick);
    }
    return [issuer, keeper];
  }

  function buildTrial(p, custom) {
    const history = custom && HISTORIES.indexOf(custom.history) >= 0 ? custom.history : pickHistory(p);
    const copyLag = Math.max(0, Math.floor(num(custom && custom.copyLag, intInRange(p.seed, 0, 51, p.copyMinLag, p.copyMaxLag))));
    const gap = Math.max(0, Math.floor(num(custom && custom.signGap, intInRange(p.seed, 0, 52, p.signGapMin, p.signGapMax))));
    let order = custom && custom.signOrder ? custom.signOrder : p.signOrder;
    if (order === 'mixed') order = keyed(p.seed, 0, 53) < 0.5 ? 'issuer_first' : 'keeper_first';
    if (SIGN_ORDERS.indexOf(order) === -1 || order === 'mixed') order = 'issuer_first';
    let issuerSignDelay = order === 'issuer_first' ? 0 : gap;
    let keeperSignDelay = order === 'issuer_first' ? gap : 0;
    if (custom && custom.issuerSignDelay !== undefined) issuerSignDelay = Math.max(0, Math.floor(num(custom.issuerSignDelay, 0)));
    if (custom && custom.keeperSignDelay !== undefined) keeperSignDelay = Math.max(0, Math.floor(num(custom.keeperSignDelay, 0)));
    const issuerSignTick = p.eventTick + issuerSignDelay;
    const keeperSignTick = p.eventTick + keeperSignDelay;
    const pair = messagePair(history, issuerSignTick, keeperSignTick);
    const actualIssuerSignTick = pair[0] ? pair[0].signTick : issuerSignTick;
    const actualKeeperSignTick = pair[1] ? pair[1].signTick : keeperSignTick;
    const wires = ['issuer', 'keeper'];
    const messages = [];

    wires.forEach(function (wire, i) {
      const msg = pair[i];
      if (!msg) return;
      const defaultLag = intInRange(p.seed, i + 1, wire === 'issuer' ? 61 : 62,
        wire === 'issuer' ? p.issuerMinLag : p.keeperMinLag,
        wire === 'issuer' ? p.issuerMaxLag : p.keeperMaxLag);
      const lag = Math.max(0, Math.floor(num(custom && custom[wire + 'Lag'], defaultLag)));
      const lossP = wire === 'issuer' ? p.issuerLoss : p.keeperLoss;
      const defaultLost = lossP > 0 && (lossP >= 1 || keyed(p.seed, i + 1, wire === 'issuer' ? 71 : 72) < lossP);
      const lost = custom && custom[wire + 'Lost'] !== undefined ? Boolean(custom[wire + 'Lost']) : defaultLost;
      const sent = Object.assign({}, msg, {
        lag: lag,
        lost: lost,
        arrivalTick: lost ? Infinity : msg.signTick + lag
      });
      messages.push(sent);
    });

    const validPair = history === 'joint' || history === 'retire';
    const authoredQuorumTick = validPair ? Math.max(actualIssuerSignTick, actualKeeperSignTick) : Infinity;
    const sentTicks = messages.map(function (m) {
      return m.lost ? m.signTick + m.lag + 1 : m.arrivalTick;
    });
    const settledTick = Math.max(p.eventTick + copyLag, ...sentTicks, p.eventTick);
    const trialOrder = actualIssuerSignTick === actualKeeperSignTick
      ? 'simultaneous'
      : (actualIssuerSignTick < actualKeeperSignTick ? 'issuer_first' : 'keeper_first');
    return {
      history: history,
      signOrder: trialOrder,
      copyLag: copyLag,
      tCopy: p.eventTick + copyLag,
      issuerSignTick: actualIssuerSignTick,
      keeperSignTick: actualKeeperSignTick,
      authoredQuorumTick: authoredQuorumTick,
      settledTick: settledTick,
      messages: messages
    };
  }

  function authoredTruth(trial, tick, eventTick) {
    if (tick < eventTick) return 0;
    if (trial.history === 'joint') return tick >= trial.authoredQuorumTick ? 1 : 0;
    if (trial.history === 'retire') return tick >= trial.authoredQuorumTick ? null : 0;
    return 0;
  }

  function arrivedByTick(trial, tick) {
    return trial.messages.filter(function (m) { return !m.lost && m.arrivalTick <= tick; });
  }

  function quorumView(arrived) {
    const bySignature = new Map();
    let invalidSignatures = 0;
    let duplicateSignatures = 0;
    arrived.forEach(function (m) {
      if (m.signer !== 'issuer' && m.signer !== 'keeper') {
        invalidSignatures++;
        return;
      }
      if (bySignature.has(m.signatureId)) {
        duplicateSignatures++;
        return;
      }
      bySignature.set(m.signatureId, m);
    });
    const claims = new Map();
    bySignature.forEach(function (m) {
      const key = claimKey(m);
      if (!claims.has(key)) {
        claims.set(key, {
          key: key,
          version: m.version,
          kind: m.kind,
          target: m.target,
          signers: new Set(),
          signatureIds: new Set(),
          messages: []
        });
      }
      const claim = claims.get(key);
      claim.signers.add(m.signer);
      claim.signatureIds.add(m.signatureId);
      claim.messages.push(m);
    });
    const list = Array.from(claims.values()).map(function (c) {
      return {
        key: c.key,
        version: c.version,
        kind: c.kind,
        target: c.target,
        signers: Array.from(c.signers).sort(),
        signatureIds: Array.from(c.signatureIds).sort(),
        complete: c.signers.has('issuer') && c.signers.has('keeper'),
        messages: c.messages
      };
    }).sort(function (a, b) { return b.version - a.version || a.key.localeCompare(b.key); });
    return {
      claims: list,
      invalidSignatures: invalidSignatures,
      duplicateSignatures: duplicateSignatures,
      validArrivals: bySignature.size
    };
  }

  function highestRelevantClaim(view, activeVersion) {
    const relevant = view.claims.filter(function (c) { return c.version > activeVersion; });
    return relevant.length ? relevant[0].version : null;
  }

  function completeClaimAt(view, version) {
    const complete = view.claims.filter(function (c) { return c.version === version && c.complete; });
    if (complete.length !== 1) return null;
    return complete[0];
  }

  function hasPendingAt(view, version) {
    return view.claims.some(function (c) { return c.version === version && !c.complete; });
  }

  function referenceTargetQuorum(view) {
    const claim = view.claims.find(function (c) {
      return c.version === 2 && c.kind === 'issue' && c.target === 1 && c.complete;
    });
    return Boolean(claim);
  }

  function authorizationState(view) {
    if (!view.claims.length) return 'none';
    const highestVersion = view.claims[0].version;
    const highest = view.claims.filter(function (c) { return c.version === highestVersion; });
    return highest.length === 1 && highest[0].complete ? 'complete' : 'partial';
  }

  function initialInvitation() {
    return { version: 1, kind: 'issue', target: 0, claim: '1|issue|0' };
  }

  function destinationFor(active, copyVisible) {
    if (active.kind === 'revoke') return { dest: null, reason: 'revoked' };
    if (active.target === 0) return { dest: 0, reason: 'active_orig' };
    if (active.target === 1 && copyVisible) return { dest: 1, reason: 'active_copy' };
    return { dest: null, reason: 'target_missing' };
  }

  function runTrial(mode, raw, trace, customOrTrial) {
    if (MODES.indexOf(mode) === -1) throw new Error('Unknown quorum mode: ' + mode);
    const p = normalizeConfig(raw);
    const trial = customOrTrial && Array.isArray(customOrTrial.messages)
      ? customOrTrial
      : buildTrial(p, customOrTrial);
    const keepTrace = trace === true;
    const series = keepTrace ? new Array(p.ticks) : null;
    let active = initialInvitation();
    let arrivalsProcessed = 0;
    let acceptedClaims = 0;
    let rejectedClaims = 0;
    let postMessages = 0;
    let correct = 0;
    let correctDeliver = 0;
    let correctReturn = 0;
    let wrongCopy = 0;
    let wrongOrig = 0;
    let falseReturn = 0;
    let targetMissingReturn = 0;
    let pendingReturn = 0;
    let unquorateCopy = 0;
    let luckyCopy = 0;
    let lagError = 0;
    let steadyError = 0;
    let partialTicks = 0;
    let firstCompleteTick = Infinity;

    for (let t = 1; t <= p.ticks; t++) {
      const arrived = arrivedByTick(trial, t);
      const view = quorumView(arrived);
      const copyVisible = t >= trial.tCopy;
      const refComplete = referenceTargetQuorum(view);
      if (refComplete && firstCompleteTick === Infinity) firstCompleteTick = t;
      const isPost = t >= p.eventTick;
      const isMsgTick = !isPost || ((t - p.eventTick) % p.msgEvery === 0);
      const truth = authoredTruth(trial, t, p.eventTick);
      const partial = view.claims.some(function (c) {
        return c.version > 1 && !c.complete && c.signers.length > 0;
      });
      const authorization = authorizationState(view);
      if (isPost && partial) partialTicks++;

      if (mode !== 'tag_follow') {
        if (mode === 'any_signature' || mode === 'issuer_only' || mode === 'keeper_only' || mode === 'two_arrivals') {
          const fresh = arrived.filter(function (m) { return m.arrivalTick === t; });
          fresh.sort(function (a, b) { return a.wire.localeCompare(b.wire) || a.signatureId.localeCompare(b.signatureId); });
          fresh.forEach(function (m) {
            let accept = mode === 'any_signature' || mode === 'two_arrivals' || m.signer === mode.replace('_only', '');
            if (mode === 'two_arrivals') {
              arrivalsProcessed++;
              accept = arrivalsProcessed >= 2 && m.version >= active.version;
            } else {
              arrivalsProcessed++;
              accept = accept && m.version >= active.version;
            }
            if (accept) {
              active = { version: m.version, kind: m.kind, target: m.target, claim: claimKey(m) };
              acceptedClaims++;
            } else {
              rejectedClaims++;
            }
          });
        } else {
          arrivalsProcessed = arrived.length;
          const highest = highestRelevantClaim(view, active.version);
          if (highest !== null) {
            const complete = completeClaimAt(view, highest);
            const ambiguous = view.claims.filter(function (c) { return c.version === highest && c.complete; }).length > 1;
            if (complete && !ambiguous && !hasPendingAt(view, highest)) {
              active = { version: complete.version, kind: complete.kind, target: complete.target, claim: complete.key };
              acceptedClaims++;
            } else if (ambiguous) {
              rejectedClaims++;
            }
          }
        }
      } else {
        arrivalsProcessed = arrived.length;
      }

      let dest = null;
      let reason = 'idle';
      let outcome = 'idle';
      if (isMsgTick) {
        if (mode === 'tag_follow') {
          dest = copyVisible ? 1 : 0;
          reason = copyVisible ? 'tag_copy' : 'tag_orig';
        } else if (mode === 'return_pending') {
          const highest = highestRelevantClaim(view, active.version);
          const ambiguous = highest !== null && view.claims.filter(function (c) {
            return c.version === highest && c.complete;
          }).length > 1;
          const pending = highest !== null && (ambiguous || hasPendingAt(view, highest) || !completeClaimAt(view, highest));
          if (pending) {
            dest = null;
            reason = 'pending';
            pendingReturn++;
          } else {
            const d = destinationFor(active, copyVisible);
            dest = d.dest;
            reason = d.reason;
          }
        } else {
          const d = destinationFor(active, copyVisible);
          dest = d.dest;
          reason = d.reason;
        }

        if (isPost) {
          postMessages++;
          if (dest === truth) {
            correct++;
            if (dest === null) {
              correctReturn++;
              outcome = 'correct_return';
            } else {
              correctDeliver++;
              outcome = 'correct';
            }
          } else if (dest === 1) {
            wrongCopy++;
            outcome = 'wrong_copy';
          } else if (dest === 0) {
            wrongOrig++;
            outcome = 'wrong_orig';
          } else {
            falseReturn++;
            outcome = 'false_return';
          }
          if (reason === 'target_missing') targetMissingReturn++;
          if (dest === 1 && !refComplete) {
            unquorateCopy++;
            if (truth === 1) luckyCopy++;
          }
          if (dest !== truth) {
            if (t < trial.settledTick) lagError++;
            else steadyError++;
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
          issuerArrived: arrived.some(function (m) { return m.wire === 'issuer'; }),
          keeperArrived: arrived.some(function (m) { return m.wire === 'keeper'; }),
          issuerSigner: (arrived.find(function (m) { return m.wire === 'issuer'; }) || {}).signer || null,
          keeperSigner: (arrived.find(function (m) { return m.wire === 'keeper'; }) || {}).signer || null,
          quorum: refComplete ? 'complete' : (partial ? 'partial' : 'none'),
          authorization: authorization,
          activeVersion: active.version,
          activeTarget: active.kind === 'revoke' ? null : active.target,
          dest: dest,
          reason: reason,
          outcome: outcome,
          isPost: isPost
        };
      }
    }

    const finalView = quorumView(arrivedByTick(trial, p.ticks));
    return {
      mode: mode,
      config: p,
      history: trial.history,
      trial: trial,
      truthFinal: authoredTruth(trial, p.ticks, p.eventTick),
      authoredQuorumTick: trial.authoredQuorumTick,
      firstCompleteTick: firstCompleteTick,
      postMessages: postMessages,
      correct: correct,
      correctDeliver: correctDeliver,
      correctReturn: correctReturn,
      wrongCopy: wrongCopy,
      wrongOrig: wrongOrig,
      falseReturn: falseReturn,
      targetMissingReturn: targetMissingReturn,
      pendingReturn: pendingReturn,
      unquorateCopy: unquorateCopy,
      luckyCopy: luckyCopy,
      lagError: lagError,
      steadyError: steadyError,
      partialTicks: partialTicks,
      acceptedClaims: acceptedClaims,
      rejectedClaims: rejectedClaims,
      invalidSignatures: finalView.invalidSignatures,
      duplicateSignatures: finalView.duplicateSignatures,
      finalClaims: finalView.claims.map(function (c) {
        return { key: c.key, version: c.version, signers: c.signers, complete: c.complete };
      }),
      series: series
    };
  }

  const AGG_FIELDS = [
    'postMessages', 'correct', 'correctDeliver', 'correctReturn', 'wrongCopy',
    'wrongOrig', 'falseReturn', 'targetMissingReturn', 'pendingReturn',
    'unquorateCopy', 'luckyCopy', 'lagError', 'steadyError', 'partialTicks',
    'acceptedClaims', 'rejectedClaims', 'invalidSignatures', 'duplicateSignatures'
  ];

  function runAll(raw, trace, custom) {
    const p = normalizeConfig(raw);
    const trial = buildTrial(p, custom);
    const out = { config: p, trial: trial };
    MODES.forEach(function (m) { out[m] = runTrial(m, p, trace === true, trial); });
    return out;
  }

  function runBatch(raw, count) {
    const p = normalizeConfig(raw);
    const n = Math.max(1, Math.floor(num(count, 24)));
    const agg = {};
    const histCounts = {};
    HISTORIES.forEach(function (h) { histCounts[h] = 0; });
    MODES.forEach(function (m) {
      agg[m] = { mode: m, trials: n };
      AGG_FIELDS.forEach(function (k) { agg[m][k] = 0; });
      agg[m].lossTrials = 0;
      agg[m].authoredQuorumTrials = 0;
      agg[m].localQuorumTrials = 0;
    });
    let copyBeforeQuorumTrials = 0;
    let quorumBeforeCopyTrials = 0;

    for (let i = 0; i < n; i++) {
      const c = Object.assign({}, p, { seed: p.seed + i });
      const trial = buildTrial(c, null);
      histCounts[trial.history]++;
      const firstArrivalComplete = (() => {
        for (let t = 1; t <= p.ticks; t++) {
          if (referenceTargetQuorum(quorumView(arrivedByTick(trial, t)))) return t;
        }
        return Infinity;
      })();
      if (Number.isFinite(firstArrivalComplete)) {
        if (trial.tCopy < firstArrivalComplete) copyBeforeQuorumTrials++;
        if (firstArrivalComplete < trial.tCopy) quorumBeforeCopyTrials++;
      }
      MODES.forEach(function (m) {
        const r = runTrial(m, c, false, trial);
        const a = agg[m];
        AGG_FIELDS.forEach(function (k) { a[k] += r[k]; });
        if (trial.messages.some(function (msg) { return msg.lost; })) a.lossTrials++;
        if (Number.isFinite(trial.authoredQuorumTick)) a.authoredQuorumTrials++;
        if (Number.isFinite(r.firstCompleteTick)) a.localQuorumTrials++;
      });
    }

    MODES.forEach(function (m) {
      const a = agg[m];
      const den = Math.max(1, a.postMessages);
      a.pctCorrect = 100 * a.correct / den;
      a.pctWrongCopy = 100 * a.wrongCopy / den;
      a.pctWrongOrig = 100 * a.wrongOrig / den;
      a.pctFalseReturn = 100 * a.falseReturn / den;
      a.pctPendingReturn = 100 * a.pendingReturn / den;
      a.pctTargetMissing = 100 * a.targetMissingReturn / den;
      a.pctUnquorateCopy = 100 * a.unquorateCopy / den;
      a.pctLuckyCopy = 100 * a.luckyCopy / den;
      a.pctLagErr = 100 * a.lagError / den;
      a.pctSteadyErr = 100 * a.steadyError / den;
      a.avgPartialTicks = a.partialTicks / n;
    });
    return {
      config: p,
      count: n,
      histCounts: histCounts,
      copyBeforeQuorumTrials: copyBeforeQuorumTrials,
      quorumBeforeCopyTrials: quorumBeforeCopyTrials,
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
      MODES.forEach(function (m) { matrix[h][m] = b.modes[m].pctCorrect; });
    });
    return { perHistory: n, matrix: matrix };
  }

  const api = {
    MODES: MODES,
    HISTORIES: HISTORIES,
    HISTORY_OPTIONS: HISTORY_OPTIONS,
    HISTORY_LABELS: HISTORY_LABELS,
    SIGN_ORDERS: SIGN_ORDERS,
    DEFAULT_CONFIG: DEFAULT_CONFIG,
    PRESETS: PRESETS,
    keyed: keyed,
    normalizeConfig: normalizeConfig,
    claimKey: claimKey,
    messagePair: messagePair,
    buildTrial: buildTrial,
    authoredTruth: authoredTruth,
    arrivedByTick: arrivedByTick,
    quorumView: quorumView,
    referenceTargetQuorum: referenceTargetQuorum,
    authorizationState: authorizationState,
    runTrial: runTrial,
    runAll: runAll,
    runBatch: runBatch,
    runMatrix: runMatrix
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else globalScope.QuorumModel = api;
})(typeof window !== 'undefined' ? window : globalThis);
