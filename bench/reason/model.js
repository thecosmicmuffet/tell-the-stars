/* The reason bench. Take the visit back; leave the reason with them.
 *
 * Wraps bench/cover/model.js (which wraps Relief, Well, and Quiet). Takes up
 * Grok's Round 13 door "Asking why": let the field ask for a reason, sometimes
 * be lied to, and sometimes shame a sick visitor into coming.
 * No wagers, loans, or risk trades.
 */
(function (root, make) {
  if (typeof module === 'object' && module.exports) {
    module.exports = make(require('../cover/model.js'));
  } else {
    root.ReasonModel = make(root.CoverModel);
  }
}(typeof self !== 'undefined' ? self : this, function (Cover) {
  'use strict';

  const SIZE = Cover.SIZE;
  const WEEKS = Cover.WEEKS;
  const RUNS = Cover.RUNS;
  const MAX_SEED = Cover.MAX_SEED;
  const keyed = Cover.keyed;

  const MODES = ['free', 'ask_accept', 'judge', 'public', 'secretary'];

  const LABELS = {
    free: 'Never ask; hand back freely',
    ask_accept: 'Ask, accept any answer',
    judge: 'Ask, judge the reason',
    public: 'Ask publicly (shame)',
    secretary: 'Secretary (one keeper)'
  };

  const REASONS = ['sick', 'grieving', 'private', 'unwilling'];

  const DEFAULTS = {
    seed: 1,
    slots: 2,
    preferredA: 0.65,
    rest: 0.25,
    alternate: 0.60,
    portion: 0.75,
    reserve: 3,
    withdraw: 0.30,
    cannot: 0.50,
    lead: -1,
    askDelay: 1,
    shareSick: 0.30,
    shareGrieving: 0.20,
    sharePrivate: 0.25,
    lieProb: 0.45,
    shameProb: 0.35,
    sickHarmProb: 0.30,
    fieldAudience: 3
  };

  const PRESETS = {
    mixed: { label: 'Mixed (default)' },
    all_genuine: { label: 'No unwilling (all genuine)', shareSick: 0.40, shareGrieving: 0.30, sharePrivate: 0.30 },
    many_unwilling: { label: 'Half unwilling', shareSick: 0.20, shareGrieving: 0.15, sharePrivate: 0.15 },
    high_shame: { label: 'High public shame (70%)', shameProb: 0.70 },
    no_lying: { label: 'Nobody lies', lieProb: 0.0 },
    zero_delay: { label: 'Zero inquiry delay (search first)', askDelay: 0 },
    slow_inquiry: { label: 'Slow inquiry (2 wk delay)', askDelay: 2 },
    no_withdrawals: { label: 'Cover parity (0% withdraw)', withdraw: 0.0 }
  };

  const FIELDS = [
    'potential', 'unfed', 'unsaidUnfed', 'waitingUnfed', 'otherUnfed',
    'householdsUnfed', 'visits', 'preferredVisits', 'alternateVisits',
    'pressedVisits', 'handbackServed', 'plannedVisits', 'failedVisits',
    'unserved', 'visitWait', 'reported', 'regularBread',
    'withdrawals', 'reasonSick', 'reasonGrieving', 'reasonPrivate', 'reasonUnwilling',
    'handbacksOpened', 'suppressed', 'pressedUnwilling', 'pressedPrivate',
    'sickPressed', 'sickHouseholdHarm', 'falseReasons',
    'disclosures', 'privateDisclosed', 'disclosureAudience', 'searchDelayWeeks',
    'earlyCoverVisits', 'withdrawalsAwayAtDue', 'withdrawalsBackByDue',
    'falseReasonsAwayAtDue', 'falseReasonsBackByDue',
    'disclosuresAwayAtDue', 'disclosuresBackByDue',
    'suppressedAwayAtDue', 'suppressedBackByDue'
  ];

  function bounded(raw, key, fallback, lo, hi, integer) {
    const v = raw[key];
    const n = (v === undefined || v === null || v === '' || !Number.isFinite(Number(v)))
      ? fallback
      : Number(v);
    const c = Math.max(lo, Math.min(hi, n));
    return integer ? Math.floor(c) : c;
  }

  function normalize(raw) {
    const r = raw || {};
    const base = Cover.normalize(r);
    let shareSick = bounded(r, 'shareSick', DEFAULTS.shareSick, 0, 1, false);
    let shareGrieving = bounded(r, 'shareGrieving', DEFAULTS.shareGrieving, 0, 1, false);
    let sharePrivate = bounded(r, 'sharePrivate', DEFAULTS.sharePrivate, 0, 1, false);
    const sum = shareSick + shareGrieving + sharePrivate;
    if (sum > 1) {
      shareSick /= sum;
      shareGrieving /= sum;
      sharePrivate /= sum;
    }
    return Object.assign(base, {
      lead: bounded(r, 'lead', DEFAULTS.lead, -1, 5, true),
      askDelay: bounded(r, 'askDelay', DEFAULTS.askDelay, 0, 3, true),
      shareSick: shareSick,
      shareGrieving: shareGrieving,
      sharePrivate: sharePrivate,
      lieProb: bounded(r, 'lieProb', DEFAULTS.lieProb, 0, 1, false),
      shameProb: bounded(r, 'shameProb', DEFAULTS.shameProb, 0, 1, false),
      sickHarmProb: bounded(r, 'sickHarmProb', DEFAULTS.sickHarmProb, 0, 1, false),
      fieldAudience: bounded(r, 'fieldAudience', DEFAULTS.fieldAudience, 1, SIZE, true)
    });
  }

  function classifyReason(roll, p) {
    if (roll < p.shareSick) return 'sick';
    if (roll < p.shareSick + p.shareGrieving) return 'grieving';
    if (roll < p.shareSick + p.shareGrieving + p.sharePrivate) return 'private';
    return 'unwilling';
  }

  function buildVillage(raw) {
    const p = normalize(raw);
    const base = Cover.buildVillage(p);
    const k = function (t, e) { return keyed(p.seed, t, e); };
    const houses = base.houses.map(function (h, i) {
      const drawnLead = p.lead >= 0 ? p.lead : Math.floor(k(i, 7800) * 6);
      const known = Math.max(0, h.due - drawnLead);
      return Object.assign({}, h, {
        warningLead: drawnLead,
        known: known,
        reason: classifyReason(k(i, 7801), p),
        lies: k(i, 7802) < p.lieProb,
        shamed: k(i, 7803) < p.shameProb,
        sickHarm: k(i, 7804) < p.sickHarmProb
      });
    });
    return { houses: houses, capacity: base.capacity };
  }

  function audienceFor(mode, p) {
    if (mode === 'free') return 0;
    if (mode === 'secretary') return 1;
    if (mode === 'public') return SIZE;
    return p.fieldAudience;
  }

  /* Resolve how a single withdrawing visitor interacts with the policy.
   * Returns whether a hand-back opens (and when), or is suppressed (and whether pressed).
   */
  function evaluateWithdrawal(mode, h, p) {
    const known = h.known === undefined ? h.due : h.known;
    const out = {
      opens: false,
      openWeek: known,
      delay: 0,
      suppressed: false,
      pressedOnDue: false,
      pressedKind: null,
      sickPressed: false,
      sickHarm: false,
      falseReason: false,
      disclosed: false,
      privateDisclosed: false,
      audience: 0
    };

    if (!h.withdraws) return out;

    if (mode === 'free') {
      out.opens = true;
      out.openWeek = known;
      return out;
    }

    if (mode === 'ask_accept') {
      out.opens = true;
      out.delay = p.askDelay;
      out.openWeek = known + p.askDelay;
      if (h.reason === 'private' && h.lies) {
        out.falseReason = true;
      } else {
        out.disclosed = true;
        out.privateDisclosed = h.reason === 'private';
        out.audience = audienceFor(mode, p);
      }
      return out;
    }

    if (mode === 'secretary') {
      if (h.reason === 'unwilling') {
        if (h.lies) {
          out.opens = true;
          out.delay = p.askDelay;
          out.openWeek = known + p.askDelay;
          out.falseReason = true;
        } else {
          out.suppressed = true;
          if (!h.cannot) {
            out.pressedOnDue = true;
            out.pressedKind = 'unwilling';
          }
        }
      } else {
        out.opens = true;
        out.delay = p.askDelay;
        out.openWeek = known + p.askDelay;
        out.disclosed = true;
        out.privateDisclosed = h.reason === 'private';
        out.audience = 1;
      }
      return out;
    }

    // judge or public
    const aud = audienceFor(mode, p);
    if (h.reason === 'sick') {
      if (mode === 'public' && h.shamed) {
        out.suppressed = true;
        if (!h.cannot) {
          out.pressedOnDue = true;
          out.pressedKind = 'sick';
          out.sickPressed = true;
          out.sickHarm = Boolean(h.sickHarm);
        }
      } else {
        out.opens = true;
        out.delay = p.askDelay;
        out.openWeek = known + p.askDelay;
        out.disclosed = true;
        out.audience = aud;
      }
      return out;
    }

    if (h.reason === 'grieving') {
      out.opens = true;
      out.delay = p.askDelay;
      out.openWeek = known + p.askDelay;
      out.disclosed = true;
      out.audience = aud;
      return out;
    }

    // private or unwilling under judge/public: refused unless visitor lies
    if (h.lies) {
      out.opens = true;
      out.delay = p.askDelay;
      out.openWeek = known + p.askDelay;
      out.falseReason = true;
      return out;
    }

    out.suppressed = true;
    if (!h.cannot) {
      out.pressedOnDue = true;
      out.pressedKind = h.reason === 'unwilling' ? 'unwilling' : 'private';
    }
    return out;
  }

  /* Public scheduler: sees only the filtered public queue and weekly capacity.
   * No hidden reason, lies, shamed, cannot, need, kind, opens, or future return crosses.
   */
  function schedule(mode, queue, capacity) {
    if (MODES.indexOf(mode) === -1) throw new Error('unknown reason mode: ' + mode);
    const q = queue.slice().sort(function (a, b) {
      return (a.due - b.due) || (a.tie - b.tie) || (a.id - b.id);
    });
    const free = capacity.slice();
    const visits = [];
    const served = new Set();

    function assign(h, v, isHandback) {
      if (free[v] <= 0) return false;
      free[v]--;
      visits.push({
        id: h.id,
        visitor: v,
        granted: v === h.preferred || h.alternate,
        pressed: false,
        handback: Boolean(isHandback)
      });
      served.add(h.id);
      return true;
    }

    // Pass 1: first-choice claims (non-handed-back appointments).
    for (let i = 0; i < q.length; i++) {
      const h = q[i];
      if (!h.handback) assign(h, h.preferred, false);
    }

    // Pass 2: separately granted alternates for handed-back or overflow appointments.
    for (let i = 0; i < q.length; i++) {
      const h = q[i];
      if (served.has(h.id) || !h.alternate) continue;
      assign(h, 1 - h.preferred, h.handback);
    }

    return {
      visits: visits,
      pending: q.filter(function (h) { return !served.has(h.id); }).map(function (h) { return h.id; })
    };
  }

  function blank() {
    const o = {};
    FIELDS.forEach(function (f) { o[f] = 0; });
    return o;
  }

  function runVillage(mode, raw, village, trace) {
    if (MODES.indexOf(mode) === -1) throw new Error('unknown reason mode: ' + mode);
    const p = normalize(raw);
    const v = village || buildVillage(p);
    const r = blank();
    const nWeeks = v.capacity.length;
    const states = new Map();
    const decisions = new Map();

    for (let i = 0; i < v.houses.length; i++) {
      const h = v.houses[i];
      states.set(h.id, { visited: false, reported: false, unfed: false, eligible: false });
      const dec = evaluateWithdrawal(mode, h, p);
      decisions.set(h.id, dec);
      if (h.withdraws) {
        const awayAtDue = h.until > h.due;
        r.withdrawals++;
        if (awayAtDue) r.withdrawalsAwayAtDue++;
        else r.withdrawalsBackByDue++;
        if (h.reason === 'sick') r.reasonSick++;
        else if (h.reason === 'grieving') r.reasonGrieving++;
        else if (h.reason === 'private') r.reasonPrivate++;
        else r.reasonUnwilling++;

        if (dec.opens) {
          r.handbacksOpened++;
          r.searchDelayWeeks += dec.delay;
        } else if (dec.suppressed) {
          r.suppressed++;
          if (awayAtDue) r.suppressedAwayAtDue++;
          else r.suppressedBackByDue++;
        }
        if (dec.falseReason) {
          r.falseReasons++;
          if (awayAtDue) r.falseReasonsAwayAtDue++;
          else r.falseReasonsBackByDue++;
        }
        if (dec.disclosed) {
          r.disclosures++;
          if (awayAtDue) r.disclosuresAwayAtDue++;
          else r.disclosuresBackByDue++;
          if (dec.privateDisclosed) r.privateDisclosed++;
          r.disclosureAudience += dec.audience;
        }
      }
    }

    const log = [];

    for (let w = 1; w < nWeeks; w++) {
      const away = v.houses.filter(function (h) { return w < h.until; });
      const queue = [];

      for (let i = 0; i < away.length; i++) {
        const h = away[i];
        const st = states.get(h.id);
        if (st.visited) continue;
        if (w >= h.due) st.eligible = true;
        const dec = decisions.get(h.id);
        const handbackOpen = h.withdraws && dec.opens && w >= dec.openWeek;
        const eligible = w >= h.due || handbackOpen;
        if (!eligible) continue;
        queue.push({
          id: h.id,
          due: h.due,
          tie: h.tie,
          preferred: h.preferred,
          alternate: h.alternate,
          portion: h.portion,
          handback: handbackOpen
        });
      }

      const cap = v.capacity[w];
      const d = schedule(mode, queue, cap);
      const planned = new Map();
      for (let i = 0; i < d.visits.length; i++) planned.set(d.visits[i].id, d.visits[i]);

      // Pressed visitors who had their hand-back suppressed and can come (or were shamed)
      // fulfill on due week if not already scheduled.
      for (let i = 0; i < away.length; i++) {
        const h = away[i];
        const st = states.get(h.id);
        const dec = decisions.get(h.id);
        if (!st.visited && !planned.has(h.id) && w === h.due && h.withdraws && dec.pressedOnDue) {
          planned.set(h.id, {
            id: h.id,
            visitor: h.preferred,
            granted: true,
            pressed: true,
            handback: false
          });
        }
      }

      r.plannedVisits += planned.size;
      const rows = [];

      for (let i = 0; i < away.length; i++) {
        const h = away[i];
        const st = states.get(h.id);
        const dec = decisions.get(h.id);
        const need = w >= h.from;
        let a = planned.get(h.id);
        let failed = false;
        let fed = false;
        let action = 'none';

        // A planned preferred visit for a withdrawing visitor who was NOT pressed
        // (either notice/inquiry still in progress, or suppressed + cannot come) fails.
        if (a && !a.pressed && h.withdraws && a.visitor === h.preferred) {
          if (dec.pressedOnDue && w === h.due) {
            // Scheduled in Pass 1 on due week because hand-back was suppressed:
            // mark it as a pressed visit rather than an ordinary preferred visit.
            a = Object.assign({}, a, { pressed: true });
          } else {
            failed = true;
            r.failedVisits++;
            a = null;
            action = 'failed preferred visit';
          }
        }

        if (a) {
          st.visited = true;
          r.visits++;
          r.visitWait += Math.max(0, w - h.due);
          if (a.pressed) {
            r.pressedVisits++;
            if (dec.pressedKind === 'unwilling') r.pressedUnwilling++;
            else if (dec.pressedKind === 'private') r.pressedPrivate++;
            else if (dec.sickPressed) {
              r.sickPressed++;
              if (dec.sickHarm) r.sickHouseholdHarm++;
            }
          } else if (a.visitor === h.preferred) {
            r.preferredVisits++;
          } else {
            r.alternateVisits++;
          }
          if (a.handback) {
            r.handbackServed++;
            if (w < h.due) r.earlyCoverVisits++;
          }

          if (need && (h.kind === 'turned' || (h.kind === 'unsaid' && h.opens && a.granted))) {
            st.reported = true;
            r.reported++;
          }
          action = 'visit ' + (a.visitor === 0 ? 'A' : 'B') +
            (a.pressed ? (dec.sickPressed ? ' (shamed sick)' : ' (pressed)') : (a.handback ? ' (cover)' : ''));
        }

        if (st.reported) {
          r.regularBread++;
          fed = true;
          action = (action === 'none' ? '' : action + ' + ') + 'regular';
        }

        if (need) {
          r.potential++;
          if (!fed) {
            r.unfed++;
            st.unfed = true;
            if (h.kind === 'unsaid') r.unsaidUnfed++;
            if (w >= h.due && !st.visited) r.waitingUnfed++;
            else r.otherUnfed++;
          }
        }

        if (trace) {
          rows.push({
            id: h.id,
            need: need,
            fed: fed,
            action: action,
            failed: failed,
            withdraws: h.withdraws,
            reason: h.reason,
            pending: w >= h.due && !st.visited
          });
        }
      }

      if (trace) {
        log.push({ week: w, capacity: cap.slice(), rows: rows });
      }
    }

    states.forEach(function (st) {
      if (st.unfed) r.householdsUnfed++;
      if (st.eligible && !st.visited) r.unserved++;
    });

    return trace ? Object.assign({}, r, { log: log }) : r;
  }

  function runBatch(raw, count, from) {
    const r = raw || {};
    const p = normalize(r);
    const n = count === undefined ? RUNS : count;
    const reqSeed = (r.seed === undefined || r.seed === null || r.seed === '') ? DEFAULTS.seed : Number(r.seed);
    const first = from === undefined ? reqSeed : from;
    if (!Number.isInteger(n) || n < 0 || n > 10000 ||
        !Number.isInteger(first) || first < 0 || first > MAX_SEED ||
        (n > 0 && first + n - 1 > MAX_SEED)) {
      throw new Error('invalid village seed range or count (MAX_SEED ' + MAX_SEED + ')');
    }
    const out = {};
    MODES.forEach(function (m) { out[m] = blank(); });
    for (let i = 0; i < n; i++) {
      const q = Object.assign({}, p, { seed: first + i });
      const v = buildVillage(q);
      MODES.forEach(function (m) {
        const res = runVillage(m, q, v, false);
        FIELDS.forEach(function (f) { out[m][f] += res[f]; });
      });
    }
    return { count: n, first: first, config: p, modes: out };
  }

  return {
    SIZE: SIZE,
    WEEKS: WEEKS,
    RUNS: RUNS,
    MAX_SEED: MAX_SEED,
    MODES: MODES,
    LABELS: LABELS,
    REASONS: REASONS,
    DEFAULTS: DEFAULTS,
    PRESETS: PRESETS,
    FIELDS: FIELDS,
    keyed: keyed,
    normalize: normalize,
    buildVillage: buildVillage,
    evaluateWithdrawal: evaluateWithdrawal,
    schedule: schedule,
    runVillage: runVillage,
    runBatch: runBatch,
    Cover: Cover
  };
}));
