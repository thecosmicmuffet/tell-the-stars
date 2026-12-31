/* Remembrance. An expectation and an authored answer are different records.
   Synthetic continuation of Missed, not a model of law, grief or persons. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('../missed/model.js'));
  else root.RemembranceModel = make(root.MissedModel);
}(typeof self !== 'undefined' ? self : this, function (M) {
  'use strict';
  const MODES = ['letter', 'witness', 'docket', 'both', 'census', 'shortcut'];
  const STORIES = ['owed', 'released', 'idle'];
  const TICKS = M.TICKS, DEPARTURE = 12, WRITTEN = 4;
  const DEFAULTS = { seed: 41, story: 'mixed', loss: .15, wait: 15, copies: 1, expiry: 30, fields: 2000 };
  const POLICY = {
    letter:   { docket: false, archive: false, census: false },
    witness:  { docket: false, archive: true,  census: false },
    docket:   { docket: true,  archive: false, census: false },
    both:     { docket: true,  archive: true,  census: false },
    census:   { docket: false, archive: true,  census: true },
    shortcut: { docket: true,  archive: true,  census: false, guess: true }
  };
  const ROAD = { letter: 0, deposit: 1, ask: 2, reply: 3 };
  function normalize(input) {
    const p = Object.assign({}, DEFAULTS, input || {});
    function num(k, lo, hi, integer) {
      const v = p[k] === null || p[k] === '' ? NaN : Number(p[k]);
      const c = Math.max(lo, Math.min(hi, Number.isFinite(v) ? v : DEFAULTS[k]));
      p[k] = integer ? Math.round(c) : c;
    }
    num('seed', 0, 0x7fffffff, true); num('loss', 0, 1, false);
    num('wait', 5, 40, true); num('copies', 1, 4, true);
    num('expiry', 5, 60, true); num('fields', 1, 10000, true);
    if (p.story !== 'mixed' && !STORIES.includes(p.story)) throw Error('unknown story');
    return p;
  }
  function run(mode, input, trace) {
    if (!MODES.includes(mode)) throw Error('unknown mode');
    const p = normalize(input), policy = POLICY[mode];
    const story = p.story === 'mixed' ? STORIES[Math.floor(M.keyed(p.seed, 0, 498) * 3)] : p.story;
    const exists = story !== 'idle';
    // The pre-existing docket is an assumption, not an inference from silence.
    // Its only content is which promise is to be checked, not its disposition.
    const expectation = policy.docket && exists ? { id: 'promise-1' } : null;
    const signed = exists ? Object.freeze({ id: 'promise-1', version: 1, status: story, author: 'writer' }) : null;
    let witness = null, known = null, guessed = false, learnedAt = null, missingReplies = 0;
    let t = 0;
    const packets = [], counts = { letter: 0, deposit: 0, ask: 0, reply: 0 }, events = [];
    function log(event, detail) { if (trace) events.push({ t, event, detail }); }
    function post(kind, record) {
      const n = ++counts[kind], road = ROAD[kind];
      const packet = {
        kind, record, sent: t,
        due: t + 1 + Math.floor(M.keyed(p.seed, n, 500 + road) * M.ROAD_MAX),
        lost: M.keyed(p.seed, n, 600 + road) < p.loss
      };
      packets.push(packet);
      log('send ' + kind, packet.lost ? 'lost on the road' : 'arrives at ' + packet.due);
    }
    function valid(record) {
      // Authentication is stipulated: this model has no forgeries or competing versions.
      return record && record.id === 'promise-1' && record.version === 1 &&
        record.author === 'writer' && ['owed', 'released'].includes(record.status);
    }
    function receive(record) {
      if (valid(record) && !known && !guessed) {
        known = record; learnedAt = t;
        log('read signed answer', record.status);
      } else if (valid(record) && guessed) {
        log('late answer ignored', record.status);
      }
    }
    if (expectation) log('docket retained', expectation.id);
    for (t = 1; t <= TICKS; t++) {
      for (const m of packets) {
        if (m.lost || m.due !== t) continue;
        log('arrive ' + m.kind, m.record ? m.record.status : 'no record');
        if (m.kind === 'deposit') { if (valid(m.record)) witness = m.record; }
        else if (m.kind === 'letter') receive(m.record);
        else if (m.kind === 'ask') post('reply', witness);
        else if (m.kind === 'reply') {
          if (!m.record) { missingReplies++; log('archive empty', 'not an answer'); }
          else receive(m.record);
        }
      }
      if (t === WRITTEN && signed) {
        post('letter', signed);
        if (policy.archive) for (let i = 0; i < p.copies; i++) post('deposit', signed);
      }
      if (t === DEPARTURE) log('writer departs', 'cannot send again');
      // The deadline is a deliberate misuse, not a rule of the promise.
      // Arrivals on the same tick are considered first.
      if (policy.guess && expectation && !known && t === DEPARTURE + p.expiry) {
        guessed = true; log('assume release', 'no signed answer');
      }
      if (t >= DEPARTURE && (t - DEPARTURE) % p.wait === 0 && !known && !guessed &&
          (expectation || policy.census)) post('ask', null);
    }
    const status = known ? known.status : guessed ? 'released' : 'unknown';
    const originalSurvives = packets.some(m => (m.kind === 'letter' || m.kind === 'deposit') &&
      !m.lost && m.due <= TICKS);
    const out = {
      mode, story, exists, expectation: !!expectation, archived: !!witness,
      status, certified: !!known, guessed, learnedAt, missingReplies,
      unresolved: exists && status === 'unknown',
      falseRelease: story === 'owed' && guessed,
      luckyRelease: story === 'released' && guessed,
      sourceMissing: exists && !originalSurvives,
      archiveUnread: exists && !!witness && !known,
      counts, letters: Object.values(counts).reduce((a, b) => a + b, 0)
    };
    if (trace) out.events = events;
    return out;
  }
  function ensemble(mode, input) {
    const p = normalize(input);
    const out = { mode, fields: p.fields, real: 0, owed: 0, released: 0, idle: 0,
      certified: 0, unresolved: 0, falseRelease: 0, luckyRelease: 0, sourceMissing: 0,
      archiveUnread: 0, asks: 0, replies: 0, deposits: 0, letters: 0, idleAsks: 0 };
    for (let i = 0; i < p.fields; i++) {
      const r = run(mode, Object.assign({}, p, { seed: (p.seed + i) & 0x7fffffff }));
      out[r.story]++; out.real += +r.exists;
      for (const k of ['certified', 'unresolved', 'falseRelease', 'luckyRelease', 'sourceMissing', 'archiveUnread']) out[k] += +r[k];
      out.asks += r.counts.ask; out.replies += r.counts.reply;
      out.deposits += r.counts.deposit; out.letters += r.letters;
      if (!r.exists) out.idleAsks += r.counts.ask;
    }
    return out;
  }
  return { MODES, STORIES, DEFAULTS, TICKS, DEPARTURE, WRITTEN, normalize, run, ensemble };
}));
