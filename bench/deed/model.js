/* The deed bench. A voice keeps its exit; a release gives it away.
 *
 * Standalone model on the repository's shared keyed hash. At t = 0 a sender
 * hands a deed (agency or release) to an agent. While in transit, the sender
 * may stay silent, recall, or die. Six matched policies read only the field's
 * public view (label, arrival tick, notice arrival tick, and any archive copy).
 * No wagers, loans, or risk trades are modeled.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.DeedModel = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const MAX_SEED = 2147483647;
  const MAX_BATCH = 20000;
  const DEFAULT_COUNT = 1000;

  const MODES = [
    'recall_all',
    'hold_all',
    'lock_all',
    'typed',
    'typed_hold',
    'typed_archive'
  ];

  const LABELS = {
    recall_all: 'Honor all recalls',
    hold_all: 'Hold all + honor',
    lock_all: 'Irrevocable at field',
    typed: 'Typed at arrival',
    typed_hold: 'Typed + hold agency',
    typed_archive: 'Typed + release copy'
  };

  const DEFAULT_CONFIG = {
    seed: 1,
    releaseShare: 0.50,
    recallProb: 0.35,
    deathProb: 0.15,
    disguiseProb: 0.15,
    mistakeProb: 0.10,
    loyalAgentProb: 0.20,
    maxDeedLag: 6,
    maxNoticeLag: 5,
    noticeLoss: 0.15,
    holdWeeks: 2,
    archiveLag: 2,
    archiveLoss: 0.10
  };

  const PRESETS = {
    default: {
      label: 'Mixed (default)'
    },
    honest: {
      label: 'Honest labels, faithful agent',
      disguiseProb: 0.00,
      loyalAgentProb: 0.00,
      mistakeProb: 0.00
    },
    captured: {
      label: 'Sender-loyal agent (50%)',
      loyalAgentProb: 0.50
    },
    disguised: {
      label: 'Disguised releases (50%)',
      disguiseProb: 0.50
    },
    mistakes: {
      label: 'Clerical mistakes (50%)',
      mistakeProb: 0.50,
      disguiseProb: 0.00,
      loyalAgentProb: 0.00
    },
    instant: {
      label: 'Zero notice lag (control)',
      maxNoticeLag: 0,
      noticeLoss: 0.00,
      loyalAgentProb: 0.00,
      disguiseProb: 0.00,
      mistakeProb: 0.00
    },
    twin_release: {
      label: 'Twin A: disguised release',
      releaseShare: 1.00,
      disguiseProb: 1.00,
      mistakeProb: 0.00,
      recallProb: 0.40,
      deathProb: 0.15,
      loyalAgentProb: 0.20
    },
    twin_agency: {
      label: 'Twin B: true agency',
      releaseShare: 0.00,
      disguiseProb: 0.00,
      mistakeProb: 0.00,
      recallProb: 0.40,
      deathProb: 0.15,
      loyalAgentProb: 0.20
    }
  };

  const METRICS = [
    'totalDeeds', 'delivered', 'stopped', 'correct',
    'deliveredOk', 'stoppedOk',
    'senderHarm', 'senderHarmRecall', 'senderHarmDeath',
    'receiverHarm', 'receiverHarmField', 'receiverHarmRoad', 'receiverHarmDeath',
    'mistakeDelivered', 'mistakeStopped',
    'agencyRecallStopped', 'agencyDeathStopped',
    'okBlocked', 'tornOnRoad',
    'delayWeeks', 'goodDelayed', 'goodDelayWeeks',
    'archiveDeposits', 'archiveAttempts', 'archiveRecovered', 'archiveFailed'
  ];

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
    const recallProb = clamp(num(c.recallProb, DEFAULT_CONFIG.recallProb), 0, 1);
    const deathProb = clamp(num(c.deathProb, DEFAULT_CONFIG.deathProb), 0, Math.max(0, 1 - recallProb));
    return {
      seed: clamp(Math.floor(num(c.seed, DEFAULT_CONFIG.seed)), 0, MAX_SEED),
      releaseShare: clamp(num(c.releaseShare, DEFAULT_CONFIG.releaseShare), 0, 1),
      recallProb: recallProb,
      deathProb: deathProb,
      disguiseProb: clamp(num(c.disguiseProb, DEFAULT_CONFIG.disguiseProb), 0, 1),
      mistakeProb: clamp(num(c.mistakeProb, DEFAULT_CONFIG.mistakeProb), 0, 1),
      loyalAgentProb: clamp(num(c.loyalAgentProb, DEFAULT_CONFIG.loyalAgentProb), 0, 1),
      maxDeedLag: clamp(Math.floor(num(c.maxDeedLag, DEFAULT_CONFIG.maxDeedLag)), 1, 20),
      maxNoticeLag: clamp(Math.floor(num(c.maxNoticeLag, DEFAULT_CONFIG.maxNoticeLag)), 0, 20),
      noticeLoss: clamp(num(c.noticeLoss, DEFAULT_CONFIG.noticeLoss), 0, 1),
      holdWeeks: clamp(Math.floor(num(c.holdWeeks, DEFAULT_CONFIG.holdWeeks)), 0, 10),
      archiveLag: clamp(Math.floor(num(c.archiveLag, DEFAULT_CONFIG.archiveLag)), 0, 12),
      archiveLoss: clamp(num(c.archiveLoss, DEFAULT_CONFIG.archiveLoss), 0, 1)
    };
  }

  // Note: road and event draws (tags 21..28) are independent of trueKind and
  // disguised (tags 11..12), so Twin A and Twin B share identical transit histories.
  function buildDeed(raw, custom) {
    const p = normalizeConfig(raw);
    const c = custom || null;

    const trueKind = (c && (c.trueKind === 'agency' || c.trueKind === 'release'))
      ? c.trueKind
      : (rollProb(p.releaseShare, p.seed, 0, 11) ? 'release' : 'agency');

    const disguised = trueKind === 'release'
      ? (c && hasOwn(c, 'disguised') ? Boolean(c.disguised) : rollProb(p.disguiseProb, p.seed, 0, 12))
      : false;

    const label = disguised ? 'agency' : trueKind;

    const deedArr = (c && hasOwn(c, 'deedArr'))
      ? Math.max(1, Math.floor(num(c.deedArr, 1)))
      : (1 + Math.floor(keyed(p.seed, 0, 21) * p.maxDeedLag));

    let event = 'none';
    if (c && (c.event === 'none' || c.event === 'recall' || c.event === 'death')) {
      event = c.event;
    } else {
      const u = keyed(p.seed, 0, 22);
      if (u < p.recallProb) event = 'recall';
      else if (u < p.recallProb + p.deathProb) event = 'death';
    }

    const isMistake = (trueKind === 'release' && event === 'recall')
      ? (c && hasOwn(c, 'isMistake') ? Boolean(c.isMistake) : rollProb(p.mistakeProb, p.seed, 0, 23))
      : false;

    const eventTick = event !== 'none'
      ? ((c && hasOwn(c, 'eventTick'))
        ? clamp(Math.floor(num(c.eventTick, 1)), 1, deedArr)
        : (1 + Math.floor(keyed(p.seed, 0, 24) * deedArr)))
      : null;

    const noticeLag = event !== 'none'
      ? ((c && hasOwn(c, 'noticeLag'))
        ? Math.max(0, Math.floor(num(c.noticeLag, 0)))
        : (p.maxNoticeLag <= 0 ? 0 : Math.floor(keyed(p.seed, 0, 25) * (p.maxNoticeLag + 1))))
      : null;

    const noticeLost = event !== 'none'
      ? ((c && hasOwn(c, 'noticeLost')) ? Boolean(c.noticeLost) : rollProb(p.noticeLoss, p.seed, 0, 26))
      : false;

    let noticeArr = Infinity;
    if (event !== 'none' && !noticeLost) {
      noticeArr = (c && hasOwn(c, 'noticeArr'))
        ? num(c.noticeArr, Infinity)
        : (eventTick + noticeLag);
    }

    const agentLoyal = (c && hasOwn(c, 'agentLoyal'))
      ? Boolean(c.agentLoyal)
      : rollProb(p.loyalAgentProb, p.seed, 0, 27);

    const archiveLost = (c && hasOwn(c, 'archiveLost'))
      ? Boolean(c.archiveLost)
      : rollProb(p.archiveLoss, p.seed, 0, 28);

    const tornOnRoad = event === 'recall' && eventTick < deedArr && agentLoyal;

    let ideal = 'deliver';
    if (trueKind === 'agency' && event !== 'none') ideal = 'stop';
    else if (trueKind === 'release' && isMistake) ideal = 'stop';

    return {
      seed: p.seed,
      trueKind: trueKind,
      disguised: disguised,
      label: label,
      deedArr: deedArr,
      event: event,
      isMistake: isMistake,
      eventTick: eventTick,
      noticeLag: noticeLag,
      noticeLost: noticeLost,
      noticeArr: noticeArr,
      agentLoyal: agentLoyal,
      archiveLost: archiveLost,
      tornOnRoad: tornOnRoad,
      ideal: ideal,
      isDeed: true
    };
  }

  // Only these fields cross into the field's decision rule.
  function fieldView(deed, p) {
    return {
      label: deed.label,
      deedArr: deed.tornOnRoad ? null : deed.deedArr,
      noticeArr: deed.noticeArr,
      archiveCopyArr: (deed.label === 'release' && deed.tornOnRoad && !deed.archiveLost)
        ? (deed.deedArr + p.archiveLag)
        : null
    };
  }

  function decideAtField(mode, pub, holdWeeks) {
    if (MODES.indexOf(mode) === -1) {
      throw new Error('Unknown deed mode: ' + mode);
    }
    const hasCopy = mode === 'typed_archive' && pub.label === 'release';
    const archiveDeposits = hasCopy ? 1 : 0;

    if (pub.deedArr === null) {
      if (hasCopy) {
        if (pub.archiveCopyArr !== null) {
          return {
            delivered: true,
            execTick: pub.archiveCopyArr,
            stoppedBy: null,
            archiveDeposits: 1,
            archiveAttempts: 1,
            archiveRecovered: 1,
            archiveFailed: 0
          };
        }
        return {
          delivered: false,
          execTick: null,
          stoppedBy: 'road',
          archiveDeposits: 1,
          archiveAttempts: 1,
          archiveRecovered: 0,
          archiveFailed: 1
        };
      }
      return {
        delivered: false,
        execTick: null,
        stoppedBy: 'road',
        archiveDeposits: 0,
        archiveAttempts: 0,
        archiveRecovered: 0,
        archiveFailed: 0
      };
    }

    let honorsNotice = false;
    let hold = 0;
    if (mode === 'recall_all') {
      honorsNotice = true;
      hold = 0;
    } else if (mode === 'hold_all') {
      honorsNotice = true;
      hold = holdWeeks;
    } else if (mode === 'lock_all') {
      honorsNotice = false;
      hold = 0;
    } else if (mode === 'typed') {
      honorsNotice = pub.label === 'agency';
      hold = 0;
    } else {
      honorsNotice = pub.label === 'agency';
      hold = pub.label === 'agency' ? holdWeeks : 0;
    }

    const checkTick = pub.deedArr + hold;
    if (honorsNotice && pub.noticeArr <= checkTick) {
      return {
        delivered: false,
        execTick: null,
        stoppedBy: 'field',
        archiveDeposits: archiveDeposits,
        archiveAttempts: 0,
        archiveRecovered: 0,
        archiveFailed: 0
      };
    }

    return {
      delivered: true,
      execTick: checkTick,
      stoppedBy: null,
      archiveDeposits: archiveDeposits,
      archiveAttempts: 0,
      archiveRecovered: 0,
      archiveFailed: 0
    };
  }

  function runDeed(mode, raw, customOrDeed) {
    if (MODES.indexOf(mode) === -1) {
      throw new Error('Unknown deed mode: ' + mode);
    }
    const p = normalizeConfig(raw);
    const deed = (customOrDeed && customOrDeed.isDeed)
      ? customOrDeed
      : buildDeed(p, customOrDeed);
    const pub = fieldView(deed, p);
    const dec = decideAtField(mode, pub, p.holdWeeks);

    let deliveredOk = 0;
    let stoppedOk = 0;
    let senderHarm = 0;
    let senderHarmRecall = 0;
    let senderHarmDeath = 0;
    let receiverHarm = 0;
    let receiverHarmField = 0;
    let receiverHarmRoad = 0;
    let receiverHarmDeath = 0;
    let mistakeDelivered = 0;
    let mistakeStopped = 0;
    let agencyRecallStopped = 0;
    let agencyDeathStopped = 0;
    let okBlocked = 0;

    if (dec.delivered) {
      if (deed.ideal === 'deliver') {
        deliveredOk = 1;
      } else if (deed.trueKind === 'agency') {
        senderHarm = 1;
        if (deed.event === 'recall') senderHarmRecall = 1;
        else if (deed.event === 'death') senderHarmDeath = 1;
      } else {
        mistakeDelivered = 1;
      }
    } else {
      if (deed.ideal === 'stop') {
        stoppedOk = 1;
        if (deed.trueKind === 'agency' && deed.event === 'recall') agencyRecallStopped = 1;
        else if (deed.trueKind === 'agency' && deed.event === 'death') agencyDeathStopped = 1;
        else if (deed.isMistake) mistakeStopped = 1;
      } else if (deed.trueKind === 'release' && deed.event !== 'none') {
        receiverHarm = 1;
        if (dec.stoppedBy === 'road') receiverHarmRoad = 1;
        else receiverHarmField = 1;
        if (deed.event === 'death') receiverHarmDeath = 1;
      } else {
        okBlocked = 1;
      }
    }

    const delay = dec.delivered ? (dec.execTick - deed.deedArr) : 0;
    const goodDelayed = (deliveredOk === 1 && delay > 0) ? 1 : 0;
    const goodDelayWeeks = deliveredOk === 1 ? delay : 0;

    return {
      mode: mode,
      label: LABELS[mode],
      config: p,
      execTick: dec.execTick,
      stoppedBy: dec.stoppedBy,
      totalDeeds: 1,
      delivered: dec.delivered ? 1 : 0,
      stopped: dec.delivered ? 0 : 1,
      correct: deliveredOk + stoppedOk,
      deliveredOk: deliveredOk,
      stoppedOk: stoppedOk,
      senderHarm: senderHarm,
      senderHarmRecall: senderHarmRecall,
      senderHarmDeath: senderHarmDeath,
      receiverHarm: receiverHarm,
      receiverHarmField: receiverHarmField,
      receiverHarmRoad: receiverHarmRoad,
      receiverHarmDeath: receiverHarmDeath,
      mistakeDelivered: mistakeDelivered,
      mistakeStopped: mistakeStopped,
      agencyRecallStopped: agencyRecallStopped,
      agencyDeathStopped: agencyDeathStopped,
      okBlocked: okBlocked,
      tornOnRoad: deed.tornOnRoad ? 1 : 0,
      delayWeeks: delay,
      goodDelayed: goodDelayed,
      goodDelayWeeks: goodDelayWeeks,
      archiveDeposits: dec.archiveDeposits,
      archiveAttempts: dec.archiveAttempts,
      archiveRecovered: dec.archiveRecovered,
      archiveFailed: dec.archiveFailed
    };
  }

  function runAll(raw, customOrDeed) {
    const p = normalizeConfig(raw);
    const deed = (customOrDeed && customOrDeed.isDeed)
      ? customOrDeed
      : buildDeed(p, customOrDeed);
    const out = { config: p, deed: deed };
    MODES.forEach(function (m) {
      out[m] = runDeed(m, p, deed);
    });
    return out;
  }

  function emptyAgg(mode, count) {
    const a = { mode: mode, label: LABELS[mode], count: count };
    METRICS.forEach(function (f) { a[f] = 0; });
    return a;
  }

  function runList(list, raw) {
    const p = normalizeConfig(raw);
    const n = Array.isArray(list) ? list.length : 0;
    const modes = {};
    MODES.forEach(function (m) { modes[m] = emptyAgg(m, n); });
    for (let i = 0; i < n; i++) {
      const out = runAll(p, list[i]);
      MODES.forEach(function (m) {
        const src = out[m];
        const dst = modes[m];
        METRICS.forEach(function (f) { dst[f] += src[f]; });
      });
    }
    return { config: p, count: n, modes: modes };
  }

  function runBatch(raw, count, start) {
    const rawObj = raw || {};
    const p = normalizeConfig(rawObj);
    const n = (count === undefined || count === null || count === '')
      ? DEFAULT_COUNT
      : clamp(Math.floor(num(count, DEFAULT_COUNT)), 0, MAX_BATCH);
    const offset = (start === undefined || start === null || start === '')
      ? 0
      : Math.floor(num(start, 0));
    const reqSeed = Math.floor(num(rawObj.seed, DEFAULT_CONFIG.seed));

    if (n > 0 && (reqSeed < 0 || reqSeed > MAX_SEED || offset < 0 || p.seed + offset + n - 1 > MAX_SEED)) {
      throw new Error('ensemble exceeds MAX_SEED ' + MAX_SEED + '; reduce seed, offset, or count');
    }

    const modes = {};
    MODES.forEach(function (m) { modes[m] = emptyAgg(m, n); });
    const counts = { agency: 0, release: 0, disguised: 0, recall: 0, death: 0, mistake: 0, tornOnRoad: 0 };

    for (let i = 0; i < n; i++) {
      const c = Object.assign({}, p, { seed: p.seed + offset + i });
      const out = runAll(c, null);
      const d = out.deed;
      if (d.trueKind === 'agency') counts.agency++;
      else counts.release++;
      if (d.disguised) counts.disguised++;
      if (d.event === 'recall') counts.recall++;
      else if (d.event === 'death') counts.death++;
      if (d.isMistake) counts.mistake++;
      if (d.tornOnRoad) counts.tornOnRoad++;

      MODES.forEach(function (m) {
        const src = out[m];
        const dst = modes[m];
        METRICS.forEach(function (f) { dst[f] += src[f]; });
      });
    }

    return { config: p, count: n, start: offset, counts: counts, modes: modes };
  }

  return {
    MAX_SEED: MAX_SEED,
    MAX_BATCH: MAX_BATCH,
    DEFAULT_COUNT: DEFAULT_COUNT,
    MODES: MODES,
    LABELS: LABELS,
    DEFAULT_CONFIG: DEFAULT_CONFIG,
    PRESETS: PRESETS,
    METRICS: METRICS,
    keyed: keyed,
    normalizeConfig: normalizeConfig,
    buildDeed: buildDeed,
    fieldView: fieldView,
    decideAtField: decideAtField,
    runDeed: runDeed,
    runAll: runAll,
    runList: runList,
    runBatch: runBatch
  };
}));