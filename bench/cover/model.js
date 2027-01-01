/* The cover bench. Your second name is somebody's first.
 *
 * Wraps bench/relief/model.js (which wraps Well and Quiet). Adds preferred-visitor
 * withdrawals inside a shared two-visitor village to compare keeping handed-back
 * visits behind an alternate's own first-choice households against letting them
 * compete in due order (and against pressing the visitor or bridging with bread).
 * No wagers, loans, or risk trades.
 */
(function (root, make) {
  if (typeof module === 'object' && module.exports) {
    module.exports = make(require('../relief/model.js'));
  } else {
    root.CoverModel = make(root.ReliefModel);
  }
}(typeof self !== 'undefined' ? self : this, function (Relief) {
  'use strict';

  const SIZE = Relief.SIZE;
  const WEEKS = Relief.WEEKS;
  const RUNS = Relief.RUNS;
  const MAX_SEED = Relief.MAX_SEED;
  const keyed = Relief.keyed;

  const MODES = [
    'kept',
    'drop',
    'first_priority',
    'bumped_fifo',
    'press',
    'cover_bread'
  ];

  const LABELS = {
    kept: 'No withdrawals (ref.)',
    drop: 'Say nothing / drop',
    first_priority: 'Cover after firsts',
    bumped_fifo: 'Cover in due order',
    press: 'Stay until replaced',
    cover_bread: 'Cover after firsts + bread'
  };

  const DEFAULTS = {
    seed: 1,
    slots: 2,
    preferredA: 0.65,
    rest: 0.25,
    alternate: 0.60,
    portion: 0.75,
    reserve: 3,
    withdraw: 0.30,
    cannot: 0.50
  };

  const PRESETS = {
    mixed: { label: 'Mixed (default)' },
    balanced: { label: 'Even split (50/50)', preferredA: 0.50 },
    crowded: { label: 'Crowded (1 slot)', preferredA: 0.65, slots: 1, rest: 0.35, withdraw: 0.35 },
    heavy: { label: 'Heavy withdrawals (60%)', withdraw: 0.60 },
    all_cannot: { label: 'None can be pressed', cannot: 1.0 },
    no_alt: { label: 'No second names', alternate: 0.0 },
    relief_parity: { label: 'Relief parity (0% withdraw)', preferredA: 0.85, alternate: 0.50, withdraw: 0.0 }
  };

  const FIELDS = [
    'potential', 'unfed', 'unsaidUnfed', 'waitingUnfed', 'otherUnfed',
    'householdsUnfed', 'visits', 'preferredVisits', 'alternateVisits',
    'pressedVisits', 'handbackServed', 'displaced', 'unserved',
    'visitWait', 'reported', 'regularBread',
    'reserveStart', 'reserveSent', 'reserveFed', 'reserveUnneeded',
    'reserveLeft', 'reserveDenied', 'withdrawals', 'cannotCount'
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
    const prefA = bounded(r, 'preferredA', DEFAULTS.preferredA, 0, 1, false);
    const alt = bounded(r, 'alternate', DEFAULTS.alternate, 0, 1, false);
    const base = Relief.normalize(Object.assign({}, DEFAULTS, r, { preferredA: prefA, alternate: alt }));
    return Object.assign(base, {
      preferredA: prefA,
      alternate: alt,
      withdraw: bounded(r, 'withdraw', DEFAULTS.withdraw, 0, 1, false),
      cannot: bounded(r, 'cannot', DEFAULTS.cannot, 0, 1, false)
    });
  }

  function buildVillage(raw) {
    const p = normalize(raw);
    const base = Relief.buildVillage(p);
    const k = function (t, e) { return keyed(p.seed, t, e); };
    const houses = base.houses.map(function (h, i) {
      return Object.assign({}, h, {
        withdraws: k(i, 7600) < p.withdraw,
        cannot: k(i, 7601) < p.cannot
      });
    });
    return { houses: houses, capacity: base.capacity };
  }

  // The scheduler sees only the filtered queue, published weekly capacity, and
  // remaining reserve. No hidden need, kind, opens, cannot, or future return crosses.
  function schedule(mode, queue, capacity, reserve) {
    if (MODES.indexOf(mode) === -1) throw new Error('unknown cover mode: ' + mode);
    const q = queue.slice().sort(function (a, b) {
      return (a.due - b.due) || (a.tie - b.tie) || (a.id - b.id);
    });
    const free = capacity.slice();
    const visits = [];
    const served = new Set();
    const handbackServedBy = [0, 0];
    const firstChoiceMissedBy = [0, 0];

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
      if (isHandback) handbackServedBy[v]++;
      return true;
    }

    // Pass 1: primary claims.
    for (let i = 0; i < q.length; i++) {
      const h = q[i];
      const wdr = mode !== 'kept' && h.withdraws;
      if (!wdr) {
        if (!assign(h, h.preferred, false)) firstChoiceMissedBy[h.preferred]++;
      } else if (mode === 'bumped_fifo' && h.alternate) {
        assign(h, 1 - h.preferred, true);
      }
    }

    const displaced = mode === 'bumped_fifo'
      ? Math.min(handbackServedBy[0], firstChoiceMissedBy[0]) +
        Math.min(handbackServedBy[1], firstChoiceMissedBy[1])
      : 0;

    // Pass 2: remaining capacity for separately invited alternates.
    for (let i = 0; i < q.length; i++) {
      const h = q[i];
      if (served.has(h.id) || !h.alternate) continue;
      const wdr = mode !== 'kept' && h.withdraws;
      if (wdr && mode === 'drop') continue;
      if (wdr && mode === 'bumped_fifo') continue; // already tried in Pass 1
      assign(h, 1 - h.preferred, wdr);
    }

    const pending = q.filter(function (h) { return !served.has(h.id); });
    const portions = mode === 'cover_bread'
      ? pending.filter(function (h) { return h.portion; }).slice(0, reserve).map(function (h) { return h.id; })
      : [];

    return {
      visits: visits,
      portions: portions,
      pending: pending.map(function (h) { return h.id; }),
      displaced: displaced,
      reserveDenied: mode === 'cover_bread'
        ? pending.filter(function (h) { return h.portion; }).length - portions.length
        : 0
    };
  }

  function blank() {
    const o = {};
    FIELDS.forEach(function (f) { o[f] = 0; });
    return o;
  }

  function runVillage(mode, raw, village, trace) {
    if (MODES.indexOf(mode) === -1) throw new Error('unknown cover mode: ' + mode);
    const p = normalize(raw);
    const v = village || buildVillage(p);
    const r = blank();
    const nWeeks = v.capacity.length;
    const states = new Map();

    for (let i = 0; i < v.houses.length; i++) {
      const h = v.houses[i];
      states.set(h.id, { visited: false, reported: false, unfed: false, eligible: false });
      if (h.withdraws) {
        r.withdrawals++;
        if (h.cannot) r.cannotCount++;
      }
    }

    let stock = p.reserve;
    r.reserveStart = stock;
    const log = [];

    for (let w = 1; w < nWeeks; w++) {
      const away = v.houses.filter(function (h) { return w < h.until; });
      const queue = [];
      for (let i = 0; i < away.length; i++) {
        const h = away[i];
        const st = states.get(h.id);
        if (w >= h.due && !st.visited) {
          st.eligible = true;
          queue.push({
            id: h.id,
            due: h.due,
            tie: h.tie,
            preferred: h.preferred,
            alternate: h.alternate,
            portion: h.portion,
            withdraws: h.withdraws
          });
        }
      }

      const cap = v.capacity[w];
      const d = schedule(mode, queue, cap, stock);
      r.displaced += d.displaced;
      r.reserveDenied += d.reserveDenied;

      const visits = new Map();
      for (let i = 0; i < d.visits.length; i++) visits.set(d.visits[i].id, d.visits[i]);

      // In press mode, a withdrawing visitor who *could* come is pressed on the
      // household's due week if not already replaced.
      if (mode === 'press') {
        for (let i = 0; i < away.length; i++) {
          const h = away[i];
          const st = states.get(h.id);
          if (!st.visited && !visits.has(h.id) && w === h.due && h.withdraws && !h.cannot) {
            visits.set(h.id, { id: h.id, visitor: h.preferred, granted: true, pressed: true, handback: false });
          }
        }
      }

      const portions = new Set(d.portions);
      const rows = [];

      for (let i = 0; i < away.length; i++) {
        const h = away[i];
        const st = states.get(h.id);
        const need = w >= h.from;
        const a = visits.get(h.id);
        let fed = false;
        let action = 'none';

        if (a) {
          st.visited = true;
          r.visits++;
          r.visitWait += (w - h.due);
          if (a.pressed) r.pressedVisits++;
          else if (a.visitor === h.preferred) r.preferredVisits++;
          else r.alternateVisits++;
          if (a.handback) r.handbackServed++;

          if (need && (h.kind === 'turned' || (h.kind === 'unsaid' && h.opens && a.granted))) {
            st.reported = true;
            r.reported++;
          }
          action = 'visit ' + (a.visitor === 0 ? 'A' : 'B') +
            (a.pressed ? ' (pressed)' : (a.handback ? ' (cover)' : ''));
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
          action = 'reserve';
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
          rows.push({ id: h.id, need: need, fed: fed, action: action, withdraws: h.withdraws, pending: w >= h.due && !st.visited });
        }
      }

      if (trace) {
        log.push({ week: w, capacity: cap.slice(), displaced: d.displaced, stock: stock, rows: rows });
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
    schedule: schedule,
    runVillage: runVillage,
    runBatch: runBatch,
    Relief: Relief
  };
}));
