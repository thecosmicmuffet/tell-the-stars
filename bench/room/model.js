/* The room bench: a gift may go both ways without being a price.
   Two's rest-and-ahead schedule, with an independently offered and accepted room. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('../two/model.js'));
  else root.RoomModel = make(root.TwoModel);
}(typeof self !== 'undefined' ? self : this, function (Two) {
  'use strict';
  const { WEEKS, RUNS, MAX_SEED } = Two, keyed = Two.Quiet.keyed;
  const MODES = ['alone', 'gift', 'toll'];
  const LABELS = { alone: 'Bread only', gift: 'Room freely offered', toll: 'Room required (control)' };
  const DEFAULTS = { seed: 1, every: 4, ill: 0.01, wear: 0.004, mend: 4, load: 0.5,
    offer: 0.75, accept: 0.9, roomCost: 1, relief: 0.75, hostWear: 0.004 };
  const PRESETS = {
    mixed: {}, noOffer: { offer: 0 }, noAccept: { accept: 0 },
    frailHost: { roomCost: 3, hostWear: 0.03 }, littleRelief: { relief: 0 }
  };
  const FIELDS = ['hungry', 'laid', 'hostLaid', 'visits', 'spare', 'rooms', 'offers',
    'declined', 'noOfferAble', 'noOfferIll', 'blocked', 'fedWithoutRoomVisit',
    'fedShelf', 'visitorWork', 'hostWork', 'visitorRelief', 'long'];
  function normalize(raw) {
    const p = Object.assign({}, DEFAULTS, raw || {});
    function bound(k, lo, hi, integer) {
      const v = p[k]; const x = v === '' || v == null || !Number.isFinite(Number(v)) ? DEFAULTS[k] : Number(v);
      const y = Math.max(lo, Math.min(hi, x)); p[k] = integer ? Math.round(y) : y;
    }
    bound('seed', 0, MAX_SEED, true); bound('every', 2, 12, true);
    bound('ill', 0, 0.2); bound('wear', 0, 0.05); bound('mend', 0, 20);
    bound('load', 0, 3); bound('offer', 0, 1); bound('accept', 0, 1);
    bound('roomCost', 0, 3); bound('relief', 0, 1); bound('hostWear', 0, 0.05);
    return p;
  }
  function blank() { return Object.fromEntries(FIELDS.map(f => [f, 0])); }
  function run(mode, raw, trace) {
    if (!MODES.includes(mode)) throw new Error('unknown room mode: ' + mode);
    const p = normalize(raw), r = blank(), log = [];
    let tired = [0, 0], back = [0, 0], shelf = 0, streak = 0;
    for (let w = 1; w <= WEEKS; w++) {
      // Match Two's primary visitor draw exactly; new tags belong only to the resident.
      const up = [false, false];
      for (let i = 0; i < 2; i++) {
        const chance = p.ill + (i ? p.hostWear : p.wear) * tired[i];
        if (w >= back[i] && keyed(p.seed, w, i ? 8200 : 8100) < chance) {
          back[i] = w + 4 + Math.floor(keyed(p.seed, w, i ? 8201 : 8102) * 7);
          tired[i] = 0;
        }
        up[i] = w >= back[i];
      }
      if (!up[0]) r.laid++;
      if (!up[1]) r.hostLaid++;
      const off = w % p.every === 0;
      const candidate = up[0] && !off;
      // Offer and answer are distinct, instantaneous words; the visitor sees the offer,
      // never the hidden illness or reason for a missing offer. No room on a rest week.
      const offered = mode !== 'alone' && candidate && up[1] && keyed(p.seed, w, 8202) < p.offer;
      const accepted = offered && keyed(p.seed, w, 8203) < p.accept;
      if (mode !== 'alone' && candidate) {
        if (offered) { r.offers++; if (!accepted) r.declined++; }
        else if (up[1]) r.noOfferAble++; else r.noOfferIll++;
      }
      const blocked = mode === 'toll' && candidate && !accepted;
      if (blocked) r.blocked++;
      const came = candidate && !blocked;
      const room = came && accepted;
      const extra = came && (w + 1) % p.every === 0 ? 1 : 0;
      const fromShelf = shelf > 0;
      const ate = came || fromShelf;
      shelf = extra; // exactly one week of shelf life; never recalled when room is declined.
      if (came) { r.visits++; r.spare += extra; if (!room) r.fedWithoutRoomVisit++; }
      if (fromShelf) r.fedShelf++;
      if (room) r.rooms++;
      // Same prices in all modes. Hosting reduces the visitor's wear but costs the host.
      // Even a fully relieved visit is a week with work, not a week of complete rest.
      const relief = room ? p.relief : 0;
      const work = came ? 1 + p.load * extra - relief : 0;
      const hostWork = room ? p.roomCost : 0;
      r.visitorWork += work; r.hostWork += hostWork; r.visitorRelief += relief;
      tired[0] = came ? tired[0] + work : Math.max(0, tired[0] - p.mend);
      tired[1] = room && hostWork > 0 ? tired[1] + hostWork : Math.max(0, tired[1] - p.mend);
      if (ate) streak = 0; else { r.hungry++; if (++streak === 4) r.long++; }
      if (trace) log.push({ week: w, up: up.slice(), off, candidate, offered, accepted, blocked,
        came, room, extra, fromShelf, ate, relief, work, hostWork, tired: tired.slice() });
    }
    return Object.assign(r, { log });
  }
  function batch(raw, count, from) {
    const p = normalize(raw), n = count === undefined ? RUNS : count;
    const first = from === undefined ? p.seed : from;
    if (!Number.isInteger(n) || n < 1 || n > 10000 || !Number.isInteger(first) || first < 0 ||
        first + n - 1 > MAX_SEED) throw new Error('invalid ensemble seed range or count');
    const modes = Object.fromEntries(MODES.map(m => [m, blank()]));
    // Count paired losers, not merely difference of means.
    const paired = Object.fromEntries(MODES.slice(1).map(m => [m, { moreHungry: 0, moreVisitorLaid: 0, moreHostLaid: 0, bothNoWorse: 0 }]));
    for (let i = 0; i < n; i++) {
      const q = Object.assign({}, p, { seed: first + i });
      const base = run('alone', q);
      for (const m of MODES) {
        const result = m === 'alone' ? base : run(m, q);
        for (const f of FIELDS) modes[m][f] += result[f];
        if (m !== 'alone') {
          const x = paired[m];
          if (result.hungry > base.hungry) x.moreHungry++;
          if (result.laid > base.laid) x.moreVisitorLaid++;
          if (result.hostLaid > base.hostLaid) x.moreHostLaid++;
          if (result.hungry <= base.hungry && result.laid <= base.laid && result.hostLaid <= base.hostLaid) x.bothNoWorse++;
        }
      }
    }
    return { count: n, first, modes, paired };
  }
  return { Two, WEEKS, RUNS, MAX_SEED, MODES, LABELS, DEFAULTS, PRESETS, FIELDS, normalize, run, batch };
}));
