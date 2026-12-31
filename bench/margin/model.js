/* The margin bench — a single collation and a delayed third witness.
 * Uses Copies' alphabet, original, keyed slip mechanism and field identities.
 * Only the evaluator sees ORIGINAL after initialization. The collation and
 * reading functions receive observations, never the original.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../copies/model.js'));
  else root.MarginModel = factory(root.CopiesModel);
}(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';
  const LEN = C.ORIGINAL.length, SIZE = C.LETTERS.length, END = 600;
  const MODES = ['line', 'mark', 'margin', 'complete', 'shelf'];
  const THIRD = ['independent', 'echo', 'absent'];
  const DEFAULTS = Object.freeze({ rate: .001, alike: false, meeting: 300, arrival: 600, slots: 8, third: 'independent', seed: 41 });
  function normalize(raw) {
    const p = {...DEFAULTS, ...raw};
    function number(k, min, max, round) {
      let v = p[k] == null || p[k] === '' ? DEFAULTS[k] : Number(p[k]);
      if (!Number.isFinite(v)) v = DEFAULTS[k];
      p[k] = Math.max(min, Math.min(max, round ? Math.round(v) : v));
    }
    number('rate', 0, C.MAX_RATE, false); number('meeting', 1, END, true);
    number('arrival', p.meeting, END, true); number('slots', 0, LEN, true);
    number('seed', 0, 4294967295, true);
    p.alike = !!p.alike;
    if (!THIRD.includes(p.third)) throw new Error('Unknown later witness: '+p.third);
    return p;
  }
  // A and B stop changing at collation; C drifts independently until delivery.
  // Echo is instead a perfect replay of B's collation snapshot, labeled B.
  function witnesses(raw) {
    const p = normalize(raw), copies = [C.ORIGINAL.slice(), C.ORIGINAL.slice(), C.ORIGINAL.slice()];
    for (let t = 1; t <= p.arrival; t++) {
      for (let i = 0; i < 3; i++) {
        if (i < 2 && t > p.meeting || i === 2 && p.third !== 'independent') continue;
        for (let l = 0; l < LEN; l++) {
          const u = C.keyed(p.seed, t, i*LEN + l);
          if (u < p.rate) {
            const x = copies[i][l];
            copies[i][l] = p.alike ? x ^ 1 : (x + 1 + Math.floor(u / p.rate * (SIZE-1))) % SIZE;
          }
        }
      }
    }
    return { a: copies[0], b: copies[1], later: p.third === 'absent' ? null : {
      source: p.third === 'echo' ? 'B' : 'C', letters: p.third === 'echo' ? copies[1].slice() : copies[2]
    }};
  }
  // No truth input. A is the chosen line, even where B differs. An equality
  // flag lets us reconstruct B's attested value without retaining another
  // symbol. A difference flag alone does not reconstruct B.
  function collate(a, b, mode, slots) {
    if (!MODES.includes(mode)) throw new Error('Unknown mode: '+mode);
    const cap = mode === 'complete' || mode === 'shelf' ? a.length : mode === 'margin' ? slots : 0;
    let used = 0;
    const records = a.map((value, l) => {
      if (mode === 'line') return { a: value, flag: 'unknown', b: null };
      const differs = value !== b[l];
      const keep = mode === 'shelf' || (differs && used < cap);
      if (keep) used++;
      return { a: value, flag: differs ? 'differs' : 'agrees', b: keep ? b[l] : null };
    });
    return { records, used, flags: mode === 'line' || mode === 'shelf' ? 0 : a.length };
  }
  // Only a known, distinct source is counted once. With no two agreeing, A
  // remains the provisional line. Return the available readings as well as
  // the chosen line. A missing B value is not a vote for A or for C.
  function read(record, later) {
    const sources = { A: record.a };
    if (record.flag === 'agrees') sources.B = record.a;
    if (record.b !== null) sources.B = record.b;
    if (later) {
      if (Object.prototype.hasOwnProperty.call(sources,later.source) && sources[later.source] !== later.value)
        throw new Error('Conflicting values from one frozen source');
      sources[later.source] = later.value;
    }
    const counts = new Map();
    for (const value of Object.values(sources)) counts.set(value, (counts.get(value)||0)+1);
    let chosen = record.a, support = counts.get(chosen);
    for (const [value, n] of counts) if (n > support) { chosen = value; support = n; }
    const values = [...counts.keys()];
    return { chosen, support, sources, values, corroborated: support >= 2,
      missingDissent: record.flag === 'differs' && !Object.prototype.hasOwnProperty.call(sources,'B') };
  }
  // An evaluator, not an input to the policies.
  function measure(w, mode, p, trace) {
    const archive = collate(w.a, w.b, mode, p.slots);
    const r = { mode, conflicts: 0, unmarked: 0, lost: 0, primary: 0, coveredBefore: 0,
      slots: archive.used, flags: archive.flags, slotTicks: archive.used*(p.arrival-p.meeting),
      chosen: 0, coveredAfter: 0, alternativesBefore: 0, alternativesAfter: 0, unresolved: 0, supportedWrong: 0, repaired: 0, undone: 0,
      rows: trace ? [] : null };
    for (let l = 0; l < LEN; l++) {
      const truth = C.ORIGINAL[l], record = archive.records[l], diff = w.a[l] !== w.b[l];
      const before = read(record, null);
      const after = read(record, w.later && {source:w.later.source, value:w.later.letters[l]});
      if (diff) { r.conflicts++; if (record.flag==='unknown') r.unmarked++; if (record.b===null) r.lost++; }
      if (record.a === truth) r.primary++;
      if (before.values.includes(truth)) r.coveredBefore++;
      r.alternativesBefore += before.values.length-1;
      r.alternativesAfter += after.values.length-1;
      if (after.chosen===truth) r.chosen++;
      if (after.values.includes(truth)) r.coveredAfter++;
      if (!after.corroborated) r.unresolved++;
      if (after.corroborated && after.chosen!==truth) r.supportedWrong++;
      if (record.a!==truth && after.chosen===truth) r.repaired++;
      if (record.a===truth && after.chosen!==truth) r.undone++;
      if (trace) r.rows.push({l, truth, record, before, after, later: w.later && {source:w.later.source,value:w.later.letters[l]}});
    }
    return r;
  }
  function runAll(raw, trace=false) {
    const p = normalize(raw), w = witnesses(p), modes={};
    for (const m of MODES) modes[m]=measure(w,m,p,trace);
    return {config:p,modes};
  }
  const METRICS=['conflicts','unmarked','lost','primary','coveredBefore','slots','flags','slotTicks','chosen','coveredAfter','alternativesBefore','alternativesAfter','unresolved','supportedWrong','repaired','undone'];
  function batch(raw, count=1000, first=1) {
    const p=normalize(raw), n=Math.max(1,Math.floor(count)), modes={};
    for(const m of MODES) modes[m]=Object.fromEntries(METRICS.map(k=>[k,0]));
    for(let i=0;i<n;i++){
      const r=runAll({...p,seed:(first+i)>>>0});
      for(const m of MODES) for(const k of METRICS) modes[m][k]+=r.modes[m][k];
    }
    for(const m of MODES) for(const k of METRICS) modes[m][k]/=n;
    return {config:p,count:n,first,modes};
  }
  return {LEN,SIZE,END,MODES,THIRD,DEFAULTS,METRICS,LETTERS:C.LETTERS.slice(),WORDS:C.WORDS.slice(),
    normalize,witnesses,collate,read,runAll,batch};
}));
