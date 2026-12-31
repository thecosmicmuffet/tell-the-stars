/* The tidings bench. A notice is not a hearing; silence after it is not consent.

   Built on bench/quiet/model.js and bench/restitution/model.js. The roll,
   storms, write-offs, enrollment dates, and certificates come directly from
   Restitution.history(). When the door writes a name off, six matched policies
   compare sending no notice, sending a bare write-off notice, sending an
   account notice that names the open obligation and custody status, retrying
   that account notice on later calls, and two misuse controls: treating notice
   arrival as acceptance, and treating silence after a notice as release.

   Notices travel on the same storm-prone road by default (or on an independent
   second road as a control), and certificates of standing can travel with a
   carrier delay so that a write-off notice and a delayed certificate cross on
   the road. */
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
    'silence_as_consent'
  ];

  var LABELS = {
    silent: 'No notice',
    bare: 'Bare notice at write-off',
    account: 'Account notice at write-off',
    retried: 'Account notice, retried',
    arrival_as_consent: 'Arrival as acceptance (misuse)',
    silence_as_consent: 'Silence after notice as release (misuse)'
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

  function run(input) {
    var p = normalize(input);
    var h = Restitution.history(p);
    var sky = p.burst > 1 ? [extendedWeather(p, 0), extendedWeather(p, 1)] : null;

    var rollCalls = Quiet.PEOPLE * Quiet.CALLS;
    var rollBytes = rollCalls * p.rollBytes;

    var summary = {};
    for (var pi = 0; pi < POLICIES.length; pi++) {
      summary[POLICIES[pi]] = {
        policy: POLICIES[pi],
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
        falseConsents: 0,
        falseReleasedCredits: 0,
        lateCertIgnored: 0
      };
    }

    var writtenOff = 0;
    var presentWrittenOff = 0;
    var absentWrittenOff = 0;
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

      // Owed withheld credits during [cOff, cRet or CALLS)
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

      if (presentWithOwed) {
        presentWrittenOff++;
        if (cRet !== null) returnedPresent++;
        else neverReturnedPresent++;
      } else {
        absentWrittenOff++;
      }

      var nRoad = p.noticeRoad === 'second' ? 1 : Quiet.roadOf(p, i);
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

      // Single-notice crossing (requires certLag > 0 so the certificate is actually delayed in flight)
      var crossed0 = Boolean(
        presentWithOwed && deliv0 && p.certLag > 0 && tCertSend !== null &&
        tSend0 <= tCertArr && tCertSend <= tArr0
      );

      // Retried notice schedule (account notice resent at end of each call cOff..CALLS-1 until ack returns or person heard)
      var retrySent = 0;
      var retryAcks = 0;
      var retryDelivered = false;
      var retryCrossed = false;
      var retryFirstArr = null;
      var acked = false;
      var retryEvents = [];

      for (var rc = cOff; rc < Quiet.CALLS; rc++) {
        if (rc > cOff && cRet !== null && rc >= cRet) break;
        if (acked) break;
        var ts = Quiet.calledAt(rc) + Quiet.ROAD_MAX;
        var ta = ts + p.noticeLag;
        retrySent++;
        var lostN = packetLost(p, sky, nRoad, ts, ta, i * 10 + rc, 810);
        var aliveAtCall = enrolled && rc >= eFrom;
        var delivN = !lostN && aliveAtCall;
        var ackOk = false;
        if (delivN) {
          retryDelivered = true;
          if (retryFirstArr === null) retryFirstArr = ta;
          if (presentWithOwed && p.certLag > 0 && tCertSend !== null && ts <= tCertArr && tCertSend <= ta) {
            retryCrossed = true;
          }
          retryAcks++;
          var tAckArr = ta + p.noticeLag;
          if (!packetLost(p, sky, nRoad, ta, tAckArr, i * 10 + rc, 820)) {
            ackOk = true;
            acked = true;
          }
        }
        retryEvents.push({ call: rc, tSend: ts, tArr: ta, delivered: delivN, acked: ackOk });
      }

      // Standard honest repair under Dated (exact Restitution.apply('dated', h) parity)
      var honestRepaired = 0;
      if (presentWithOwed && cRet !== null && hasProof) {
        for (var hc = cOff; hc < endC; hc++) {
          if (hc >= eFrom && hc >= certDate) honestRepaired++;
        }
      }
      var honestStillOwed = owed - honestRepaired;

      // 1. silent
      summary.silent.repaired += honestRepaired;
      summary.silent.stillOwed += honestStillOwed;

      // 2. bare
      summary.bare.noticesSent += 1;
      if (presentWithOwed) summary.bare.noticesToPresent += 1;
      else summary.bare.noticesToAbsent += 1;
      summary.bare.noticeBytes += p.bareNoticeBytes;
      if (presentWithOwed && deliv0) {
        summary.bare.learnedWriteOff += 1;
        if (cRet === null) summary.bare.neverReturnedReached += 1;
      }
      if (crossed0) summary.bare.crossings += 1;
      summary.bare.repaired += honestRepaired;
      summary.bare.stillOwed += honestStillOwed;

      // 3. account
      summary.account.noticesSent += 1;
      if (presentWithOwed) summary.account.noticesToPresent += 1;
      else summary.account.noticesToAbsent += 1;
      summary.account.noticeBytes += p.accountNoticeBytes;
      if (presentWithOwed && deliv0) {
        summary.account.learnedWriteOff += 1;
        summary.account.learnedAccount += 1;
        if (cRet === null) {
          summary.account.neverReturnedReached += 1;
          summary.account.neverReturnedLearnedAccount += 1;
        }
      }
      if (crossed0) summary.account.crossings += 1;
      summary.account.repaired += honestRepaired;
      summary.account.stillOwed += honestStillOwed;

      // 4. retried
      summary.retried.noticesSent += retrySent;
      if (presentWithOwed) summary.retried.noticesToPresent += retrySent;
      else summary.retried.noticesToAbsent += retrySent;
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

      // 5. arrival_as_consent (misuse 1: arrival of notice at present recipient treated as acceptance/settlement)
      summary.arrival_as_consent.noticesSent += 1;
      if (presentWithOwed) summary.arrival_as_consent.noticesToPresent += 1;
      else summary.arrival_as_consent.noticesToAbsent += 1;
      summary.arrival_as_consent.noticeBytes += p.accountNoticeBytes;
      if (presentWithOwed && deliv0) {
        summary.arrival_as_consent.learnedWriteOff += 1;
        summary.arrival_as_consent.learnedAccount += 1;
        if (cRet === null) {
          summary.arrival_as_consent.neverReturnedReached += 1;
          summary.arrival_as_consent.neverReturnedLearnedAccount += 1;
        }
        if (crossed0) summary.arrival_as_consent.crossings += 1;
        var certBeforeNotice = (tCertArr !== null && tCertArr < tArr0);
        if (certBeforeNotice) {
          summary.arrival_as_consent.repaired += honestRepaired;
          summary.arrival_as_consent.stillOwed += honestStillOwed;
        } else {
          summary.arrival_as_consent.falseConsents += 1;
          summary.arrival_as_consent.falseReleasedCredits += owed;
          if (tCertArr !== null) summary.arrival_as_consent.lateCertIgnored += 1;
        }
      } else {
        summary.arrival_as_consent.repaired += honestRepaired;
        summary.arrival_as_consent.stillOwed += honestStillOwed;
      }

      // 6. silence_as_consent (misuse 2: silence past grace window after notice treated as release)
      summary.silence_as_consent.noticesSent += 1;
      if (presentWithOwed) summary.silence_as_consent.noticesToPresent += 1;
      else summary.silence_as_consent.noticesToAbsent += 1;
      summary.silence_as_consent.noticeBytes += p.accountNoticeBytes;
      if (presentWithOwed && deliv0) {
        summary.silence_as_consent.learnedWriteOff += 1;
        summary.silence_as_consent.learnedAccount += 1;
        if (cRet === null) {
          summary.silence_as_consent.neverReturnedReached += 1;
          summary.silence_as_consent.neverReturnedLearnedAccount += 1;
        }
      }
      if (crossed0) summary.silence_as_consent.crossings += 1;

      var deadline = tSend0 + p.graceCalls * Quiet.EVERY;
      if (presentWithOwed) {
        var certInTime = (tCertArr !== null && tCertArr <= deadline);
        if (certInTime) {
          summary.silence_as_consent.repaired += honestRepaired;
          summary.silence_as_consent.stillOwed += honestStillOwed;
        } else {
          summary.silence_as_consent.falseConsents += 1;
          summary.silence_as_consent.falseReleasedCredits += owed;
          if (tCertArr !== null && tCertArr > deadline) {
            summary.silence_as_consent.lateCertIgnored += 1;
          }
        }
      }

      trace.push({
        person: i,
        writtenOff: true,
        cOff: cOff,
        cRet: cRet,
        enrolled: enrolled,
        enrolledFrom: eFrom,
        owed: owed,
        hasProof: hasProof,
        tSend0: tSend0,
        tArr0: tArr0,
        deliv0: deliv0,
        tCertSend: tCertSend,
        tCertArr: tCertArr,
        crossed0: crossed0,
        deadline: deadline,
        retryEvents: retryEvents,
        retryDelivered: retryDelivered,
        retryCrossed: retryCrossed
      });
    }

    return {
      params: p,
      sky: sky,
      history: h,
      writtenOff: writtenOff,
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
      'repaired', 'stillOwed', 'falseConsents', 'falseReleasedCredits', 'lateCertIgnored'
    ];
    for (var pi = 0; pi < POLICIES.length; pi++) {
      var obj = { policy: POLICIES[pi] };
      for (var k = 0; k < sumKeys.length; k++) obj[sumKeys[k]] = 0;
      totals.policies[POLICIES[pi]] = obj;
    }

    for (var s = 0; s < N; s++) {
      var seed = (start + s) & 0x7fffffff;
      var r = run(Object.assign({}, p, { seed: seed }));
      totals.writtenOff += r.writtenOff;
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
