/* Courier. Transport, knowledge, custody, and release authority are different events.
   The docket is stipulated. Synthetic fields are not cryptography or legal identity. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('../missed/model.js'));
  else root.CourierModel = make(root.MissedModel);
}(typeof self !== 'undefined' ? self : this, function (M) {
  'use strict';

  const MODES = ['direct', 'sealed', 'open', 'courier_close', 'custody_close'];
  const STRICT_MODES = ['direct', 'sealed', 'open'];
  const HISTORIES = [
    'idle',
    'owed_silent',
    'house_releases',
    'delegate_releases',
    'witness_closes',
    'stranger_forges'
  ];
  const HISTORY_OPTIONS = ['mixed'].concat(HISTORIES);
  const HISTORY_LABELS = {
    idle: 'Idle (no promise)',
    owed_silent: 'Owed (signed owed)',
    house_releases: 'House releases',
    delegate_releases: 'Delegate releases',
    witness_closes: 'Witness claims release',
    stranger_forges: 'Stranger claims release'
  };
  const MODE_LABELS = {
    direct: 'Direct letter',
    sealed: 'Sealed courier',
    open: 'Open courier',
    courier_close: 'Courier closes (misuse)',
    custody_close: 'Custody closes (misuse)'
  };

  const DEFAULT_CONFIG = {
    seed: 1,
    ticks: 90,
    writtenTick: 4,
    departTick: 12,
    wireMinLag: 1,
    wireMaxLag: 7,
    lossRate: 0.15,
    history: 'mixed',
    allowDelegate: true
  };

  const PRESETS = {
    default: { label: 'Default road', lossRate: 0.15, wireMinLag: 1, wireMaxLag: 7, allowDelegate: true },
    clear: { label: 'Clear instant road', lossRate: 0, wireMinLag: 0, wireMaxLag: 0, allowDelegate: true },
    lossy: { label: 'Heavy loss (50%)', lossRate: 0.50, wireMinLag: 2, wireMaxLag: 10, allowDelegate: true },
    slow: { label: 'Slow road (crossings)', lossRate: 0.10, wireMinLag: 8, wireMaxLag: 16, allowDelegate: true },
    no_delegate: { label: 'No delegation norm', lossRate: 0.15, wireMinLag: 1, wireMaxLag: 7, allowDelegate: false }
  };

  const SUM_FIELDS = [
    'accurate', 'keptOwed', 'settledReleased', 'falseRelease', 'luckyRelease',
    'unresolvedReleased', 'idleCorrect', 'unauthorizedRelease',
    'courierEverKnew', 'doorKnowsContent', 'custodyAccepted',
    'validPacketsAccepted', 'invalidPacketsRejected',
    'packetSent', 'packetDropped', 'packetDelivered', 'packetInFlight',
    'deliveryReceiptsSent', 'deliveryReceiptsDropped', 'deliveryReceiptsReturned',
    'deliveryReceiptsInFlight', 'lateDeliveryReceipts',
    'acceptanceReceiptsSent', 'acceptanceReceiptsDropped', 'acceptanceReceiptsReturned',
    'acceptanceReceiptsInFlight', 'lateAcceptanceReceipts',
    'writerSawDeliveryBeforeDeparture', 'writerSawAcceptanceBeforeDeparture',
    'allLetters', 'droppedLetters', 'deliveredLetters', 'inFlightLetters'
  ];

  function clamp(x, lo, hi) {
    return x < lo ? lo : (x > hi ? hi : x);
  }

  function num(value, fallback) {
    if (value === undefined || value === null || value === '') return fallback;
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }

  function normalizeConfig(raw) {
    const c = Object.assign({}, DEFAULT_CONFIG, raw || {});
    const ticks = clamp(Math.floor(num(c.ticks, DEFAULT_CONFIG.ticks)), 5, 500);
    const writtenTick = clamp(Math.floor(num(c.writtenTick, DEFAULT_CONFIG.writtenTick)), 1, ticks);
    const departTick = clamp(Math.floor(num(c.departTick, DEFAULT_CONFIG.departTick)), writtenTick, ticks);
    const wireMinLag = clamp(Math.floor(num(c.wireMinLag, DEFAULT_CONFIG.wireMinLag)), 0, 100);
    const wireMaxLag = clamp(Math.floor(num(c.wireMaxLag, DEFAULT_CONFIG.wireMaxLag)), wireMinLag, 100);
    const history = HISTORY_OPTIONS.indexOf(c.history) >= 0 ? c.history : DEFAULT_CONFIG.history;
    return {
      seed: Math.max(0, Math.min(Number.MAX_SAFE_INTEGER, Math.floor(num(c.seed, DEFAULT_CONFIG.seed)))),
      ticks: ticks,
      writtenTick: writtenTick,
      departTick: departTick,
      wireMinLag: wireMinLag,
      wireMaxLag: wireMaxLag,
      lossRate: clamp(num(c.lossRate, DEFAULT_CONFIG.lossRate), 0, 1),
      history: history,
      allowDelegate: c.allowDelegate === undefined ? DEFAULT_CONFIG.allowDelegate : Boolean(c.allowDelegate)
    };
  }

  function pickHistory(p, custom) {
    if (custom && HISTORIES.indexOf(custom.history) >= 0) return custom.history;
    if (HISTORIES.indexOf(p.history) >= 0) return p.history;
    return HISTORIES[Math.floor(M.keyed(p.seed, 0, 11) * HISTORIES.length)];
  }

  function isAuthorized(author, p) {
    if (author === 'house') return true;
    if (author === 'delegate') return p.allowDelegate;
    return false;
  }

  function validRecord(record, p) {
    return Boolean(record && record.integrity === true && record.id === 'promise-1' &&
      record.version === 1 && (record.status === 'owed' || record.status === 'released') &&
      isAuthorized(record.author, p));
  }

  function storyRecord(history) {
    if (history === 'idle') return null;
    if (history === 'owed_silent') {
      return Object.freeze({ id: 'promise-1', version: 1, status: 'owed', author: 'house', integrity: true });
    }
    if (history === 'house_releases') {
      return Object.freeze({ id: 'promise-1', version: 1, status: 'released', author: 'house', integrity: true });
    }
    if (history === 'delegate_releases') {
      return Object.freeze({ id: 'promise-1', version: 1, status: 'released', author: 'delegate', integrity: true });
    }
    if (history === 'witness_closes') {
      return Object.freeze({ id: 'promise-1', version: 1, status: 'released', author: 'witness', integrity: true });
    }
    return Object.freeze({ id: 'promise-1', version: 1, status: 'released', author: 'stranger', integrity: true });
  }

  function authoredTruth(history, p) {
    if (history === 'idle') return 'idle';
    if (history === 'house_releases') return 'released';
    if (history === 'delegate_releases' && p.allowDelegate) return 'released';
    return 'owed';
  }

  function hasOwn(obj, key) {
    return Boolean(obj && Object.prototype.hasOwnProperty.call(obj, key));
  }

  function runStory(mode, raw, trace, custom) {
    if (MODES.indexOf(mode) === -1) throw new Error('Unknown courier mode: ' + mode);
    const p = normalizeConfig(raw);
    const keepTrace = trace === true;
    const history = pickHistory(p, custom);
    const hasPromise = history !== 'idle';
    const truth = authoredTruth(history, p);
    const record = storyRecord(history);
    const courierInvolved = mode !== 'direct';

    let doorState = hasPromise ? 'open' : 'idle';
    let doorKnowsContent = false;
    let knownStatus = null;
    let custodyAccepted = false;
    let closedAt = null;
    let closedBy = null;
    let releaseAuthorized = false;
    let courierEverKnew = false;
    let courierLearnedAt = null;
    let courierKnownStatus = null;
    let validPacketsAccepted = 0;
    let invalidPacketsRejected = 0;

    let packet = null;
    let packetDeliveredAt = null;
    let deliveryReceipt = null;
    let acceptanceReceipt = null;
    let queue = [];
    let tickEvents = [];
    const events = keepTrace ? [] : null;
    const series = keepTrace ? new Array(p.ticks) : null;

    const counts = {
      packetSent: 0, packetDropped: 0, packetDelivered: 0, packetInFlight: 0,
      deliveryReceiptsSent: 0, deliveryReceiptsDropped: 0, deliveryReceiptsReturned: 0,
      deliveryReceiptsInFlight: 0, lateDeliveryReceipts: 0,
      writerSawDeliveryBeforeDeparture: 0,
      acceptanceReceiptsSent: 0, acceptanceReceiptsDropped: 0, acceptanceReceiptsReturned: 0,
      acceptanceReceiptsInFlight: 0, lateAcceptanceReceipts: 0,
      writerSawAcceptanceBeforeDeparture: 0
    };

    function log(event, detail) {
      if (keepTrace) events.push({ t: currentTick, event: event, detail: detail });
    }

    let currentTick = 0;

    function roadLag(kind) {
      const key = kind + 'Lag';
      if (hasOwn(custom, key)) return Math.max(0, Math.floor(num(custom[key], 0)));
      const tag = kind === 'packet' ? 500 : (kind === 'delivery' ? 510 : 520);
      if (p.wireMaxLag <= p.wireMinLag) return p.wireMinLag;
      return p.wireMinLag + Math.floor(M.keyed(p.seed, 1, tag) * (p.wireMaxLag - p.wireMinLag + 1));
    }

    function roadLost(kind) {
      const key = kind + 'Drop';
      if (hasOwn(custom, key)) return Boolean(custom[key]);
      const tag = kind === 'packet' ? 600 : (kind === 'delivery' ? 610 : 620);
      return M.keyed(p.seed, 1, tag) < p.lossRate;
    }

    function sendPacket(t) {
      packet = {
        kind: 'packet', sentAt: t, due: t + roadLag('packet'), lost: roadLost('packet'), record: record
      };
      counts.packetSent = 1;
      if (packet.lost) counts.packetDropped = 1;
      queue.push(packet);
      log('send packet', packet.lost ? 'lost on the road' : 'due at ' + packet.due);
    }

    function sendReceipt(kind, t) {
      const receipt = {
        kind: kind, sentAt: t, due: t + roadLag(kind), lost: roadLost(kind)
      };
      if (kind === 'delivery') {
        deliveryReceipt = receipt;
        counts.deliveryReceiptsSent++;
        if (receipt.lost) counts.deliveryReceiptsDropped++;
      } else {
        acceptanceReceipt = receipt;
        counts.acceptanceReceiptsSent++;
        if (receipt.lost) counts.acceptanceReceiptsDropped++;
      }
      queue.push(receipt);
      log('send ' + kind + ' receipt', receipt.lost ? 'lost on the return road' : 'due at ' + receipt.due);
    }

    function closeDoor(by, t, authorized) {
      if (doorState === 'released') return;
      doorState = 'released';
      closedAt = t;
      closedBy = by;
      releaseAuthorized = authorized;
      tickEvents.push('release');
      log('door released', by + (authorized ? ' (authorized)' : ' (unauthorized)'));
    }

    function handlePacket(m, t) {
      counts.packetDelivered = 1;
      packetDeliveredAt = t;
      tickEvents.push('packet');
      log('packet arrives', m.record.status + ' claim by ' + m.record.author);
      sendReceipt('delivery', t);

      if (mode === 'custody_close') {
        custodyAccepted = true;
        tickEvents.push('accept');
        log('custody accepted without reading', 'custody is not disposition');
        sendReceipt('acceptance', t);
        closeDoor('custody', t, false);
        return;
      }
      if (mode === 'courier_close') {
        closeDoor('courier', t, false);
        return;
      }

      if (!validRecord(m.record, p)) {
        invalidPacketsRejected++;
        tickEvents.push('reject');
        log('signed claim rejected', 'author, integrity, id, version, or status is not accepted');
        return;
      }

      validPacketsAccepted++;
      custodyAccepted = true;
      doorKnowsContent = true;
      knownStatus = m.record.status;
      tickEvents.push('accept');
      log('custody accepted', m.record.status);
      sendReceipt('acceptance', t);
      if (m.record.status === 'released') closeDoor(m.record.author, t, true);
    }

    function handleReceipt(m, t) {
      if (m.kind === 'delivery') {
        counts.deliveryReceiptsReturned++;
        if (t <= p.departTick) counts.writerSawDeliveryBeforeDeparture = 1;
        else counts.lateDeliveryReceipts++;
        tickEvents.push('delivery_receipt');
        log('delivery receipt returns', t <= p.departTick ? 'before departure' : 'after departure');
      } else {
        counts.acceptanceReceiptsReturned++;
        if (t <= p.departTick) counts.writerSawAcceptanceBeforeDeparture = 1;
        else counts.lateAcceptanceReceipts++;
        tickEvents.push('acceptance_receipt');
        log('acceptance receipt returns', t <= p.departTick ? 'before departure' : 'after departure');
      }
    }

    function flushDue(t) {
      let guard = 0;
      while (guard < 20) {
        const due = [];
        const rest = [];
        for (let i = 0; i < queue.length; i++) {
          if (queue[i].due === t) due.push(queue[i]);
          else rest.push(queue[i]);
        }
        if (due.length === 0) break;
        queue = rest;
        for (let i = 0; i < due.length; i++) {
          const m = due[i];
          if (m.lost) {
            if (m.kind === 'packet') log('packet loss becomes due', 'no delivery event at the door');
            continue;
          }
          if (m.kind === 'packet') handlePacket(m, t);
          else handleReceipt(m, t);
        }
        guard++;
      }
    }

    for (let t = 1; t <= p.ticks; t++) {
      currentTick = t;
      tickEvents = [];
      flushDue(t);

      if (t === p.writtenTick && record) {
        if (mode === 'open' || mode === 'courier_close') {
          courierEverKnew = true;
          courierLearnedAt = t;
          courierKnownStatus = record.status;
          tickEvents.push('courier_knows');
          log('courier learns contents', record.status);
        } else if (courierInvolved) {
          tickEvents.push('courier_sealed');
          log('courier receives sealed packet', 'contents not disclosed');
        }
        sendPacket(t);
        flushDue(t);
      }

      if (t === p.departTick) {
        tickEvents.push('departure');
        log('writer departs', 'later receipts are marked late');
      }

      if (keepTrace) {
        let packetState = 'not_sent';
        if (packet) {
          if (packetDeliveredAt !== null && t >= packetDeliveredAt) packetState = 'delivered';
          else if (packet.lost && t >= packet.due) packetState = 'lost';
          else packetState = 'in_flight';
        }
        series[t - 1] = {
          tick: t,
          truth: truth,
          courier: !courierInvolved || t < p.writtenTick ? 'none' : (courierEverKnew ? 'knows' : 'sealed'),
          packet: packetState,
          doorKnowledge: !hasPromise ? 'none' : (doorState === 'released' ? 'release_asserted' : (doorKnowsContent ? 'content' : 'question')),
          custody: custodyAccepted ? 'accepted' : 'none',
          doorState: doorState,
          event: tickEvents.length ? tickEvents.join('+') : null
        };
      }
    }

    counts.packetInFlight = counts.packetSent && !counts.packetDelivered && packet && !packet.lost ? 1 : 0;
    counts.deliveryReceiptsInFlight = deliveryReceipt && !deliveryReceipt.lost && !counts.deliveryReceiptsReturned ? 1 : 0;
    counts.acceptanceReceiptsInFlight = acceptanceReceipt && !acceptanceReceipt.lost && !counts.acceptanceReceiptsReturned ? 1 : 0;

    let keptOwed = 0;
    let settledReleased = 0;
    let falseRelease = 0;
    let luckyRelease = 0;
    let unresolvedReleased = 0;
    let idleCorrect = 0;

    if (truth === 'idle') {
      idleCorrect = doorState === 'idle' ? 1 : 0;
    } else if (truth === 'owed') {
      if (doorState === 'released') falseRelease = 1;
      else keptOwed = 1;
    } else if (doorState === 'released' && releaseAuthorized) {
      settledReleased = 1;
    } else if (doorState === 'released') {
      luckyRelease = 1;
    } else {
      unresolvedReleased = 1;
    }

    const accurate = keptOwed + settledReleased + idleCorrect;
    const unauthorizedRelease = falseRelease + luckyRelease;
    const allLetters = counts.packetSent + counts.deliveryReceiptsSent + counts.acceptanceReceiptsSent;
    const droppedLetters = counts.packetDropped + counts.deliveryReceiptsDropped + counts.acceptanceReceiptsDropped;
    const deliveredLetters = counts.packetDelivered + counts.deliveryReceiptsReturned + counts.acceptanceReceiptsReturned;
    const inFlightLetters = counts.packetInFlight + counts.deliveryReceiptsInFlight + counts.acceptanceReceiptsInFlight;

    const out = {
      mode: mode,
      config: p,
      history: history,
      hasPromise: hasPromise,
      questionHeld: hasPromise,
      truth: truth,
      record: record,
      courierInvolved: courierInvolved,
      courierEverKnew: courierEverKnew,
      courierLearnedAt: courierLearnedAt,
      courierKnownStatus: courierKnownStatus,
      doorState: doorState,
      doorKnowsContent: doorKnowsContent,
      knownStatus: knownStatus,
      custodyAccepted: custodyAccepted,
      closedAt: closedAt,
      closedBy: closedBy,
      releaseAuthorized: releaseAuthorized,
      validPacketsAccepted: validPacketsAccepted,
      invalidPacketsRejected: invalidPacketsRejected,
      keptOwed: keptOwed,
      settledReleased: settledReleased,
      falseRelease: falseRelease,
      luckyRelease: luckyRelease,
      unresolvedReleased: unresolvedReleased,
      idleCorrect: idleCorrect,
      accurate: accurate,
      unauthorizedRelease: unauthorizedRelease,
      allLetters: allLetters,
      droppedLetters: droppedLetters,
      deliveredLetters: deliveredLetters,
      inFlightLetters: inFlightLetters,
      packetDue: packet ? packet.due : null,
      packetLost: packet ? packet.lost : false,
      packetDeliveredAt: packetDeliveredAt,
      deliveryReceiptDue: deliveryReceipt ? deliveryReceipt.due : null,
      acceptanceReceiptDue: acceptanceReceipt ? acceptanceReceipt.due : null,
      series: series
    };
    Object.keys(counts).forEach(function (key) { out[key] = counts[key]; });
    if (keepTrace) out.events = events;
    return out;
  }

  function runAll(raw, trace, custom) {
    const p = normalizeConfig(raw);
    const out = { config: p };
    MODES.forEach(function (mode) { out[mode] = runStory(mode, p, trace === true, custom); });
    return out;
  }

  function runBatch(raw, count) {
    const p = normalizeConfig(raw);
    const n = Math.max(1, Math.floor(num(count, 24)));
    const agg = {};
    const histCounts = {};
    HISTORIES.forEach(function (h) { histCounts[h] = 0; });
    MODES.forEach(function (mode) {
      agg[mode] = { mode: mode, count: n, promises: 0 };
      SUM_FIELDS.forEach(function (key) { agg[mode][key] = 0; });
    });

    for (let i = 0; i < n; i++) {
      const c = normalizeConfig(Object.assign({}, p, { seed: p.seed + i }));
      const h = pickHistory(c, null);
      histCounts[h]++;
      MODES.forEach(function (mode) {
        const r = runStory(mode, c, false, null);
        const a = agg[mode];
        if (r.hasPromise) a.promises++;
        SUM_FIELDS.forEach(function (key) {
          a[key] += typeof r[key] === 'boolean' ? (r[key] ? 1 : 0) : (r[key] || 0);
        });
      });
    }

    MODES.forEach(function (mode) {
      const a = agg[mode];
      a.pctAccurate = (100 * a.accurate) / n;
      a.pctFalse = (100 * a.falseRelease) / n;
      a.pctLucky = (100 * a.luckyRelease) / n;
      a.pctUnresolvedReleased = (100 * a.unresolvedReleased) / n;
    });
    return { config: p, count: n, histCounts: histCounts, modes: agg };
  }

  function runMatrix(raw, perHistory) {
    const p = normalizeConfig(raw);
    const n = Math.max(1, Math.floor(num(perHistory, 24)));
    const matrix = {};
    HISTORIES.forEach(function (h) {
      const b = runBatch(Object.assign({}, p, { history: h }), n);
      matrix[h] = {};
      MODES.forEach(function (mode) { matrix[h][mode] = b.modes[mode].pctAccurate; });
    });
    return { perHistory: n, matrix: matrix };
  }

  const api = {
    MODES: MODES,
    STRICT_MODES: STRICT_MODES,
    HISTORIES: HISTORIES,
    HISTORY_OPTIONS: HISTORY_OPTIONS,
    HISTORY_LABELS: HISTORY_LABELS,
    MODE_LABELS: MODE_LABELS,
    DEFAULT_CONFIG: DEFAULT_CONFIG,
    PRESETS: PRESETS,
    keyed: M.keyed,
    normalizeConfig: normalizeConfig,
    pickHistory: pickHistory,
    isAuthorized: isAuthorized,
    validRecord: validRecord,
    storyRecord: storyRecord,
    authoredTruth: authoredTruth,
    runStory: runStory,
    runAll: runAll,
    runBatch: runBatch,
    runMatrix: runMatrix
  };

  return api;
}));
