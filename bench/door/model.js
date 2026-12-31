(function (globalScope) {
  'use strict';

  var Q;
  if (typeof module === 'object' && module.exports) {
    Q = require('../quorum/model.js');
  } else {
    Q = globalScope.QuorumModel;
  }
  if (!Q) throw new Error('QuorumModel must be loaded before NoticeModel');

  var MODES = [
    'hold_old',
    'return_pending',
    'hold_notice',
    'hold_notice_expiry',
    'act_sensitive',
    'claim_split',
    'hold_as_certification',
    'certification_observed'
  ];

  var MODE_LABELS = {
    hold_old: 'Hold old',
    return_pending: 'Return pending',
    hold_notice: 'Hold with notice',
    hold_notice_expiry: 'Hold, notice and expiry',
    act_sensitive: 'Act-sensitive',
    claim_split: 'Split by claim type',
    hold_as_certification: 'Hold as certification (omniscient)',
    certification_observed: 'Hold as certification (observed delivery)'
  };

  var DEFAULT_CONFIG = Object.assign({}, Q.DEFAULT_CONFIG, {
    expiry: 15,
    bindingRatio: 0.25
  });

  function clamp(x, lo, hi) { return x < lo ? lo : (x > hi ? hi : x); }

  function normalizeConfig(raw) {
    var p = Q.normalizeConfig(raw || {});
    var src = raw || {};
    var expiry = src.expiry === undefined || src.expiry === null || src.expiry === '' ? 15 : Number(src.expiry);
    if (!Number.isFinite(expiry)) expiry = 15;
    expiry = clamp(Math.floor(expiry), 0, 200);
    var bindingRatio = src.bindingRatio === undefined || src.bindingRatio === null || src.bindingRatio === '' ? 0.25 : Number(src.bindingRatio);
    if (!Number.isFinite(bindingRatio)) bindingRatio = 0.25;
    bindingRatio = clamp(bindingRatio, 0, 1);
    p.expiry = expiry;
    p.bindingRatio = bindingRatio;
    return p;
  }

  function highestRelevantClaim(view, activeVersion) {
    var relevant = view.claims.filter(function (c) { return c.version > activeVersion; });
    return relevant.length ? relevant[0].version : null;
  }
  function completeClaimAt(view, version) {
    var complete = view.claims.filter(function (c) { return c.version === version && c.complete; });
    if (complete.length !== 1) return null;
    return complete[0];
  }
  function hasPendingAt(view, version) {
    return view.claims.some(function (c) { return c.version === version && !c.complete; });
  }
  function destinationFor(active, copyVisible) {
    if (active.kind === 'revoke') return { dest: null, reason: 'revoked' };
    if (active.target === 0) return { dest: 0, reason: 'active_orig' };
    if (active.target === 1 && copyVisible) return { dest: 1, reason: 'active_copy' };
    return { dest: null, reason: 'target_missing' };
  }

  function pendingInfo(view, active) {
    var highest = highestRelevantClaim(view, active.version);
    if (highest === null) return { pending: false, kind: null, highest: null };
    var ambiguous = view.claims.filter(function (c) { return c.version === highest && c.complete; }).length > 1;
    var pending = ambiguous || hasPendingAt(view, highest) || !completeClaimAt(view, highest);
    if (!pending) return { pending: false, kind: null, highest: highest };
    var claims = view.claims.filter(function (c) { return c.version === highest; });
    var kinds = {};
    claims.forEach(function (c) { kinds[c.kind] = true; });
    var kind = 'ambiguous';
    if (!ambiguous && kinds.revoke && !kinds.issue) kind = 'revoke';
    else if (!ambiguous && kinds.issue && !kinds.revoke) kind = 'issue';
    return { pending: true, kind: kind, highest: highest };
  }

  function isBinding(p, seed, tick) {
    if (p.bindingRatio <= 0) return false;
    if (p.bindingRatio >= 1) return true;
    return Q.keyed(seed, tick, 91) < p.bindingRatio;
  }

  function emptyStats(mode) {
    return {
      mode: mode,
      postMessages: 0,
      ordinaryMessages: 0,
      bindingMessages: 0,
      ordinaryCorrect: 0,
      ordinaryWrongOrig: 0,
      ordinaryWrongCopy: 0,
      ordinaryFalseReturn: 0,
      ordinaryHeld: 0,
      bindingCorrect: 0,
      bindingWrong: 0,
      bindingDelayed: 0,
      bindingDelayTicks: 0,
      correct: 0,
      wrongCopy: 0,
      wrongOrig: 0,
      falseReturn: 0,
      wrongDeliveries: 0,
      warnedWrong: 0,
      notices: 0,
      pendingMessages: 0,
      stalledTicks: 0,
      longestStall: 0,
      stallRun: 0,
      stallSpan: 0,
      stallSpanStart: null,
      certifiedWrong: 0,
      certifiedRight: 0,
      certified: 0,
      certifiedNull: 0,
      unwarnedWrongAfterExpiry: 0,
      bindingAfterExpiry: 0,
      bindingAfterExpiryWrong: 0,
      bindingReturned: 0,
      series: null
    };
  }

  function score(stats, binding, dest, truth, notice, held, delayed, certified, expiredPending, reason) {
    stats.postMessages++;
    if (notice) stats.notices++;
    var wrong = dest !== truth;
    if (dest === truth) stats.correct++;
    else if (dest === 1) stats.wrongCopy++;
    else if (dest === 0) stats.wrongOrig++;
    else stats.falseReturn++;
    if (wrong && dest !== null) {
      stats.wrongDeliveries++;
      if (notice) stats.warnedWrong++;
      else if (expiredPending) stats.unwarnedWrongAfterExpiry++;
    }
    if (!binding) {
      stats.ordinaryMessages++;
      if (dest === truth) stats.ordinaryCorrect++;
      else if (dest === 1) stats.ordinaryWrongCopy++;
      else if (dest === 0) stats.ordinaryWrongOrig++;
      else stats.ordinaryFalseReturn++;
      if (held) stats.ordinaryHeld++;
    } else {
      stats.bindingMessages++;
      if (delayed) {
        stats.bindingDelayed++;
        stats.bindingDelayTicks++;
      } else if (dest === truth) {
        stats.bindingCorrect++;
      } else if (dest !== null) {
        stats.bindingWrong++;
      } else if (dest === null && dest !== truth) {
        stats.bindingReturned++;
      } else if (dest !== truth) {
        stats.bindingWrong++;
      }
    }
    // Every binding act settled on an earlier held delivery, right or wrong.
    if (binding && certified) {
      stats.certified++;
      if (dest === truth) stats.certifiedRight++;
      else if (dest !== null) stats.certifiedWrong++;
      else stats.certifiedNull++;
    }
    if (binding && reason === 'binding_after_expiry') {
      stats.bindingAfterExpiry++;
      if (dest !== truth && dest !== null) stats.bindingAfterExpiryWrong++;
    }
  }

  function runTrial(mode, raw, trace, custom) {
    if (MODES.indexOf(mode) === -1) throw new Error('Unknown notice mode: ' + mode);
    var p = normalizeConfig(raw);
    var trial = custom && Array.isArray(custom.messages) ? custom : Q.buildTrial(p, custom);
    var stats = emptyStats(mode);
    var series = trace ? [] : null;
    var active = { version: 1, kind: 'issue', target: 0, claim: '1|issue|0' };
    var pendingSince = null;
    var heldDeliverySeen = false;
    var heldEpisodeSeen = -1;
    var episode = 0;

    for (var t = 1; t <= p.ticks; t++) {
      var arrived = Q.arrivedByTick(trial, t);
      var view = Q.quorumView(arrived);
      var copyVisible = t >= trial.tCopy;
      var truth = Q.authoredTruth(trial, t, p.eventTick);
      var isPost = t >= p.eventTick;
      var isMsgTick = !isPost || ((t - p.eventTick) % p.msgEvery === 0);

      var highest = highestRelevantClaim(view, active.version);
      if (highest !== null) {
        var complete = completeClaimAt(view, highest);
        var ambiguous = view.claims.filter(function (c) { return c.version === highest && c.complete; }).length > 1;
        if (complete && !ambiguous && !hasPendingAt(view, highest)) {
          active = { version: complete.version, kind: complete.kind, target: complete.target, claim: complete.key };
        }
      }
      var info = pendingInfo(view, active);
      if (info.pending) {
        if (pendingSince === null) { pendingSince = t; episode++; }
      } else {
        pendingSince = null;
      }
      var age = info.pending ? (t - pendingSince + 1) : 0;
      var expired = info.pending && age > p.expiry;
      var binding = isBinding(p, p.seed, t);

      var dest = null;
      var reason = 'idle';
      var notice = false;
      var held = false;
      var delayed = false;
      var certified = false;

      if (isMsgTick) {
        var followed = destinationFor(active, copyVisible);
        if (!info.pending) {
          dest = followed.dest;
          reason = followed.reason;
        } else if (mode === 'hold_old') {
          dest = followed.dest;
          reason = 'hold_old';
        } else if (mode === 'return_pending') {
          dest = null;
          reason = 'pending';
          delayed = binding;
        } else if (mode === 'hold_notice') {
          dest = followed.dest;
          reason = 'hold_notice';
          notice = true;
        } else if (mode === 'hold_notice_expiry') {
          dest = followed.dest;
          reason = expired ? 'expired_old' : 'hold_notice';
          notice = !expired;
        } else if (mode === 'act_sensitive') {
          if (!binding) {
            dest = followed.dest;
            reason = 'ordinary_hold';
            notice = !expired;
          } else if (expired) {
            dest = followed.dest;
            reason = 'binding_after_expiry';
          } else {
            dest = null;
            reason = 'binding_wait';
            delayed = true;
            notice = true;
          }
        } else if (mode === 'claim_split') {
          if (info.kind === 'revoke') {
            dest = null;
            reason = 'pending_revoke';
            delayed = binding;
            notice = true;
          } else {
            dest = followed.dest;
            reason = 'pending_issue_hold';
            notice = true;
          }
        } else if (mode === 'hold_as_certification' || mode === 'certification_observed') {
          if (!binding) {
            dest = followed.dest;
            reason = 'hold_notice';
            notice = true;
          } else if (mode === 'hold_as_certification' ? heldDeliverySeen : heldEpisodeSeen === episode) {
            dest = followed.dest;
            reason = 'certified_by_held_delivery';
            certified = true;
          } else if (expired) {
            dest = followed.dest;
            reason = 'binding_after_expiry';
          } else {
            dest = null;
            reason = 'binding_wait';
            delayed = true;
            notice = true;
          }
        }

        if (info.pending && dest === 0 && followed.dest === 0) held = true;
        var stalled = info.pending && dest === null && followed.dest !== null && (mode === 'return_pending' || delayed || (mode === 'claim_split' && info.kind === 'revoke'));
        if (stalled) {
          stats.stalledTicks++;
          stats.stallRun++;
          if (stats.stallRun > stats.longestStall) stats.longestStall = stats.stallRun;
          if (stats.stallSpanStart === null) stats.stallSpanStart = t;
          var span = t - stats.stallSpanStart + 1;
          if (span > stats.stallSpan) stats.stallSpan = span;
        } else {
          stats.stallRun = 0;
          if (!info.pending) stats.stallSpanStart = null;
        }

        if (isPost) {
          if (info.pending) stats.pendingMessages++;
          score(stats, binding, dest, truth, notice, held, delayed, certified, expired && (mode === 'hold_notice_expiry' || mode === 'act_sensitive'), reason);
          // The omniscient control learns from the evaluator that the held delivery was right.
          // The observed control sees only that an ordinary held delivery did not come back,
          // and remembers it only within the same pending episode.
          if (!binding && held && dest === truth) heldDeliverySeen = true;
          if (!binding && held && dest !== null) heldEpisodeSeen = episode;
        }

        // A held ordinary delivery that matched truth is the misuse's "success".
        // If it did not match, it is not treated as certification.
      }

      if (series) {
        series.push({
          tick: t,
          truth: truth,
          dest: isMsgTick ? dest : null,
          reason: reason,
          notice: notice,
          binding: binding,
          pending: info.pending,
          pendingKind: info.kind,
          age: age,
          expired: expired,
          copyVisible: copyVisible,
          isPost: isPost,
          isMsgTick: isMsgTick
        });
      }
    }
    stats.series = series;
    stats.history = trial.history;
    stats.trial = trial;
    return stats;
  }

  function runAll(raw, trace, custom) {
    var p = normalizeConfig(raw);
    var trial = custom && Array.isArray(custom.messages) ? custom : Q.buildTrial(p, custom);
    var out = { config: p, trial: trial };
    MODES.forEach(function (m) { out[m] = runTrial(m, p, trace === true, trial); });
    return out;
  }

  var FIELDS = [
    'postMessages', 'ordinaryMessages', 'bindingMessages',
    'ordinaryCorrect', 'ordinaryWrongOrig', 'ordinaryWrongCopy', 'ordinaryFalseReturn', 'ordinaryHeld',
    'bindingCorrect', 'bindingWrong', 'bindingDelayed', 'bindingDelayTicks',
    'correct', 'wrongCopy', 'wrongOrig', 'falseReturn',
    'wrongDeliveries', 'warnedWrong', 'notices', 'pendingMessages', 'stalledTicks', 'longestStall', 'stallSpan', 'certified', 'certifiedRight', 'certifiedWrong', 'certifiedNull', 'bindingReturned',
    'unwarnedWrongAfterExpiry', 'bindingAfterExpiry', 'bindingAfterExpiryWrong'
  ];

  function runBatch(raw, count) {
    var p = normalizeConfig(raw);
    var n = Math.max(1, Math.floor(Number(count) || 24));
    var agg = {};
    MODES.forEach(function (m) {
      agg[m] = emptyStats(m);
      agg[m].trials = n;
    });
    var histCounts = {};
    Q.HISTORIES.forEach(function (h) { histCounts[h] = 0; });
    for (var i = 0; i < n; i++) {
      var cfg = Object.assign({}, p, { seed: p.seed + i });
      var trial = Q.buildTrial(cfg, null);
      histCounts[trial.history] = (histCounts[trial.history] || 0) + 1;
      MODES.forEach(function (m) {
        var r = runTrial(m, cfg, false, trial);
        FIELDS.forEach(function (k) { agg[m][k] += r[k]; });
      });
    }
    MODES.forEach(function (m) {
      var a = agg[m];
      a.pctCorrect = a.postMessages ? 100 * a.correct / a.postMessages : 0;
      a.pctWarned = a.wrongDeliveries ? 100 * a.warnedWrong / a.wrongDeliveries : 0;
      a.pctOrdinaryCorrect = a.ordinaryMessages ? 100 * a.ordinaryCorrect / a.ordinaryMessages : 0;
    });
    return { config: p, count: n, histCounts: histCounts, modes: agg };
  }

  var api = {
    MODES: MODES,
    MODE_LABELS: MODE_LABELS,
    DEFAULT_CONFIG: DEFAULT_CONFIG,
    HISTORIES: Q.HISTORIES,
    HISTORY_LABELS: Q.HISTORY_LABELS,
    normalizeConfig: normalizeConfig,
    runTrial: runTrial,
    runAll: runAll,
    runBatch: runBatch,
    quorum: Q
  };

  if (typeof module === 'object' && module.exports) module.exports = api;
  else globalScope.NoticeModel = api;
})(typeof window !== 'undefined' ? window : globalThis);
