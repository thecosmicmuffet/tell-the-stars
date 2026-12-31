/* The tidings bench. A notice is not a hearing; silence after it is not consent.

   Built on bench/quiet/model.js and bench/restitution/model.js. The roll,
   storms, write-offs, enrollment dates, and certificates come directly from
   Restitution.history(). Seven matched policies compare:
     1. silent                 - No notice
     2. bare                   - Bare write-off notice at write-off
     3. account                - Account notice naming the open obligation & custody status
     4. retried                - Account notice retried causally until ack arrival or roll return
     5. arrival_as_consent     - Misuse 1: arrival of notice treated as acceptance/settlement
     6. silence_after_send     - Misuse 2a: silence past grace from dispatch treated as release
     7. silence_after_delivery - Misuse 2b: silence past grace from delivered notice treated as release

   Event-ordering rules:
   - Causal retries: an acknowledgment arriving at tAckArr suppresses only retry sends with tSend >= tAckArr.
   - Same-tick ties: authenticated certificate arrival (tCertArr <= tArr0 or tCertArr <= deadline)
     takes precedence over irreversible misuse closure.
   - Later enrollment: receipt requires enrollment at the call of send (rc >= enrolledFrom);
     enrolledAtWriteOff is tracked separately from episodesWithOwed (presentWrittenOff).
   - Crossings: counted once per affected person whose delivered notice [tSend, tArr] overlaps
     a delayed certificate [tCertSend, tCertArr] with certLag > 0. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) {
    module.exports = make(require('../quiet/model.js'), require('../restitution/model.js'));
  } else {
    root.TidingsModel = make(root.QuietModel, root.RestitutionModel);
  }
}(typeof self !== 'undefined' ? self : this, function (Quiet, Restitution) {
  'use strict';

  var POLICIES = [
    'silent',
    'bare',
    'account',
    'retried',
    'arrival_as_consent',
    'silence_after_send',
    'silence_after_delivery'
  ];

  var LABELS = {
    silent: 'No notice',
    bare: 'Bare notice at write-off',
    account: 'Account notice at write-off',
    retried: 'Account notice, retried',
    arrival_as_consent: 'Arrival as acceptance (misuse)',
    silence_after_send: 'Silence after dispatch as release (misuse)',
    silence_after_delivery: 'Silence after delivered notice as release (misuse)'
  };

  var STORIES = Quiet.STORIES; // 4000
  var MAX_TICK = 180;

  var DEFAULTS = {
    rule: 'count',
    needed: 3,
    burst: 20,
    loss: 0.15,
    stray: 0,
    roads: 1,
    there: 0.5,
    join: 0,
    proof: 1,
    noticeLag: 10,
    certLag: 12,
    graceCalls: 2,
    noticeRoad: 'same',
    rollBytes: 16,
    bareNoticeBytes: 24,
    accountNoticeBytes: 48,
    ackBytes: 16,
    seed: 1
  };

  var PRESETS = {
    default: {
      label: 'Same road (default)',
      burst: 20, loss: 0.15, noticeLag: 10, certLag: 12, graceCalls: 2, noticeRoad: 'same', join: 0, proof: 1
    },
    second_road: {
      label: 'Second road for notices',
      burst: 20, loss: 0.15, noticeLag: 10, certLag: 12, graceCalls: 2, noticeRoad: 'second', join: 0, proof: 1
    },
    fast_notice: {
      label: 'Fast notice (lag 7, 0 crossings)',
      burst: 20, loss: 0.15, noticeLag: 7, certLag: 12, graceCalls: 2, noticeRoad: 'same', join: 0, proof: 1
    },
    immediate_cert: {
      label: 'Immediate certificate (Restitution control)',
      burst: 20, loss: 0.15, noticeLag: 10, certLag: 0, graceCalls: 2, noticeRoad: 'same', join: 0, proof: 1
    },
    indep_loss: {
      label: 'Independent letter loss',
      burst: 1, loss: 0.15, noticeLag: 10, certLag: 12, graceCalls: 2, noticeRoad: 'same', join: 0, proof: 1
    },
    tight_grace: {
      label: 'Tight 1-call grace',
      burst: 20, loss: 0.15, noticeLag: 10, certLag: 12, graceCalls: 1, noticeRoad: 'same', join: 0, proof: 1
    },
    later_enroll: {
      label: 'Later enrollment',
      burst: 20, loss: 0.15, noticeLag: 10, certLag: 12, graceCalls: 2, noticeRoad: 'same', join: 0.5, proof: 1
    }
  };

  function normalize(input) {
    var p = Object.assign({}, DEFAULTS, input || {});
    var r = Restitution.normalize(p);
    Object.assign(p, r);
    function num(k, lo, hi, whole) {
      var v = p[k] === null || p[k] === '' || !isFinite(Number(p[k])) ? DEFAULTS[k] : Number(p[k]);
      v = Math.max(lo, Math.min(hi, v));
      p[k] = whole ? Math.round(v) : v;
    }
    num('noticeLag', 1, 25, true);
    num('certLag', 0, 35, true);
    num('graceCalls', 1, 4, true);
    num('rollBytes', 0, 256, true);
    num('bareNoticeBytes', 0, 256, true);
    num('accountNoticeBytes', 0, 256, true);
    num('ackBytes', 0, 256, true);
    p.noticeRoad = p.noticeRoad === 'second' ? 'second' : 'same';
    return p;
  }

  // Extend Quiet's exact weather formula to MAX_TICK so late notices/acks stay on the same road.
  function extendedWeather(p, road) {
    var end = 1 / p.burst;
    var start = (p.loss / (1 - p.loss)) * end;
    var bad = Quiet.keyed(p.seed, 0, 700 + 40 * road) < p.loss;
    var out = [];
    for (var t = 0; t <= MAX_TICK; t++) {
      out[t] = bad;
      var u = Quiet.keyed(p.seed, t, 701 + 40 * road);
      bad = bad ? u >= end : u < start;
    }
    return out;
  }

  function packetLost(p, sky, road, tSend, tArr, slot, tag) {
    var lost;
    if (sky) {
      lost = Boolean(sky[road][tSend] || sky[road][tArr]);
    } else {
      lost = Quiet.keyed(p.seed, slot, tag) < p.loss || Quiet.keyed(p.seed, slot, tag + 1) < p.loss;
    }
    if (p.stray > 0) {
      if (Quiet.keyed(p.seed, slot, tag + 2) < p.stray || Quiet.keyed(p.seed, slot, tag + 3) < p.stray) {
        lost = true;
      }
    }
    return lost;
  }

  function emptyPolicy(name, rollCalls, rollBytes) {
    return {
      policy: name,
      rollCalls: rollCalls,
      rollBytes: rollBytes,
      noticesSent: 0,
      noticesToPresent: 0,
      noticesToAbsent: 0,
      acksSent: 0,
      noticeBytes: 0,
      learnedWriteOff: 0,
      learnedAccount: 0,
      neverReturnedReached: 0,
      neverReturnedLearnedAccount: 0,
      crossings: 0,
      repaired: 0,
      stillOwed: 0,
      genuineStillOwed: 0,
      falseConsents: 0,
      falseReleasedCredits: 0,
      falseConsentsDelivered: 0,
      falseReleasedCreditsDelivered: 0,
      falseConsentsUndelivered: 0,
      falseReleasedCreditsUndelivered: 0,
      falseConsentsHeardBeforeDeadline: 0,
      falseReleasedCreditsHeardBeforeDeadline: 0,
      falseConsentsSilentAtDeadline: 0,
      falseReleasedCreditsSilentAtDeadline: 0,
      lateCertIgnored: 0
    };
  }

  function run(input) {
    var p = normalize(input);
    var h = Restitution.history(p);
    var sky = p.burst > 1 ? [extendedWeather(p, 0), extendedWeather(p, 1)] : null;

    var rollCalls = Quiet.PEOPLE * Quiet.CALLS;
    var rollBytes = rollCalls * p.rollBytes;

    var summary = {};
    for (var pi = 0; pi < POLICIES.length; pi++) {
      summary[POLICIES[pi]] = emptyPolicy(POLICIES[pi], rollCalls, rollBytes);
    }

    var writtenOff = 0;
    var enrolledAtWriteOff = 0;
    var presentWrittenOff = 0; // episodes with owed > 0
    var absentWrittenOff = 0;  // episodes with owed === 0
    var returnedPresent = 0;
    var neverReturnedPresent = 0;
    var owedCredits = 0;
    var trace = [];

    for (var i = 0; i < Quiet.PEOPLE; i++) {
      var cOff = h.off[i];
      var eFrom = h.start[i];
      var enrolled = eFrom !== null;
      if (cOff === null) {
        trace.push({ person: i, writtenOff: false, enrolled: enrolled, enrolledFrom: eFrom });
        continue;
      }
      writtenOff++;
      var f = h.first[i];
      var cRet = (f !== null && f > cOff) ? f : null;
      var certDate = h.certificates[i];
      var hasProof = certDate !== null;

      var endC = cRet === null ? Quiet.CALLS : cRet;
      var owed = 0;
      if (enrolled) {
        for (var c = cOff; c < endC; c++) {
          if (c >= eFrom) owed++;
        }
      }
      var presentAtWriteOff = enrolled && cOff >= eFrom;
      var presentWithOwed = owed > 0;
      owedCredits += owed;

      if (presentAtWriteOff) enrolledAtWriteOff++;
      if (presentWithOwed) {
        presentWrittenOff++;
        if (cRet !== null) returnedPresent++;
        else neverReturnedPresent++;
      } else {
        absentWrittenOff++;
      }

      // Second road uses the opposite of Quiet's two roads (road 1 when roads=1, opposite road when roads=2).
      var baseRoad = Quiet.roadOf(p, i);
      var nRoad = p.noticeRoad === 'second' ? (1 - baseRoad) : baseRoad;
      var tSend0 = Quiet.calledAt(cOff) + Quiet.ROAD_MAX;
      var tArr0 = tSend0 + p.noticeLag;
      var lost0 = packetLost(p, sky, nRoad, tSend0, tArr0, i * 10 + cOff, 810);
      var deliv0 = !lost0 && presentAtWriteOff;

      // Certificate timing for a returning enrolled person with proof
      var tCertSend = null;
      var tCertArr = null;
      if (cRet !== null && hasProof) {
        tCertSend = Quiet.calledAt(cRet);
        tCertArr = tCertSend + p.certLag;
      }

      // Single-notice crossing (closed-interval overlap with certLag > 0)
      var crossed0 = Boolean(
        presentWithOwed && deliv0 && p.certLag > 0 && tCertSend !== null &&
        tSend0 <= tCertArr && tCertSend <= tArr0
      );

      // Causal retried notice schedule: an ack arriving at tAckArr only suppresses sends with ts >= ackArrivedAt.
      var retrySent = 0;
      var retryToPresent = 0;
      var retryToAbsent = 0;
      var retryAcks = 0;
      var retryDelivered = false;
      var retryCrossed = false;
      var ackArrivedAt = null;
      var retryEvents = [];

      for (var rc = cOff; rc < Quiet.CALLS; rc++) {
        if (rc > cOff && cRet !== null && rc >= cRet) break;
        var ts = Quiet.calledAt(rc) + Quiet.ROAD_MAX;
        if (ackArrivedAt !== null && ts >= ackArrivedAt) break;
        var ta = ts + p.noticeLag;
        var aliveAtCall = enrolled && rc >= eFrom;
        retrySent++;
        if (aliveAtCall) retryToPresent++;
        else retryToAbsent++;

        var lostN = packetLost(p, sky, nRoad, ts, ta, i * 10 + rc, 810);
        var delivN = !lostN && aliveAtCall;
        var ackOk = false;
        var tAckArr = null;
        if (delivN) {
          retryDelivered = true;
          if (presentWithOwed && p.certLag > 0 && tCertSend !== null && ts <= tCertArr && tCertSend <= ta) {
            retryCrossed = true;
          }
          retryAcks++;
          tAckArr = ta + p.noticeLag;
          if (!packetLost(p, sky, nRoad, ta, tAckArr, i * 10 + rc, 820)) {
            ackOk = true;
            if (ackArrivedAt === null || tAckArr < ackArrivedAt) {
              ackArrivedAt = tAckArr;
            }
          }
        }
        retryEvents.push({ call: rc, tSend: ts, tArr: ta, delivered: delivN, acked: ackOk, tAckArr: ackOk ? tAckArr : null });
      }

      // Honest repair under Dated (exact Restitution.apply('dated', h) parity)
      var honestRepaired = 0;
      if (presentWithOwed && cRet !== null && hasProof) {
        for (var hc = cOff; hc < endC; hc++) {
          if (hc >= eFrom && hc >= certDate) honestRepaired++;
        }
      }
      var honestStillOwed = owed - honestRepaired;

      // Helper for single-send notice accounting (attributed by enrollment at write-off)
      function countSingleSend(pol, bytes, carriesAccount) {
        pol.noticesSent += 1;
        if (presentAtWriteOff) pol.noticesToPresent += 1;
        else pol.noticesToAbsent += 1;
        pol.noticeBytes += bytes;
        if (presentWithOwed && deliv0) {
          pol.learnedWriteOff += 1;
          if (carriesAccount) pol.learnedAccount += 1;
          if (cRet === null) {
            pol.neverReturnedReached += 1;
            if (carriesAccount) pol.neverReturnedLearnedAccount += 1;
          }
        }
        if (crossed0) pol.crossings += 1;
      }

      // 1. silent
      summary.silent.repaired += honestRepaired;
      summary.silent.stillOwed += honestStillOwed;
      summary.silent.genuineStillOwed += honestStillOwed;

      // 2. bare
      countSingleSend(summary.bare, p.bareNoticeBytes, false);
      summary.bare.repaired += honestRepaired;
      summary.bare.stillOwed += honestStillOwed;
      summary.bare.genuineStillOwed += honestStillOwed;

      // 3. account
      countSingleSend(summary.account, p.accountNoticeBytes, true);
      summary.account.repaired += honestRepaired;
      summary.account.stillOwed += honestStillOwed;
      summary.account.genuineStillOwed += honestStillOwed;

      // 4. retried
      summary.retried.noticesSent += retrySent;
      summary.retried.noticesToPresent += retryToPresent;
      summary.retried.noticesToAbsent += retryToAbsent;
      summary.retried.acksSent += retryAcks;
      summary.retried.noticeBytes += retrySent * p.accountNoticeBytes + retryAcks * p.ackBytes;
      if (presentWithOwed && retryDelivered) {
        summary.retried.learnedWriteOff += 1;
        summary.retried.learnedAccount += 1;
        if (cRet === null) {
          summary.retried.neverReturnedReached += 1;
          summary.retried.neverReturnedLearnedAccount += 1;
        }
      }
      if (retryCrossed) summary.retried.crossings += 1;
      summary.retried.repaired += honestRepaired;
      summary.retried.stillOwed += honestStillOwed;
      summary.retried.genuineStillOwed += honestStillOwed;

      // 5. arrival_as_consent (misuse 1: arrival treated as acceptance; same-tick cert takes precedence)
      countSingleSend(summary.arrival_as_consent, p.accountNoticeBytes, true);
      if (presentWithOwed && deliv0) {
        var certByNotice = (tCertArr !== null && tCertArr <= tArr0);
        if (certByNotice) {
          summary.arrival_as_consent.repaired += honestRepaired;
          summary.arrival_as_consent.stillOwed += honestStillOwed;
          summary.arrival_as_consent.genuineStillOwed += honestStillOwed;
        } else {
          summary.arrival_as_consent.falseConsents += 1;
          summary.arrival_as_consent.falseReleasedCredits += owed;
          summary.arrival_as_consent.falseConsentsDelivered += 1;
          summary.arrival_as_consent.falseReleasedCreditsDelivered += owed;
          summary.arrival_as_consent.genuineStillOwed += owed;
          if (tCertSend !== null && tCertSend <= tArr0) {
            summary.arrival_as_consent.falseConsentsHeardBeforeDeadline += 1;
            summary.arrival_as_consent.falseReleasedCreditsHeardBeforeDeadline += owed;
          } else {
            summary.arrival_as_consent.falseConsentsSilentAtDeadline += 1;
            summary.arrival_as_consent.falseReleasedCreditsSilentAtDeadline += owed;
          }
          if (tCertArr !== null) summary.arrival_as_consent.lateCertIgnored += 1;
        }
      } else {
        summary.arrival_as_consent.repaired += honestRepaired;
        summary.arrival_as_consent.stillOwed += honestStillOwed;
        summary.arrival_as_consent.genuineStillOwed += honestStillOwed;
      }

      // 6. silence_after_send (misuse 2a: sender timeout anchored at dispatch tSend0, regardless of delivery)
      countSingleSend(summary.silence_after_send, p.accountNoticeBytes, true);
      var deadlineSend = tSend0 + p.graceCalls * Quiet.EVERY;
      if (presentWithOwed) {
        var certInTimeSend = (tCertArr !== null && tCertArr <= deadlineSend);
        if (certInTimeSend) {
          summary.silence_after_send.repaired += honestRepaired;
          summary.silence_after_send.stillOwed += honestStillOwed;
          summary.silence_after_send.genuineStillOwed += honestStillOwed;
        } else {
          var polS = summary.silence_after_send;
          polS.falseConsents += 1;
          polS.falseReleasedCredits += owed;
          polS.genuineStillOwed += owed;
          if (deliv0) {
            polS.falseConsentsDelivered += 1;
            polS.falseReleasedCreditsDelivered += owed;
          } else {
            polS.falseConsentsUndelivered += 1;
            polS.falseReleasedCreditsUndelivered += owed;
          }
          if (tCertSend !== null && tCertSend <= deadlineSend) {
            polS.falseConsentsHeardBeforeDeadline += 1;
            polS.falseReleasedCreditsHeardBeforeDeadline += owed;
          } else {
            polS.falseConsentsSilentAtDeadline += 1;
            polS.falseReleasedCreditsSilentAtDeadline += owed;
          }
          if (tCertArr !== null && tCertArr > deadlineSend) {
            polS.lateCertIgnored += 1;
          }
        }
      }

      // 7. silence_after_delivery (misuse 2b: receipt-gated grace anchored at arrival tArr0; only applies if delivered)
      countSingleSend(summary.silence_after_delivery, p.accountNoticeBytes, true);
      var deadlineDeliv = tArr0 + p.graceCalls * Quiet.EVERY;
      if (presentWithOwed && deliv0) {
        var certInTimeDeliv = (tCertArr !== null && tCertArr <= deadlineDeliv);
        if (certInTimeDeliv) {
          summary.silence_after_delivery.repaired += honestRepaired;
          summary.silence_after_delivery.stillOwed += honestStillOwed;
          summary.silence_after_delivery.genuineStillOwed += honestStillOwed;
        } else {
          var polD = summary.silence_after_delivery;
          polD.falseConsents += 1;
          polD.falseReleasedCredits += owed;
          polD.falseConsentsDelivered += 1;
          polD.falseReleasedCreditsDelivered += owed;
          polD.genuineStillOwed += owed;
          if (tCertSend !== null && tCertSend <= deadlineDeliv) {
            polD.falseConsentsHeardBeforeDeadline += 1;
            polD.falseReleasedCreditsHeardBeforeDeadline += owed;
          } else {
            polD.falseConsentsSilentAtDeadline += 1;
            polD.falseReleasedCreditsSilentAtDeadline += owed;
          }
          if (tCertArr !== null && tCertArr > deadlineDeliv) {
            polD.lateCertIgnored += 1;
          }
        }
      } else if (presentWithOwed) {
        summary.silence_after_delivery.repaired += honestRepaired;
        summary.silence_after_delivery.stillOwed += honestStillOwed;
        summary.silence_after_delivery.genuineStillOwed += honestStillOwed;
      }

      trace.push({
        person: i,
        writtenOff: true,
        cOff: cOff,
        cRet: cRet,
        enrolled: enrolled,
        enrolledFrom: eFrom,
        presentAtWriteOff: presentAtWriteOff,
        owed: owed,
        hasProof: hasProof,
        tSend0: tSend0,
        tArr0: tArr0,
        deliv0: deliv0,
        tCertSend: tCertSend,
        tCertArr: tCertArr,
        crossed0: crossed0,
        deadline: deadlineSend,
        deadlineSend: deadlineSend,
        deadlineDeliv: deadlineDeliv,
        retryEvents: retryEvents,
        retryDelivered: retryDelivered,
        retryCrossed: retryCrossed,
        ackArrivedAt: ackArrivedAt
      });
    }

    return {
      params: p,
      sky: sky,
      history: h,
      writtenOff: writtenOff,
      enrolledAtWriteOff: enrolledAtWriteOff,
      presentWrittenOff: presentWrittenOff,
      absentWrittenOff: absentWrittenOff,
      returnedPresent: returnedPresent,
      neverReturnedPresent: neverReturnedPresent,
      owedCredits: owedCredits,
      policies: summary,
      trace: trace
    };
  }

  function ensemble(input, count, from) {
    var p = normalize(input);
    var N = count || STORIES;
    var start = from === undefined ? 1 : from;
    var totals = {
      stories: N,
      from: start,
      params: p,
      writtenOff: 0,
      enrolledAtWriteOff: 0,
      presentWrittenOff: 0,
      absentWrittenOff: 0,
      returnedPresent: 0,
      neverReturnedPresent: 0,
      owedCredits: 0,
      policies: {}
    };
    var sumKeys = [
      'rollCalls', 'rollBytes', 'noticesSent', 'noticesToPresent', 'noticesToAbsent',
      'acksSent', 'noticeBytes', 'learnedWriteOff', 'learnedAccount',
      'neverReturnedReached', 'neverReturnedLearnedAccount', 'crossings',
      'repaired', 'stillOwed', 'genuineStillOwed',
      'falseConsents', 'falseReleasedCredits',
      'falseConsentsDelivered', 'falseReleasedCreditsDelivered',
      'falseConsentsUndelivered', 'falseReleasedCreditsUndelivered',
      'falseConsentsHeardBeforeDeadline', 'falseReleasedCreditsHeardBeforeDeadline',
      'falseConsentsSilentAtDeadline', 'falseReleasedCreditsSilentAtDeadline',
      'lateCertIgnored'
    ];
    for (var pi = 0; pi < POLICIES.length; pi++) {
      totals.policies[POLICIES[pi]] = emptyPolicy(POLICIES[pi], 0, 0);
    }

    for (var s = 0; s < N; s++) {
      var seed = (start + s) & 0x7fffffff;
      var r = run(Object.assign({}, p, { seed: seed }));
      totals.writtenOff += r.writtenOff;
      totals.enrolledAtWriteOff += r.enrolledAtWriteOff;
      totals.presentWrittenOff += r.presentWrittenOff;
      totals.absentWrittenOff += r.absentWrittenOff;
      totals.returnedPresent += r.returnedPresent;
      totals.neverReturnedPresent += r.neverReturnedPresent;
      totals.owedCredits += r.owedCredits;
      for (var j = 0; j < POLICIES.length; j++) {
        var pol = POLICIES[j];
        var dst = totals.policies[pol];
        var src = r.policies[pol];
        for (var m = 0; m < sumKeys.length; m++) {
          dst[sumKeys[m]] += src[sumKeys[m]];
        }
      }
    }
    return totals;
  }

  return {
    POLICIES: POLICIES,
    LABELS: LABELS,
    STORIES: STORIES,
    DEFAULTS: DEFAULTS,
    PRESETS: PRESETS,
    normalize: normalize,
    extendedWeather: extendedWeather,
    run: run,
    ensemble: ensemble
  };
}));
