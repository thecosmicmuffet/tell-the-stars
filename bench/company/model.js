/* Company: a word's numbered seat, its occurrence, its company, and its
   expression can part. Synthetic edits of Place's Samuel text; not a
   reconstruction of manuscript descent. Identity tags are stipulated. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('../place/model.js'));
  else root.CompanyModel = make(root.PlaceModel);
}(typeof self !== 'undefined' ? self : this, function (P) {
  'use strict';
  const WORLDS = ['still', 'move', 'replace', 'copy', 'fork', 'split', 'alter'];
  const WAYS = ['slot', 'word', 'near', 'nearest', 'tag', 'company'];
  const METRICS = ['delivered', 'address', 'occurrence', 'company', 'expression', 'other', 'returned'];
  const DEFAULTS = { seed: 41, width: 4, fields: 1000 };
  const HOME = P.SAMUEL.flatMap((v, i) => v.split(' ').map(word => ({word, verse: i + 1})))
    .map((w, id) => Object.freeze({...w, id}));
  Object.freeze(HOME);
  const spans = {};
  function validStarts(width) {
    if (!spans[width]) spans[width] = HOME.flatMap((w, i) =>
      HOME[i + width - 1]?.verse === w.verse ? [i] : []);
    return spans[width];
  }
  function num(value, fallback, lo, hi) {
    const x = Number(value);
    return value == null || !Number.isFinite(x) ? fallback : Math.max(lo, Math.min(hi, Math.trunc(x)));
  }
  function normalize(raw = {}) {
    return {seed: num(raw.seed, 41, 0, 0xffffffff), width: num(raw.width, 4, 2, 6),
      fields: num(raw.fields, 1000, 1, 10000)};
  }
  function envelope(base, start, width) {
    const span = base.slice(start, start + width), offset = Math.floor(width / 2);
    return {start, width, offset, home: start + offset, id: span[offset].id,
      expected: span[offset].word, phrase: span.map(w => w.word), ids: span.map(w => w.id),
      verse: span[0].verse};
  }
  function histories(base, start, width, dest) {
    if (start < 0 || start + width > base.length || dest < 0 ||
        dest > base.length - width || dest === start || width < 2) throw Error('invalid edit');
    const phrase = base.slice(start, start + width);
    const fresh = Math.max(...base.map(w => w.id)) + 1;
    const copies = phrase.map((w, i) => ({...w, id: fresh + i}));
    const remainder = [...base.slice(0, start), ...base.slice(start + width)];
    const insert = (xs, at, words) => [...xs.slice(0, at), ...words, ...xs.slice(at)];
    const gap = dest < start ? dest : dest + width;
    const offset = Math.floor(width / 2);
    const changed = base.slice(), old = changed[start + offset];
    changed[start + offset] = {...old,
      word: P.ALEFBET[(P.ALEFBET.indexOf(old.word[0]) + 1) % P.ALEFBET.length] + old.word.slice(1)};
    // Paired counterfactuals: equal visible texts, unequal occurrence histories.
    return {
      still: base.slice(),
      move: insert(remainder, dest, phrase),
      replace: insert(remainder, dest, copies),
      copy: insert(base, gap, copies),
      fork: insert(insert(remainder, start, copies), gap, phrase),
      split: [...base.slice(0, start), ...base.slice(start + 1), base[start]],
      alter: changed
    };
  }
  function matchingStarts(words, phrase) {
    const hits = [];
    for (let i = 0; i <= words.length - phrase.length; i++) {
      if (phrase.every((w, j) => words[i + j] === w)) hits.push(i);
    }
    return hits;
  }
  function companyAt(tags, q, at) {
    return q.ids.every((id, j) => tags[at - q.offset + j] === id);
  }
  function resolve(way, words, q, hits, tags) {
    // The four non-tag policies use received words and numbered positions,
    // with the message's phrase/expected word and old seat as applicable.
    // They never see the evaluator's occurrence tags.
    if (way === 'slot') return q.home < words.length ? q.home : -1;
    if (way === 'word') return words[q.home] === q.expected ? q.home : -1;
    if (way === 'near') return hits.length === 1 ? hits[0] + q.offset : -1;
    if (way === 'nearest') {
      let best = -1, distance = Infinity, tie = false;
      for (const hit of hits) {
        const at = hit + q.offset, d = Math.abs(at - q.home);
        if (d < distance) { best = at; distance = d; tie = false; }
        else if (d === distance) tie = true;
      }
      return tie ? -1 : best;
    }
    const at = tags.indexOf(q.id);
    if (at < 0 || tags.lastIndexOf(q.id) !== at) return -1;
    if (way === 'tag') return at;
    if (way === 'company') return companyAt(tags, q, at) &&
      q.ids.every(id => tags.indexOf(id) === tags.lastIndexOf(id)) ? at : -1;
    throw Error('unknown way: ' + way);
  }
  function evaluate(line, q) {
    const words = line.map(w => w.word), tags = line.map(w => w.id);
    const hits = matchingStarts(words, q.phrase), out = {};
    for (const way of WAYS) {
      const at = resolve(way, words, q, hits, way === 'tag' || way === 'company' ? tags : undefined);
      const delivered = at >= 0, occurrence = delivered && tags[at] === q.id;
      out[way] = {at, delivered: +delivered, address: +(delivered && at === q.home),
        occurrence: +occurrence, company: +(delivered && companyAt(tags, q, at)),
        expression: +(delivered && q.phrase.every((w, j) => words[at - q.offset + j] === w)),
        other: +(delivered && !occurrence), returned: +!delivered};
    }
    return {out, hits, actual: tags.indexOf(q.id)};
  }
  function field(raw = {}, trace = false) {
    const p = normalize(raw), starts = validStarts(p.width);
    const start = starts[Math.floor(P.keyed(p.seed, 0, 301) * starts.length)];
    // All gaps in the remainder except the gap from which the phrase came.
    let dest = Math.floor(P.keyed(p.seed, 0, 302) * (HOME.length - p.width));
    if (dest >= start) dest++;
    const q = envelope(HOME, start, p.width), lines = histories(HOME, start, p.width, dest);
    const worlds = {};
    for (const w of WORLDS) {
      worlds[w] = evaluate(lines[w], q);
      if (trace) worlds[w].line = lines[w];
    }
    return {q, dest, worlds};
  }
  function ensemble(raw = {}) {
    const p = normalize(raw), totals = {};
    for (const w of WORLDS) {
      totals[w] = {};
      for (const way of WAYS) totals[w][way] = Object.fromEntries(METRICS.map(m => [m, 0]));
    }
    for (let i = 0; i < p.fields; i++) {
      const f = field({...p, seed: (p.seed + i) >>> 0});
      for (const w of WORLDS) for (const way of WAYS) for (const m of METRICS)
        totals[w][way][m] += f.worlds[w].out[way][m];
    }
    return {fields: p.fields, totals};
  }
  function verse45() {
    const base = P.SAMUEL[44].split(' ').map((word, id) => ({word, id, verse: 45}));
    const q = envelope(base, 0, 4), lines = histories(base, 0, 4, 4);
    return {base, q, line: lines.move, ...evaluate(lines.move, q)};
  }
  return {WORLDS, WAYS, METRICS, DEFAULTS, HOME, normalize, envelope, histories,
    matchingStarts, resolve, evaluate, field, ensemble, verse45};
}));
