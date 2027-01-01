/* The warning bench. A warning is not a visit.
 *
 * Brings Midday's warning lead and message lag into Cover's shared village.
 * Notice, permission, physical visits, disclosed need, and bread stay separate.
 * No wagers, loans, or risk trades.
 */
(function (root, make) {
  if (typeof module === 'object' && module.exports) {
    module.exports = make(require('../cover/model.js'));
  } else {
    root.WarningModel = make(root.CoverModel);
  }
}(typeof self !== 'undefined' ? self : this, function (Cover) {
  'use strict';

  const SIZE = Cover.SIZE;
  const WEEKS = Cover.WEEKS;
  const RUNS = Cover.RUNS;
  const MAX_SEED = Cover.MAX_SEED;
  const keyed = Cover.keyed;

  const MODES = ['kept', 'drop', 'due_cover', 'early_cover', 'early_bread', 'press'];
  const LABELS = {
    kept: 'No withdrawals (ref.)',
    drop: 'Notice, then drop',
    due_cover: 'Cover at due week',
    early_cover: 'Warning, cover after firsts',
    early_bread: 'Early cover + bread',
    press: 'Early cover + press (misuse)'
  };

  const DEFAULTS = Object.assign({}, Cover.DEFAULTS, { lead: -1, lag: 1 });
  const PRESETS = {
    mixed: { label: 'Mixed warning (default)' },
    cover_parity: { label: 'Cover parity (lead 0, lag 0)', lead: 0, lag: 0 },
    early: { label: 'Early word (lead 3, lag 0)', lead: 3, lag: 0 },
    slow_word: { label: 'Slow word (lead 3, lag 2)', lead: 3, lag: 2 },
    crowded: { label: 'Crowded (1 slot)', slots: 1, rest: 0.35, withdraw: 0.35 },
    no_alt: { label: 'No second names', alternate: 0 },
    no_reserve: { label: 'No reserve', reserve: 0 },
    all_cannot: { label: 'None can be pressed', cannot: 1 },
    relief_parity: { label: 'Relief parity (0% withdraw)', preferredA: 0.85, alternate: 0.50, withdraw: 0 }
  };

  const FIELDS = [
    'potential', 'unfed', 'unsaidUnfed', 'waitingUnfed', 'otherUnfed',
    'householdsUnfed', 'visits', 'preferredVisits', 'alternateVisits',
    'ungrantedVisits', 'pressedVisits', 'handbackServed', 'displaced', 'unserved',
    'visitWait', 'earlyVisits', 'earlyWeeks', 'plannedVisits', 'failedVisits',
    'reported', 'idleVisits', 'silentNeedVisits',
    'earlyReportedVisits', 'earlyIdleVisits', 'earlySilentNeedVisits',
    'presentedNeed', 'regularBread',
    'reserveStart', 'reserveSent', 'reserveFed', 'reserveUnneeded',
    'reserveLeft', 'reserveDenied', 'availableSlots',
    'withdrawals', 'cannotCount', 'leadWeeks', 'noticeLagWeeks',
    'earlyNotices', 'lateNotices', 'censoredLeads', 'noticesBeyondHorizon'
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
    return Object.assign(base, {
      lead: bounded(r, 'lead', DEFAULTS.lead, -1, 5, true),
      lag: bounded(r, 'lag', DEFAULTS.lag, 0, 3, true)
    });
  }

  function buildVillage(raw) {
    const p = normalize(raw);
    const base = Cover.buildVillage(p);
    const houses = base.houses.map(function (h, i) {
      const drawnLead = p.lead >= 0 ? p.lead : Math.floor(keyed(p.seed, i, 7700) * 6);
      const uncensoredKnown = h.due - drawnLead;
      const known = Math.max(0, uncensoredKnown);
      return Object.assign({}, h, {
        warningLead: drawnLead,
        known: known,
        arrival: known + p.lag,
        censoredLead: uncensoredKnown < 0
      });
    });
    return { houses: houses, capacity: base.capacity };
  }

  function timing(h) {
    const known = h.known === undefined ? h.due : h.known;
    return { known: known, arrival: h.arrival === undefined ? known : h.arrival };
  }

  /* The scheduler receives only the filtered public queue, published weekly
     capacity, remaining reserve, and current week. Actual knowledge, hidden
     need, kind, opens, cannot, private reasons, and future return do not cross. */
  function schedule(mode, queue, capacity, reserve, week) {
    if (MODES.indexOf(mode) === -1) throw new Error('unknown warning mode: ' + mode);
    if (!Number.isInteger(week) || week < 0) throw new Error('invalid schedule week');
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

    // Pass 1: current first-choice claims. Handed-back visits never enter here.
    for (let i = 0; i < q.length; i++) {
      const h = q[i];
      const handedBack = mode !== 'kept' && h.handback;
      if (!handedBack) assign(h, h.preferred, false);
    }

    // Pass 2: separately granted alternates. Early warning changes when a
    // handed-back appointment enters this pass, not its priority inside it.
    for (let i = 0; i < q.length; i++) {
      const h = q[i];
      if (served.has(h.id) || !h.alternate) continue;
      const handedBack = mode !== 'kept' && h.handback;
      if (handedBack && mode === 'drop') continue;
      assign(h, 1 - h.preferred, handedBack);
    }

    const pending = q.filter(function (h) { return !served.has(h.id); });
    const duePending = pending.filter(function (h) { return h.due <= week; });
    const authorized = duePending.filter(function (h) { return h.portion; });
    const portions = mode === 'early_bread'
      ? authorized.slice(0, reserve).map(function (h) { return h.id; })
      : [];

    return {
      visits: visits,
      portions: portions,
      pending: pending.map(function (h) { return h.id; }),
      displaced: 0,
      reserveDenied: mode === 'early_bread' ? authorized.length - portions.length : 0
    };
  }

  function blank() {
    const o = {};
    FIELDS.forEach(function (f) { o[f] = 0; });
    return o;
  }

  function runVillage(mode, raw, village, trace) {
    if (MODES.indexOf(mode) === -1) throw new Error('unknown warning mode: ' + mode);
    const p = normalize(raw);
    const v = village || buildVillage(p);
    const r = blank();
    const nWeeks = v.capacity.length;
    const states = new Map();

    for (let i = 0; i < v.houses.length; i++) {
      const h = v.houses[i];
      const t = timing(h);
      states.set(h.id, { visited: false, reported: false, unfed: false, eligible: false });
      if (h.withdraws) {
        r.withdrawals++;
        if (h.cannot) r.cannotCount++;
        r.leadWeeks += h.due - t.known;
        r.noticeLagWeeks += t.arrival - t.known;
        if (t.arrival < h.due) r.earlyNotices++;
        if (t.arrival > h.due) r.lateNotices++;
        if (h.censoredLead) r.censoredLeads++;
        if (t.arrival >= nWeeks) r.noticesBeyondHorizon++;
      }
    }

    let stock = p.reserve;
    r.reserveStart = stock;
    const log = [];

    for (let w = 1; w < nWeeks; w++) {
      // Returning to the field is observable. Other absence reasons stay private.
      const away = v.houses.filter(function (h) { return w < h.until; });
      const queue = [];
      for (let i = 0; i < away.length; i++) {
        const h = away[i];
        const st = states.get(h.id);
        if (st.visited) continue;
        if (w >= h.due) st.eligible = true;
        const t = timing(h);
        const arrived = mode !== 'kept' && h.withdraws && w >= t.arrival;
        let eligible = w >= h.due;
        if (arrived && mode !== 'drop' && mode !== 'due_cover') eligible = true;
        if (!eligible) continue;
        queue.push({
          id: h.id,
          due: h.due,
          tie: h.tie,
          preferred: h.preferred,
          alternate: h.alternate,
          portion: h.portion,
          handback: arrived
        });
      }

      const cap = v.capacity[w];
      r.availableSlots += cap[0] + cap[1];
      const d = schedule(mode, queue, cap, stock, w);
      r.displaced += d.displaced;
      r.reserveDenied += d.reserveDenied;

      const planned = new Map();
      for (let i = 0; i < d.visits.length; i++) planned.set(d.visits[i].id, d.visits[i]);

      // Press is a misuse control. As in Cover, its fallback can exceed the
      // published capacity. It requires arrived notice and a visitor who could come.
      if (mode === 'press') {
        for (let i = 0; i < away.length; i++) {
          const h = away[i];
          const st = states.get(h.id);
          const t = timing(h);
          if (!st.visited && !planned.has(h.id) && w >= h.due && w >= t.arrival &&
              h.withdraws && !h.cannot) {
            planned.set(h.id, {
              id: h.id,
              visitor: h.preferred,
              granted: true,
              pressed: true,
              handback: false
            });
          }
        }
      }

      r.plannedVisits += planned.size;
      const portions = new Set(d.portions);
      const rows = [];
      const actualVisits = [];

      for (let i = 0; i < away.length; i++) {
        const h = away[i];
        const st = states.get(h.id);
        const t = timing(h);
        const need = w >= h.from;
        const plannedAction = planned.get(h.id);
        let a = plannedAction;
        let failed = false;
        let fed = false;
        let action = a ? 'expected visit ' + (a.visitor === 0 ? 'A' : 'B') : 'none';

        // A preferred visit planned before notice arrives can still fail in
        // physics. It consumes a planned slot but is not an actual visit.
        if (a && !a.pressed && mode !== 'kept' && h.withdraws &&
            w >= t.known && a.visitor === h.preferred) {
          failed = true;
          r.failedVisits++;
          a = null;
          action = 'failed preferred visit (notice in transit)';
        }

        if (a) {
          st.visited = true;
          r.visits++;
          r.visitWait += Math.max(0, w - h.due);
          if (w < h.due) {
            r.earlyVisits++;
            r.earlyWeeks += h.due - w;
          }
          if (a.pressed) r.pressedVisits++;
          else if (a.visitor === h.preferred) r.preferredVisits++;
          else r.alternateVisits++;
          if (!a.granted) r.ungrantedVisits++;
          if (a.handback) r.handbackServed++;
          actualVisits.push(a);

          const discloses = need && (h.kind === 'turned' || (h.kind === 'unsaid' && h.opens && a.granted));
          if (discloses) {
            st.reported = true;
            r.reported++;
            if (w < h.due) r.earlyReportedVisits++;
          } else if (need) {
            r.silentNeedVisits++;
            if (w < h.due) r.earlySilentNeedVisits++;
          } else {
            r.idleVisits++;
            if (w < h.due) r.earlyIdleVisits++;
          }
          action = 'visit ' + (a.visitor === 0 ? 'A' : 'B') +
            (a.pressed ? ' (pressed)' : (a.handback ? ' (early cover)' : ''));
        }

        if (st.reported) {
          r.regularBread++;
          fed = true;
          action = (action === 'none' ? '' : action + ' + ') + 'regular';
        }

        if (portions.has(h.id)) {
          stock--;
          r.reserveSent++;
          if (need) { fed = true; r.reserveFed++; }
          else r.reserveUnneeded++;
          action = (action === 'none' ? '' : action + ' + ') + 'reserve';
        }

        if (need) {
          r.potential++;
          if (st.reported) r.presentedNeed++;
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
            planned: Boolean(plannedAction),
            failed: failed,
            known: t.known,
            arrival: t.arrival,
            noticeArrived: mode !== 'kept' && h.withdraws && w >= t.arrival,
            pending: w >= h.due && !st.visited
          });
        }
      }

      if (trace) {
        log.push({
          week: w,
          capacity: cap.slice(),
          queue: queue,
          planned: Array.from(planned.values()),
          visits: actualVisits,
          portions: d.portions,
          stock: stock,
          rows: rows
        });
      }
    }

    r.reserveLeft = stock;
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
    DEFAULTS: DEFAULTS,
    PRESETS: PRESETS,
    FIELDS: FIELDS,
    keyed: keyed,
    normalize: normalize,
    buildVillage: buildVillage,
    timing: timing,
    schedule: schedule,
    runVillage: runVillage,
    runBatch: runBatch,
    Cover: Cover
  };
}));
