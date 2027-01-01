/* The caravan bench. Sol's dissent stories, set travelling together.

   Each person has twelve units, ten of them for daily care. When the inherited
   instruction is disputed, a question costs one unit and each extra day of
   waiting costs one. Once the two spare units are gone, more waiting has to come
   out of somebody's care, or out of what the others on the road will not need.

   New here: each person privately holds how many care days one right decision
   is worth to them, on average. The bench never adds those up across people. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('../dissent/model.js'), require('../quiet/model.js'));
  else root.CaravanModel = make(root.DissentModel, root.QuietModel);
}(typeof self !== 'undefined' ? self : this, function (Dissent, Quiet) {
  'use strict';
  const keyed = Quiet.keyed, H = Dissent.H, RUNS = 4000;
  const MODES = ['guard', 'borrow', 'guess', 'grant', 'caravan', 'both'];
  const LABELS = { guard: 'Guard', borrow: 'Borrow', guess: 'Guess', grant: 'Grant', caravan: 'Caravan', both: 'Caravan, then grant' };
  // Weight of a reply on each later day, relative to the day before.
  const SHAPES = { even: 1, early: 0.75, late: 1.35 };
  const TIES = ['apart', 'predecessor', 'road', 'fate'];
  const DEFAULTS = { seed: 1, shape: 'even', replyProb: 0.65, typical: 9, spread: 0.6, insight: 0.4,
    size: 10, pledge: 2, tie: 'apart', deadline: 4, maxLag: 8 };
  const BUDGET = 12;
  const FIELDS = ['right', 'wrong', 'expired', 'gained', 'faced', 'attempts', 'failed', 'staked', 'failedDays',
    'unwanted', 'overruled', 'forgone', 'drawn', 'pledged', 'unused', 'late', 'short'];

  function normalize(raw) {
    const p = Object.assign({}, DEFAULTS, raw || {});
    function n(k, lo, hi, whole) {
      let v = p[k];
      v = v === null || v === '' || !Number.isFinite(Number(v)) ? DEFAULTS[k] : Number(v);
      v = Math.max(lo, Math.min(hi, v)); p[k] = whole ? Math.floor(v) : v;
    }
    if (!(p.shape in SHAPES)) throw new Error('unknown shape: ' + p.shape);
    if (!TIES.includes(p.tie)) throw new Error('unknown tie: ' + p.tie);
    n('seed', 0, 0x7ffffff, true);
    n('replyProb', 0, 1); n('insight', 0, 1);
    n('typical', 1, 60); n('spread', 0, 1.5);
    n('size', 1, 400, true); n('pledge', 0, 2, true);
    n('deadline', 2, 4, true); n('maxLag', 4, 12, true);
    return p;
  }

  function lagWeights(p) {
    const a = []; let t = 0;
    for (let i = 0; i < p.maxLag; i++) { a.push(Math.pow(SHAPES[p.shape], i)); t += a[i]; }
    return a.map(x => x / t);
  }
  function lagFrom(u, p, wts) {
    if (p.shape === 'even') return 1 + Math.floor(u * p.maxLag);
    let c = 0;
    for (let i = 0; i < wts.length; i++) { c += wts[i]; if (u < c) return i + 1; }
    return wts.length;
  }

  // Dissent's timetable: twelve units, at most four extra days. After the question one day is
  // free and three more could be staked. Deadlines stop at day four so that the cash lasts.
  function room() { return { free: 1, extra: 3, most: 4 }; }

  // Chance that one more day brings the reply, given that none has come yet.
  function hazards(raw) {
    const p = normalize(raw), wts = lagWeights(p), r = room(p);
    const at = d => (d >= 2 && d - 2 < wts.length ? p.replyProb * wts[d - 2] : 0);
    let left = 1;
    for (let d = 2; d <= p.deadline + r.free; d++) left -= at(d);
    const h = [];
    for (let k = 1; k <= r.extra; k++) {
      const q = at(p.deadline + r.free + k);
      h.push(left > 1e-12 ? Math.min(1, q / left) : 0); left -= q;
    }
    return h;
  }

  // Expected chance of a reply and expected days spent, for each limit, starting after `from` days.
  function terms(h, from) {
    const out = []; let alive = 1, cost = 0, win = 0;
    for (let k = from || 0; k < h.length; k++) {
      cost += alive; win += alive * h[k]; alive *= 1 - h[k];
      out.push({ days: out.length + 1, win, cost, price: win > 0 ? cost / win : Infinity });
    }
    return out;
  }
  // The limit a person with this worth would set. Ties go to the smaller stake.
  function choose(worth, h, from) {
    let best = 0, value = 1e-9;
    for (const t of terms(h, from)) { const v = worth * t.win - t.cost; if (v > value) { value = v; best = t.days; } }
    return best;
  }

  function gauss(seed) {
    const a = Math.max(1e-12, keyed(seed, 0, 3100)), b = keyed(seed, 0, 3101);
    return Math.sqrt(-2 * Math.log(a)) * Math.cos(2 * Math.PI * b);
  }

  function person(seed, p, wts) {
    const w = Dissent.story({ seed, replyProb: p.replyProb, maxLag: p.maxLag });
    if (p.shape !== 'even') w.lag = lagFrom(keyed(seed, 0, 2107), p, wts);
    return { seed, w, worth: p.typical * Math.exp(p.spread * gauss(seed)), known: keyed(seed, 0, 3102) < p.insight };
  }

  // Trouble shared along one caravan. The first traveller's luck stands in for everyone's,
  // so each traveller's own chances stay what they were.
  //   predecessor: one predecessor was right, or wrong, for the whole caravan.
  //   road: every reply in the caravan comes on the same day, or none comes.
  //   fate: the whole story is shared.
  function caravan(first, count, raw) {
    const p = normalize(raw), wts = lagWeights(p), people = [];
    for (let i = 0; i < count; i++) people.push(person((first + i) & 0x7ffffff, p, wts));
    const tied = p.tie !== 'apart';
    if (tied) {
      const lead = people[0].w, K = Dissent.K;
      for (const m of people.slice(1)) {
        const w = Object.assign({}, m.w), shift = (w.need - lead.need + K) % K;
        if (p.tie === 'fate') {
          Object.assign(w, { inherited: (lead.inherited + shift) % K, local: (lead.local + shift) % K, copied: lead.copied,
            protectable: lead.protectable, replyAvailable: lead.replyAvailable, lag: lead.lag });
        } else if (p.tie === 'predecessor') {
          w.inherited = (lead.inherited + shift) % K;
          if (w.copied) w.local = w.inherited;
        } else { w.replyAvailable = lead.replyAvailable; w.lag = lead.lag; }
        m.w = w;
      }
    }
    return { people, tied };
  }

  function blank() { const r = {}; for (const k of FIELDS) r[k] = 0; return r; }

  function travel(mode, group, raw, trace, hz) {
    if (!MODES.includes(mode)) throw new Error('unknown mode: ' + mode);
    const p = normalize(raw), h = hz || hazards(p), r = room(p), out = blank();
    const shares = mode === 'caravan' || mode === 'both';
    let store = 0, wasShort = false;
    const S = group.people.map(m => {
      const dis = m.w.inherited !== m.w.local;
      return { m, dis, spare: BUDGET - H - (dis ? 1 : 0), open: dis, deadline: p.deadline, held: 0, staked: 0,
        arr: m.w.replyAvailable ? 1 + m.w.lag : Infinity, limit: null, own: 0, from: 0, won: false, gave: 0, drew: 0,
        paid: [], status: dis ? 'open' : (m.w.inherited === m.w.need ? 'right' : 'wrong'), settled: false };
    });
    function settle(s) {
      if (s.settled) return; s.settled = true;
      if (shares) { s.gave = Math.min(p.pledge, s.spare); s.spare -= s.gave; store += s.gave; out.pledged += s.gave; }
    }
    function close(s, status) { s.open = false; s.status = status; settle(s); }
    function limitFor(s) {
      const from = s.held - r.free, left = r.extra - from;
      s.from = from; s.own = choose(s.m.worth, h, from);
      if (mode === 'borrow') return left;
      if (mode === 'grant' || mode === 'both') return s.own;
      if (mode === 'guess') return choose(s.m.known ? s.m.worth : p.typical, h, from);
      return 0;
    }
    for (const s of S) if (!s.open) settle(s);
    for (let day = 2; day <= H; day++) {
      // Replies are heard, and whatever is certainly spare is released, before anyone pays.
      for (const s of S) {
        if (!s.open) continue;
        if (s.arr === day) { s.won = true; close(s, 'right'); }
        else if (day === s.deadline && (!s.m.w.protectable || s.held >= r.most)) close(s, 'expired');
      }
      for (const s of S) {
        if (!s.open || day !== s.deadline) continue;
        if (s.spare > 0) { s.spare--; s.paid.push('own'); }
        else if (store > 0) { store--; s.drew++; out.drawn++; s.paid.push('store'); }
        else {
          if (shares) wasShort = true;
          if (s.limit === null) s.limit = limitFor(s);
          if (s.staked < s.limit) { s.staked++; s.paid.push('care'); }
          else { close(s, 'expired'); continue; }
        }
        s.held++; s.deadline++;
      }
    }
    for (const s of S) {
      out[s.status]++;
      if (s.dis && !s.won && s.arr <= H) out.late++;
      const beyond = s.held - r.free;
      if (s.won && beyond > 0) out.gained++;
      out.staked += s.staked;
      if (s.staked) { out.attempts++; if (!s.won) { out.failed++; out.failedDays += s.staked; } }
      if (s.limit !== null) {
        out.faced++;
        const over = Math.max(0, s.staked - s.own);
        out.unwanted += over; if (over) out.overruled++;
        if (!s.won && s.own > s.limit && s.arr <= p.deadline + r.free + s.from + s.own) out.forgone++;
      }
      out.unused += s.spare;
    }
    out.unused += store; out.short = wasShort ? 1 : 0;
    if (trace) { out.store = store; out.travellers = S; }
    return out;
  }

  function batch(raw, count, from, modes) {
    const p = normalize(raw), n = count || RUNS, start = from === undefined ? p.seed : from, h = hazards(p);
    const use = modes || MODES, res = { config: p, people: n, caravans: 0, modes: {}, grants: [] };
    for (const m of use) res.modes[m] = blank();
    for (let k = 0; k <= h.length; k++) res.grants.push(0);
    for (let i = 0; i < n; i += p.size) {
      const g = caravan(start + i, Math.min(p.size, n - i), p); res.caravans++;
      for (const m of g.people) res.grants[choose(m.worth, h, 0)]++;
      for (const m of use) { const o = travel(m, g, p, false, h); for (const k of FIELDS) res.modes[m][k] += o[k]; }
    }
    return res;
  }

  // What each fixed limit would have done, had everyone been staked up to it.
  function wager(raw, count, from) {
    const p = normalize(raw), n = count || RUNS, start = from === undefined ? p.seed : from, h = hazards(p), r = room(p);
    const rows = h.map((q, k) => ({ days: k + 1, hazard: q, attempts: 0, won: 0, spent: 0, lost: 0, today: 0, todayWon: 0 }));
    const all = [];
    for (let i = 0; i < n; i += p.size) for (const m of caravan(start + i, Math.min(p.size, n - i), p).people) all.push(m.w);
    for (const w of all) {
      if (w.inherited === w.local || !w.protectable) continue;
      const need = (w.replyAvailable ? 1 + w.lag : Infinity) - p.deadline - r.free;
      if (need <= 0) continue;
      for (const row of rows) {
        row.attempts++; row.spent += Math.min(need, row.days);
        if (need <= row.days) row.won++; else row.lost += row.days;
        if (need >= row.days) { row.today++; if (need === row.days) row.todayWon++; }
      }
    }
    return rows;
  }

  return { H, RUNS, MODES, LABELS, SHAPES, TIES, DEFAULTS, FIELDS, normalize, room, hazards, terms, choose, caravan, travel, batch, wager, Dissent };
}));
