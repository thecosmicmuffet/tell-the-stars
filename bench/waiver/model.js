/* The waiver bench. A mistake may ask; it may not take back.
 *
 * Deed supplies the deed, road, notice, label, and archive physics. This wrapper
 * adds a receiver's answer to a sender's allegation of mistake. Mutual policies
 * reverse a release only when the receiver's consent arrives inside the decision
 * window. Sender and silence policies are explicit misuse controls. Witness policies
 * countersign the deed type at handoff, not its private purpose. Hesitation policies
 * add a receiver-controlled delay after the agreed waiver window.
 *
 * No wagers, loans, restoration payments, or real-world legal rules are modeled.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('../deed/model.js'));
  } else {
    root.WaiverModel = factory(root.DeedModel);
  }
}(typeof self !== 'undefined' ? self : this, function (Deed) {
  'use strict';

  if (!Deed || typeof Deed.buildDeed !== 'function' ||
      typeof Deed.decideAtField !== 'function') {
    throw new Error('Waiver requires DeedModel');
  }

  const MAX_SEED = Deed.MAX_SEED;
  const MAX_BATCH = Deed.MAX_BATCH;
  const DEFAULT_COUNT = Deed.DEFAULT_COUNT;

  const POLICIES = [
    'release_copy',
    'sender_waiver',
    'mutual_waiver',
    'silence_waiver',
    'witness_mutual',
    'hesitant_mutual',
    'witness_hesitant'
  ];

  const LABELS = {
    release_copy: 'Release copy only (Deed baseline)',
    sender_waiver: 'Sender allegation revokes (misuse)',
    mutual_waiver: 'Mutual waiver',
    silence_waiver: 'Silence as consent (misuse)',
    witness_mutual: 'Witness + mutual waiver',
    hesitant_mutual: 'Mutual + receiver hesitation',
    witness_hesitant: 'Witness + mutual + hesitation'
  };

  const DEFAULT_CONFIG = Object.assign({}, Deed.DEFAULT_CONFIG, {
    consentProb: 0.55,
    refusalProb: 0.25,
    responseLoss: 0.15,
    maxResponseLag: 3,
    waiverWindow: 2,
    hesitationWeeks: 2
  });

  const PRESETS = {
    default: { label: 'Mixed (default)' },
    honest_labels: { label: 'Honest labels', disguiseProb: 0 },
    genuine_mistakes: {
      label: 'Every recall alleges a real clerical mistake',
      mistakeProb: 1,
      disguiseProb: 0,
      loyalAgentProb: 0
    },
    regret_only: { label: 'No clerical mistakes', mistakeProb: 0 },
    disguised: { label: 'Disguised releases (50%)', disguiseProb: 0.50 },
    captured: { label: 'Sender-loyal agent (50%)', loyalAgentProb: 0.50 },
    willing: {
      label: 'Willing, immediate, reliable answers',
      consentProb: 1,
      refusalProb: 0,
      responseLoss: 0,
      maxResponseLag: 0
    },
    silent: {
      label: 'Silent receivers',
      consentProb: 0,
      refusalProb: 0
    },
    refusing: {
      label: 'Refusing, immediate, reliable answers',
      consentProb: 0,
      refusalProb: 1,
      responseLoss: 0,
      maxResponseLag: 0
    },
    no_hesitation: { label: 'No added hesitation', hesitationWeeks: 0 },
    long_hesitation: { label: 'Four added weeks of hesitation', hesitationWeeks: 4 },
    instant: {
      label: 'Immediate roads and answers (control)',
      maxNoticeLag: 0,
      noticeLoss: 0,
      loyalAgentProb: 0,
      disguiseProb: 0,
      mistakeProb: 0,
      responseLoss: 0,
      maxResponseLag: 0,
      waiverWindow: 0,
      hesitationWeeks: 0
    },
    twin_release: Object.assign({}, Deed.PRESETS.twin_release),
    twin_agency: Object.assign({}, Deed.PRESETS.twin_agency)
  };

  const METRICS = [
    'totalDeeds', 'agencyDeeds', 'releaseDeeds', 'mistakeDeeds', 'disguisedReleases',
    'delivered', 'stopped', 'agencyDelivered', 'agencyStopped',
    'releaseDelivered', 'releaseStopped', 'baselineReleaseStops', 'waiverStops',
    'senderHarm', 'senderHarmRecall', 'senderHarmDeath',
    'authorizedWaivers', 'consentPresentWaiverStops', 'unconsentedWaiverStops', 'unauthorizedStops',
    'senderWaivers', 'silentWaivers',
    'genuineMistakeWaivers', 'nonMistakeWaivers', 'genuineMistakesKept',
    'genuineMistakeUnauthorized', 'genuineMistakeBaselineStops', 'consentTooLate',
    'disguisedReleaseStops', 'disguisedReleaseDelivered',
    'delayWeeks', 'releaseDelayWeeks', 'hesitationWeeks', 'unprovokedHesitationWeeks',
    'archiveDeposits', 'archiveAttempts', 'archiveRecovered', 'archiveFailed'
  ];

  function clamp(x, lo, hi) {
    return x < lo ? lo : (x > hi ? hi : x);
  }

  function num(value, fallback) {
    if (value === undefined || value === null || value === '') return fallback;
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }

  function arrival(value, fallback) {
    if (value === undefined || value === null || value === '') return fallback;
    const n = Number(value);
    if (Number.isNaN(n)) return fallback;
    return n === Infinity ? Infinity : Math.max(0, n);
  }

  function hasOwn(obj, key) {
    return Object.prototype.hasOwnProperty.call(obj, key);
  }

  function normalizeConfig(raw) {
    const source = raw || {};
    const base = Deed.normalizeConfig(source);
    const c = Object.assign({}, DEFAULT_CONFIG, source);
    const consentProb = clamp(num(c.consentProb, DEFAULT_CONFIG.consentProb), 0, 1);
    const refusalProb = clamp(
      num(c.refusalProb, DEFAULT_CONFIG.refusalProb),
      0,
      Math.max(0, 1 - consentProb)
    );
    return Object.assign(base, {
      seed: clamp(Math.floor(num(c.seed, DEFAULT_CONFIG.seed)), 0, MAX_SEED),
      consentProb: consentProb,
      refusalProb: refusalProb,
      responseLoss: clamp(num(c.responseLoss, DEFAULT_CONFIG.responseLoss), 0, 1),
      maxResponseLag: clamp(Math.floor(num(c.maxResponseLag, DEFAULT_CONFIG.maxResponseLag)), 0, 20),
      waiverWindow: clamp(Math.floor(num(c.waiverWindow, DEFAULT_CONFIG.waiverWindow)), 0, 20),
      hesitationWeeks: clamp(Math.floor(num(c.hesitationWeeks, DEFAULT_CONFIG.hesitationWeeks)), 0, 20)
    });
  }

  function rollProb(prob, seed, tag) {
    if (prob <= 0) return false;
    if (prob >= 1) return true;
    return Deed.keyed(seed, 0, tag) < prob;
  }

  // Tags 31..33 belong only to the receiver's answer. They do not change any
  // Deed draw (tags 11..28), so the release-copy baseline retains exact parity.
  function buildDeed(raw, custom) {
    if (custom && custom.isWaiverDeed === true) return custom;
    const p = normalizeConfig(raw);
    const c = custom || {};
    const deed = Deed.buildDeed(p, c);

    let receiverStance;
    if (c.receiverStance === 'consent' || c.receiverStance === 'refuse' || c.receiverStance === 'silent') {
      receiverStance = c.receiverStance;
    } else {
      const u = Deed.keyed(p.seed, 0, 31);
      receiverStance = u < p.consentProb
        ? 'consent'
        : (u < p.consentProb + p.refusalProb ? 'refuse' : 'silent');
    }

    const responseLag = hasOwn(c, 'responseLag')
      ? clamp(Math.floor(num(c.responseLag, 0)), 0, 20)
      : (p.maxResponseLag <= 0 ? 0 : Math.floor(Deed.keyed(p.seed, 0, 32) * (p.maxResponseLag + 1)));
    const responseLost = hasOwn(c, 'responseLost')
      ? Boolean(c.responseLost)
      : rollProb(p.responseLoss, p.seed, 33);
    const proposalArr = deed.event === 'recall' ? deed.noticeArr : Infinity;

    let consentArr = receiverStance === 'consent' && proposalArr !== Infinity && !responseLost
      ? proposalArr + responseLag
      : Infinity;
    let refusalArr = receiverStance === 'refuse' && proposalArr !== Infinity && !responseLost
      ? proposalArr + responseLag
      : Infinity;
    if (hasOwn(c, 'consentArr')) consentArr = arrival(c.consentArr, Infinity);
    if (hasOwn(c, 'refusalArr')) refusalArr = arrival(c.refusalArr, Infinity);

    return Object.assign({}, deed, {
      receiverStance: receiverStance,
      responseLag: responseLag,
      responseLost: responseLost,
      proposalArr: proposalArr,
      consentArr: consentArr,
      refusalArr: refusalArr,
      isWaiverDeed: true
    });
  }

  function usesWitness(policy) {
    return policy === 'witness_mutual' || policy === 'witness_hesitant';
  }

  function usesHesitation(policy) {
    return policy === 'hesitant_mutual' || policy === 'witness_hesitant';
  }

  function requiresConsent(policy) {
    return policy === 'mutual_waiver' || policy === 'witness_mutual' ||
      policy === 'hesitant_mutual' || policy === 'witness_hesitant';
  }

  // Only these fields cross into a policy. A witness changes the countersigned
  // label and the archive eligibility; no private purpose or hidden evaluator
  // field crosses. Arrival times are tested against the scheduled decision tick.
  function publicView(deed, raw, witnessed) {
    const p = normalizeConfig(raw);
    const label = witnessed ? deed.trueKind : deed.label;
    return {
      label: label,
      deedArr: deed.tornOnRoad ? null : deed.deedArr,
      noticeArr: deed.noticeArr,
      archiveCopyArr: label === 'release' && deed.tornOnRoad && !deed.archiveLost
        ? deed.deedArr + p.archiveLag
        : null,
      proposalArr: deed.proposalArr,
      consentArr: deed.consentArr,
      refusalArr: deed.refusalArr,
      witnessed: witnessed === true
    };
  }

  function decideAtField(policy, pub, raw) {
    if (POLICIES.indexOf(policy) === -1) {
      throw new Error('Unknown waiver policy: ' + policy);
    }
    const p = normalizeConfig(raw);
    const base = Deed.decideAtField('typed_archive', pub, p.holdWeeks);
    const out = Object.assign({}, base, {
      arrivalTick: base.delivered ? base.execTick : null,
      scheduledTick: base.delivered ? base.execTick : null,
      waiverApplied: false
    });

    if (policy === 'release_copy' || !base.delivered || pub.label !== 'release') {
      return out;
    }

    out.waiverApplied = true;
    const arrivalTick = base.execTick;
    const scheduledTick = arrivalTick + p.waiverWindow +
      (usesHesitation(policy) ? p.hesitationWeeks : 0);
    out.arrivalTick = arrivalTick;
    out.scheduledTick = scheduledTick;

    const proposalArrived = pub.proposalArr <= scheduledTick;
    const consentArrived = pub.consentArr <= scheduledTick;
    const refusalArrived = pub.refusalArr <= scheduledTick;
    let stop = false;
    let stoppedBy = null;

    if (policy === 'sender_waiver') {
      stop = proposalArrived;
      stoppedBy = 'sender';
    } else if (policy === 'silence_waiver') {
      stop = proposalArrived && !refusalArrived;
      stoppedBy = consentArrived ? 'waiver' : 'silence';
    } else {
      stop = proposalArrived && consentArrived;
      stoppedBy = 'waiver';
    }

    if (stop) {
      out.delivered = false;
      out.execTick = null;
      out.stoppedBy = stoppedBy;
    } else {
      out.delivered = true;
      out.execTick = scheduledTick;
      out.stoppedBy = null;
    }
    return out;
  }

  function emptyResult(policy, p) {
    const r = {
      policy: policy,
      label: LABELS[policy],
      config: p,
      execTick: null,
      arrivalTick: null,
      scheduledTick: null,
      stoppedBy: null,
      waiverApplied: false,
      publicView: null
    };
    METRICS.forEach(function (field) { r[field] = 0; });
    return r;
  }

  function evaluate(policy, deed, pub, dec, p) {
    const r = emptyResult(policy, p);
    const released = deed.trueKind === 'release';
    const agency = deed.trueKind === 'agency';
    const delivered = dec.delivered ? 1 : 0;
    const stopped = delivered ? 0 : 1;
    const waiverApplied = dec.waiverApplied === true;
    const baselineStop = released && !waiverApplied && stopped === 1;
    const overlayStop = released && waiverApplied && stopped === 1;
    const consentPresent = overlayStop && dec.scheduledTick !== null &&
      pub.proposalArr <= dec.scheduledTick && pub.consentArr <= dec.scheduledTick;
    const authorized = overlayStop && requiresConsent(policy) && consentPresent ? 1 : 0;
    const delay = delivered ? Math.max(0, dec.execTick - deed.deedArr) : 0;
    const hesitantRelease = released && waiverApplied && usesHesitation(policy);

    r.execTick = dec.execTick;
    r.arrivalTick = dec.arrivalTick;
    r.scheduledTick = dec.scheduledTick;
    r.stoppedBy = dec.stoppedBy;
    r.waiverApplied = waiverApplied;
    r.publicView = pub;
    r.totalDeeds = 1;
    r.agencyDeeds = agency ? 1 : 0;
    r.releaseDeeds = released ? 1 : 0;
    r.mistakeDeeds = deed.isMistake ? 1 : 0;
    r.disguisedReleases = deed.disguised ? 1 : 0;
    r.delivered = delivered;
    r.stopped = stopped;
    r.agencyDelivered = agency && delivered ? 1 : 0;
    r.agencyStopped = agency && stopped ? 1 : 0;
    r.releaseDelivered = released && delivered ? 1 : 0;
    r.releaseStopped = released && stopped ? 1 : 0;
    r.baselineReleaseStops = baselineStop ? 1 : 0;
    r.waiverStops = overlayStop ? 1 : 0;

    if (agency && delivered && deed.event !== 'none') {
      r.senderHarm = 1;
      if (deed.event === 'recall') r.senderHarmRecall = 1;
      else if (deed.event === 'death') r.senderHarmDeath = 1;
    }

    r.authorizedWaivers = authorized;
    r.consentPresentWaiverStops = consentPresent ? 1 : 0;
    r.unconsentedWaiverStops = overlayStop && !consentPresent ? 1 : 0;
    r.unauthorizedStops = overlayStop && !authorized ? 1 : 0;
    r.senderWaivers = overlayStop && dec.stoppedBy === 'sender' ? 1 : 0;
    r.silentWaivers = overlayStop && dec.stoppedBy === 'silence' ? 1 : 0;
    r.genuineMistakeWaivers = authorized && deed.isMistake ? 1 : 0;
    r.nonMistakeWaivers = authorized && !deed.isMistake ? 1 : 0;
    r.genuineMistakesKept = released && delivered && deed.isMistake ? 1 : 0;
    r.genuineMistakeUnauthorized = overlayStop && !authorized && deed.isMistake ? 1 : 0;
    r.genuineMistakeBaselineStops = baselineStop && deed.isMistake ? 1 : 0;
    r.consentTooLate = released && delivered && waiverApplied && requiresConsent(policy) &&
      pub.consentArr !== Infinity && dec.scheduledTick !== null &&
      pub.consentArr > dec.scheduledTick ? 1 : 0;
    r.disguisedReleaseStops = deed.disguised && stopped ? 1 : 0;
    r.disguisedReleaseDelivered = deed.disguised && delivered ? 1 : 0;
    r.delayWeeks = delay;
    r.releaseDelayWeeks = released ? delay : 0;
    r.hesitationWeeks = hesitantRelease ? p.hesitationWeeks : 0;
    r.unprovokedHesitationWeeks = hesitantRelease && deed.event === 'none' ? p.hesitationWeeks : 0;
    r.archiveDeposits = dec.archiveDeposits;
    r.archiveAttempts = dec.archiveAttempts;
    r.archiveRecovered = dec.archiveRecovered;
    r.archiveFailed = dec.archiveFailed;
    return r;
  }

  function runDeed(policy, raw, customOrDeed) {
    if (POLICIES.indexOf(policy) === -1) {
      throw new Error('Unknown waiver policy: ' + policy);
    }
    const p = normalizeConfig(raw);
    const deed = buildDeed(p, customOrDeed || null);
    const pub = publicView(deed, p, usesWitness(policy));
    const dec = decideAtField(policy, pub, p);
    return evaluate(policy, deed, pub, dec, p);
  }

  function runAll(raw, customOrDeed) {
    const p = normalizeConfig(raw);
    const deed = buildDeed(p, customOrDeed || null);
    const out = { config: p, deed: deed };
    POLICIES.forEach(function (policy) {
      out[policy] = runDeed(policy, p, deed);
    });
    return out;
  }

  function emptyAgg(policy, count) {
    const a = { policy: policy, label: LABELS[policy], count: count };
    METRICS.forEach(function (field) { a[field] = 0; });
    return a;
  }

  function addResult(dst, src) {
    METRICS.forEach(function (field) { dst[field] += src[field]; });
  }

  function runList(list, raw) {
    const p = normalizeConfig(raw);
    const items = Array.isArray(list) ? list : [];
    const modes = {};
    POLICIES.forEach(function (policy) { modes[policy] = emptyAgg(policy, items.length); });
    items.forEach(function (item) {
      const out = runAll(p, item);
      POLICIES.forEach(function (policy) { addResult(modes[policy], out[policy]); });
    });
    return { config: p, count: items.length, modes: modes };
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

    if (!Number.isSafeInteger(n) || n < 0 || !Number.isSafeInteger(offset) || offset < 0) {
      throw new Error('Invalid count or offset');
    }
    if (n > 0 && (!Number.isSafeInteger(reqSeed) || reqSeed < 0 || reqSeed > MAX_SEED ||
        p.seed + offset + n - 1 > MAX_SEED)) {
      throw new Error('ensemble exceeds MAX_SEED ' + MAX_SEED + '; reduce seed, offset, or count');
    }

    const modes = {};
    POLICIES.forEach(function (policy) { modes[policy] = emptyAgg(policy, n); });
    const counts = {
      agency: 0, release: 0, disguised: 0, recall: 0, death: 0, mistake: 0,
      tornOnRoad: 0, consent: 0, refuse: 0, silent: 0
    };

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
      if (d.event === 'recall') counts[d.receiverStance]++;
      POLICIES.forEach(function (policy) { addResult(modes[policy], out[policy]); });
    }

    return { config: p, count: n, start: offset, counts: counts, modes: modes };
  }

  return {
    MAX_SEED: MAX_SEED,
    MAX_BATCH: MAX_BATCH,
    DEFAULT_COUNT: DEFAULT_COUNT,
    POLICIES: POLICIES,
    LABELS: LABELS,
    DEFAULT_CONFIG: DEFAULT_CONFIG,
    PRESETS: PRESETS,
    METRICS: METRICS,
    keyed: Deed.keyed,
    normalizeConfig: normalizeConfig,
    buildDeed: buildDeed,
    publicView: publicView,
    decideAtField: decideAtField,
    runDeed: runDeed,
    runAll: runAll,
    runList: runList,
    runBatch: runBatch,
    usesWitness: usesWitness,
    usesHesitation: usesHesitation,
    Deed: Deed
  };
}));
