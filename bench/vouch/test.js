'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const M = require('./model.js');
const cache = {}, C = (o) => { const k = JSON.stringify(o || {}); return cache[k] || (cache[k] = M.compare(o || {})); };
const avg = (e, k) => (e[k] / e.runs).toFixed(2);
const pc = (a, b) => (b ? Math.round(100 * a / b) + '%' : '–');
const cells = (e) => [avg(e, 'right'), avg(e, 'wrong'), avg(e, 'held'), avg(e, 'disputed'), avg(e, 'back'), pc(e.hitBack, e.hitBare), pc(e.back - e.hitBack, e.bare - e.hitBare), avg(e, 'taken')];
const row = (w, e) => '<tr><th scope="row">' + M.NAMES[w] + '</th>' + cells(e).map((x) => '<td>' + x + '</td>').join('') + '</tr>';

const SETS = { t0: { together: 0 }, t1: { together: 1 }, iso: { together: 1, far: 0 }, mix: { together: 1, far: 0.03 }, b6: { together: 1, band: 0.6 },
  b0: { band: 0 }, g3: { group: 3 }, ring: { group: 3, oneway: 1 }, home: { absent: 0 }, s1: { settle: 1 }, s2: { settle: 2 }, l9: { lost: 0.9, together: 0 }, t0b0: { together: 0, band: 0 }, nar: { narrow: 1 } };
function figures() {
  const F = {};
  const put = (pre, c) => { for (const w of M.WAYS) { const e = c[w];
    for (const k of M.FIELDS) F[pre + w + '.' + k] = avg(e, k);
    F[pre + w + '.hit'] = pc(e.hitBack, e.hitBare); F[pre + w + '.oth'] = pc(e.back - e.hitBack, e.bare - e.hitBare); F[pre + w + '.share'] = pc(e.back, e.bare); } };
  put('', C());
  for (const k in SETS) put(k + '.', C(SETS[k]));
  const c = C();
  F.left = avg({ x: c.any.bare - c.any.back, runs: c.any.runs }, 'x');
  F.cost = avg({ x: c.any.back - c.unreturned.back, runs: c.any.runs }, 'x');
  F.saved = avg({ x: c.any.wrong - c.unreturned.wrong, runs: c.any.runs }, 'x');
  const nr = C(SETS.nar);
  F.ncost = avg({ x: nr.any.back - nr.unreturned.back, runs: nr.any.runs }, 'x');
  F.nsaved = avg({ x: nr.any.wrong - nr.unreturned.wrong, runs: nr.any.runs }, 'x');
  let none = 0, most = 0;
  for (let seed = 1; seed <= 1000; seed++) { const r = M.run({ seed, together: 1, way: 'passed' }); if (!r.hitBack) none++; if (r.hitBack / r.hitBare >= 0.6) most++; }
  F.none = String(none); F.most = String(most);
  let words = 0, ret = 0, banded = 0, ties = 0;
  for (let seed = 1; seed <= 1000; seed++) {
    const s = M.story({ seed });
    for (const x of s.c) {
      if (!x.here) continue;
      if (!x.owner) { if (x.by.some((w) => !s.c[w].owner)) banded++; continue; }
      for (const w of x.by) { if (s.c[w].village !== x.village) ties++; if (!x.papers) { words++; if (s.c[w].by.includes(x.id)) ret++; } }
    }
  }
  F.ret = pc(ret, words); F.banded = (banded / 1000).toFixed(2); F.ties = (ties / 1000).toFixed(2);
  return F;
}

const page = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const body = page.slice(0, page.indexOf('<script'));
const prose = body.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
const says = (t) => assert.ok(prose.includes(t), 'the page should say: ' + t);
let n = 0;
function test(name, fn) { fn(); n++; console.log('ok ' + n + ' - ' + name); }

/* A hand-made town. One letter per owner: P papers, b without, - absent. `rivals` lists the things someone else claims;
   rival ids follow the owners in that order. `words` are [speaker, claimant]. */
function S(owners, rivals, words) {
  const c = Array.from(owners, (ch, i) => ({ id: i, thing: i, owner: true, village: i % 2, here: ch !== '-', papers: ch === 'P', by: [] }));
  for (const t of rivals || []) c.push({ id: c.length, thing: t, owner: false, village: -1, here: true, papers: false, by: [] });
  for (const [a, b] of words || []) c[b].by.push(a);
  return { size: owners.length, hit: 0, c };
}
const R = (way, s, p) => M.run(Object.assign({}, p, { way }), true, s);
const to = (way, s, p) => R(way, s, p).to.join(',');

test('runs repeat, and bad input is refused or brought into range', () => {
  assert.deepEqual(M.run({ seed: 9 }, true), M.run({ seed: 9 }, true));
  assert.throws(() => M.run({ way: 'x' })); assert.throws(() => M.compare({}, 0)); assert.throws(() => M.compare({}, 5, M.MAX_SEED));
  const p = M.normalize({ lost: 3, group: 1, band: 'x', far: '', settle: 7 });
  assert.deepEqual([p.lost, p.group, p.band, p.far, p.settle], [1, 2, 0.3, 0.01, 2]);
  for (const lost of [0, 0.1, 0.5, 0.7, 1]) for (const together of [0, 0.5, 1]) {
    const q = M.rates({ lost, together }); assert.ok(Math.abs(q.heavy / 4 + 0.75 * q.light - lost) < 1e-12 && q.heavy <= 1 + 1e-12 && q.light >= -1e-12);
  }
});

test('the town is drawn as described, and the rules don’t read who owns what', () => {
  let heavy = 0, light = 0, near = 0, far = 0, wrongWords = 0, rivals = 0, gone = 0;
  for (let seed = 1; seed <= 400; seed++) {
    const s = M.story({ seed, absent: 0, speak: 1, group: 3, oneway: seed % 2 });
    for (const x of s.c) {
      for (const w of x.by) { assert.ok(w !== x.id && s.c[w].here); if (x.owner) { assert.ok(s.c[w].owner); if (s.c[w].village === x.village) near++; else far++; } }
      if (x.owner) { if (!x.papers) { if (x.village === s.hit) heavy++; else light++; } continue; }
      assert.ok(!x.papers);
      if (!x.here) { assert.equal(x.by.length, 0); continue; }
      rivals++;
      const own = x.by.filter((w) => s.c[w].owner).length, league = x.by.length - own;
      assert.ok(own <= 1); wrongWords += own;
      assert.ok(league === 0 || league === (seed % 2 ? 1 : 2));
    }
    for (const x of M.story({ seed }).c) if (x.owner && !x.here) gone++;
  }
  const close = (a, b, tol) => assert.ok(Math.abs(a - b) < tol, a + ' vs ' + b);
  close(heavy / 4000, 0.9, 0.02); close(light / 12000, 0.5 - 0.4 / 3, 0.02);
  close(near / (400 * 40 * 9), 0.3, 0.01); close(far / (400 * 40 * 30), 0.01, 0.002);
  close(rivals / 16000, 0.4, 0.02); close(wrongWords / rivals, 0.1, 0.015); close(gone / 16000, 0.15, 0.015);
  for (let seed = 1; seed <= 50; seed++) { const u = M.story({ seed }); for (const x of u.c) for (const w of x.by) assert.ok(x.here && u.c[w].here); }
  const s = M.story({ seed: 3 });
  for (const x of M.view(s).c) assert.deepEqual(Object.keys(x).sort(), ['by', 'here', 'id', 'papers', 'thing']);
  const swapped = { size: s.size, hit: s.hit, c: s.c.map((x) => Object.assign({}, x, { owner: !x.owner })) };
  for (const w of M.WAYS) assert.equal(to(w, s), to(w, swapped));
});

test('controls added after review: a narrower rule against returned words, and renumbered claimants', () => {
  const s = S('Pbbb', [], [[0, 1], [1, 0], [2, 3], [3, 2]]);
  assert.equal(to('unreturned', s), '0,-1,-1,-1'); assert.equal(to('unreturned', s, { narrow: 1 }), '0,1,-1,-1');
  for (const w of M.WAYS) if (w !== 'unreturned') assert.deepEqual(M.run({ seed: 5, way: w, narrow: 1 }), M.run({ seed: 5, way: w }));
  // Swap the numbers of every owner and rival. The outcomes, read back by who is who, don't change.
  for (let seed = 1; seed <= 100; seed++) {
    const t = M.story({ seed, group: 3 }), N = t.size, flip = (i) => (i + N) % (2 * N);
    const u = { size: N, hit: t.hit, c: t.c.map((x) => Object.assign({}, x, { id: flip(x.id), by: x.by.map(flip) })).sort((a, b) => a.id - b.id) };
    for (const w of M.WAYS) assert.deepEqual(R(w, u).to.map((i) => (i < 0 ? i : flip(i))), R(w, t).to);
  }
});

test('papers, one witness with papers, and belief passed along', () => {
  const s = S('Pbbb', [0], [[0, 1], [1, 2], [0, 4]]);
  assert.equal(to('papers', s), '0,-1,-1,-1');
  assert.equal(to('once', s), '0,1,-1,-1');
  assert.equal(to('passed', s), '0,1,2,-1');
  assert.equal(R('passed', s).rounds, 2);
  const r = R('passed', s); assert.deepEqual([r.came, r.bare, r.back, r.alone, r.waiting, r.rivals, r.hitBare, r.hitBack], [4, 3, 2, 1, 1, 1, 1, 1]);
  // Owner 1 and rival 4 are both reached. By default owner 1 still passes belief to 2.
  const d = S('Pbb-', [1], [[0, 1], [0, 4], [1, 2]]);
  assert.equal(to('passed', d), '0,-2,2,-1'); assert.equal(to('passed', d, { settle: 1 }), '0,-2,-1,-1'); assert.equal(to('passed', d, { settle: 2 }), '0,-2,-1,-1');
  assert.equal(R('passed', d).unclaimed, 1);
  // Rival 4 is reached a step later than owner 1.
  const l = S('Pbb-', [1], [[0, 1], [0, 2], [2, 4]]);
  assert.equal(to('passed', l), '0,-2,2,-1'); assert.equal(to('passed', l, { settle: 1 }), '0,1,2,-1'); assert.equal(to('passed', l, { settle: 2 }), '0,-2,2,-1');
});

test('hearing anyone, one or two, challenged or not', () => {
  const s = S('bbb-', [1, 2, 3], [[1, 0], [0, 1], [0, 2], [1, 2], [5, 4], [4, 5], [4, 6]]);
  assert.equal(to('any', s), '0,-2,-2,6');
  assert.equal(to('two', s), '-1,-1,2,-1');
  assert.equal(to('challenged', s), '0,-1,2,6');
  const r = R('any', s); assert.deepEqual([r.right, r.wrong, r.held, r.disputed, r.away, r.taken, r.waiting], [1, 1, 2, 2, 1, 0, 2]);
  const t = R('any', S('bb', [0], [[1, 2]]));
  assert.deepEqual([t.wrong, t.taken, t.away], [1, 1, 0]);
});

test('words returned don’t count under the last rule', () => {
  const s = S('bbbb', [], [[0, 1], [1, 0], [1, 2], [2, 3]]);
  assert.equal(to('unreturned', s), '-1,-1,2,3');
  assert.equal(to('any', s), '0,1,2,3');
  const ring = S('bbb', [], [[0, 1], [1, 2], [2, 0]]);
  assert.equal(to('unreturned', ring), '0,1,2');
});

function whole(c) {
  for (const w of M.WAYS) {
    const e = c[w];
    assert.equal(e.right + e.wrong + e.held, 40 * e.runs); assert.equal(e.wrong, e.taken + e.away);
    assert.equal(e.right + e.taken + e.waiting, e.came); assert.equal(e.right - e.back, c.papers.right);
    assert.ok(e.disputed + e.unclaimed <= e.held && e.back <= e.bare - e.alone && e.hitBack <= e.hitBare && e.hitBack <= e.back);
    assert.equal(e.bare, c.papers.bare);
  }
  assert.equal(c.papers.wrong + c.papers.back, 0);
}
test('the counts agree, and what is built in holds', () => {
  whole(C());
  const z = C({ mistaken: 0, band: 0 }); for (const w of M.WAYS) assert.equal(z[w].wrong + z[w].disputed, 0);
  assert.equal(C(SETS.b0).two.wrong, 0); assert.equal(C(SETS.b0).challenged.taken, 0);
  assert.equal(C(SETS.iso).passed.hitBack, 0);
  const m = M.compare({ mistaken: 0 }, 300); assert.equal(m.unreturned.wrong + m.two.wrong + m.passed.wrong, 0); assert.ok(m.any.wrong > 0);
  assert.equal(M.compare({ lost: 0 }, 100).any.right, M.compare({ lost: 0 }, 100).papers.came);
});

const CLAIMS = [["ord counts Of the ", "papers.came", " owners who co"], [" owners who come, ", "papers.bare", " have no paper"], ["as papers returns ", "once.back", " things, but u"], ["gs, but unevenly: ", "once.hit", " in the hardes"], ["t-hit village and ", "once.oth", " elsewhere. Th"], ["t gap. It returns ", "passed.back", " things, 64% i"], ["rns 12.45 things, ", "passed.hit", " in the hardes"], ["ng anyone returns ", "any.back", ", and 75% ther"], ["eturns 12.79, and ", "any.hit", " there. Across"], ["and in the price: ", "any.wrong", " things go to "], ["is heard, against ", "passed.wrong", ". It depends o"], ["n hearing anyone, ", "t0.passed.back", " against 12.76"], ["ne, 13.36 against ", "t0.any.back", ", and gives aw"], ["gives away fewer, ", "t0.passed.wrong", " against 1.16."], ["wer, 0.34 against ", "t0.any.wrong", ". Hearing anyo"], ["cing back reaches ", "t1.passed.hit", " of that villa"], ["nd hearing anyone ", "t1.any.hit", ". If nobody th"], ["cing back reaches ", "iso.passed.hit", ", which follow"], ["n it then returns ", "iso.passed.back", " things on a w"], [" witness, against ", "iso.any.back", ". The 54% is a"], [". At the default, ", "ties", " words are spo"], ["cing back reaches ", "mix.passed.hit", " of the villag"], ["t papers, against ", "mix.any.hit", " for hearing a"], ["cing back returns ", "l9.passed.back", " and hearing a"], ["nd hearing anyone ", "l9.any.back", ". It also depe"], ["ng anyone returns ", "b6.any.back", " against 11.43"], ["rns 11.12 against ", "b6.passed.back", ", and gives aw"], ["3, and gives away ", "b6.any.wrong", " against 0.45."], ["away 2.08 against ", "b6.passed.wrong", ". Distrusting "], [" neighbors, since ", "ret", " of the words "], [" anyone, it saves ", "saved", " things from g"], [" astray and keeps ", "cost", " from their ow"], ["ody is colluding, ", "b0.unreturned.wrong", " against 0.30,"], ["ing, 0.56 against ", "b0.any.wrong", ", because a mi"], ["s rule gives away ", "ring.unreturned.wrong", " things, again"], ["3 things, against ", "ring.any.wrong", " for hearing a"], ["s gives away only ", "two.wrong", " things and re"], ["hings and returns ", "two.back", ". That safety "], ["ng two gives away ", "g3.two.wrong", ", more than th"], ["29, more than the ", "g3.any.wrong", " from hearing "], ["hallenged returns ", "challenged.back", " and gives awa"], ["59 and gives away ", "challenged.wrong", ". Nearly all o"], ["rly all of those, ", "challenged.away", ", belonged to "], ["ees it gives away ", "g3.challenged.wrong", ". Who is left "], [". Who is left out ", "papers.alone", " owners withou"], ["ing anyone leaves ", "left", " owners withou"], ["to absent owners: ", "any.away", " of 1.12 when "], ["t owners: 0.81 of ", "any.wrong", " when anyone i"], ["g returns fall to ", "home.any.wrong", " for hearing a"], ["earing anyone and ", "home.passed.wrong", " for tracing b"], ["ns slightly more, ", "home.passed.back", " against 15.76"], ["re, 16.35 against ", "home.any.back", ". They sought "], ["e: 1), it returns ", "s1.passed.back", " and gives awa"], ["52 and gives away ", "s1.passed.wrong", ". If decisions"], ["gain (settle: 2), ", "s2.passed.back", " and 0.32. Thi"], ["le: 2), 12.33 and ", "s2.passed.wrong", ". Things retur"], ["(together: 0, band: 0), hearing anyone returns ", "t0b0.any.back", " and tracing back "], [" and tracing back ", "t0b0.passed.back", ". So the lead"], ["unlike towns. In ", "none", " of the 1,000 towns"], ["reaches nobody there, and in ", "most", " it reaches"], ["keeps ", "ncost", " things from owners"], ["and saves ", "nsaved", ". The direction"]];

test('every figure on the page comes from the engine', () => {
  const d = M.DEFAULTS;
  assert.deepEqual([M.SIZE, M.VILLAGES, d.lost, d.together, d.absent, d.rival, d.know, d.far, d.speak, d.mistaken, d.band, d.group, d.oneway, d.settle], [40, 4, 0.5, 0.8, 0.15, 0.4, 0.3, 0.01, 0.7, 0.1, 0.3, 2, 0, 0]);
  assert.equal(Math.round(M.rates(d).heavy * 100), 90); assert.equal(Math.round(M.rates(d).light * 100), 37);
  for (const w of M.WAYS) { assert.ok(body.includes(row(w, C()[w])), w); assert.ok(body.includes('<dt>' + M.NAMES[w] + '</dt>'), w); }
  const F = figures();
  for (const [a, k, b] of CLAIMS) says((a + F[k] + b).trim());
});

const hit = (e) => e.hitBack / e.hitBare, oth = (e) => (e.back - e.hitBack) / (e.bare - e.hitBare);
function order(from, count) {
  const K = (o) => (from === 1 && count === 1000 ? C(o) : M.compare(o, count, from));
  const c = K({}); whole(c);
  assert.ok(hit(c.once) < 0.6 * oth(c.once) && hit(c.passed) < oth(c.passed) - 0.08 && hit(c.any) > hit(c.passed) + 0.05);
  assert.ok(Math.abs(hit(c.any) - oth(c.any)) < 0.04);
  assert.ok(c.passed.back > c.once.back && Math.abs(c.any.back - c.passed.back) < count && c.any.wrong > 2 * c.passed.wrong);
  assert.ok(c.any.back - c.unreturned.back > 5 * (c.any.wrong - c.unreturned.wrong));
  assert.ok(c.two.wrong < c.passed.wrong && c.two.back < c.passed.back);
  assert.ok(c.challenged.away > 0.8 * c.challenged.wrong && c.any.away > c.any.taken);
  const e = K(SETS.t0); assert.ok(e.passed.back > e.any.back && e.passed.wrong < e.any.wrong);
  const t = K(SETS.t1); assert.ok(t.any.back > t.passed.back && hit(t.any) > hit(t.passed) + 0.1);
  const i = K(SETS.iso); assert.ok(i.any.back > 1.5 * i.passed.back);
  const m = K(SETS.mix); assert.ok(hit(m.passed) > hit(t.passed) + 0.15 && m.passed.back > m.any.back);
  const l = K(SETS.l9); assert.ok(l.any.back > l.passed.back + 3 * count);
  const b = K(SETS.b6); assert.ok(b.any.back < b.passed.back + 0.3 * count && b.any.wrong > 3 * b.passed.wrong);
  const z = K(SETS.b0); assert.ok(z.unreturned.wrong > z.any.wrong);
  const g = K(SETS.g3); assert.ok(g.two.wrong > g.any.wrong && g.challenged.wrong > c.challenged.wrong);
  const r = K(SETS.ring); assert.ok(r.unreturned.wrong > r.any.wrong);
  const z0 = K(SETS.t0b0); assert.ok(z0.any.back > z0.passed.back);
  const nr = K(SETS.nar), cost = nr.any.back - nr.unreturned.back; assert.ok(cost > 1.5 * (nr.any.wrong - nr.unreturned.wrong) && cost < c.any.back - c.unreturned.back);
  const h = K(SETS.home); assert.ok(h.any.wrong < c.any.wrong / 2 && h.passed.back > h.any.back);
}
test('the order of things on the first thousand', () => order(1, 1000));

if (process.env.VOUCH_ROBUST) {
  test('the same order on towns not used for the page', () => { order(50001, 1000); order(90001, 1000); order(200001, 3000); });
  test('the main findings survive moderate changes', () => {
    for (const o of [{ lost: 0.4 }, { lost: 0.6 }, { together: 0.7 }, { know: 0.25 }, { know: 0.35 }, { speak: 0.6 }, { speak: 0.8 }, { absent: 0.1 }, { absent: 0.2 }, { rival: 0.3 }, { rival: 0.5 }, { mistaken: 0.05 }, { mistaken: 0.2 }, { band: 0.2 }, { band: 0.4 }, { settle: 1 }, { settle: 2 }]) {
      const c = M.compare(o, 600, 70001), tag = JSON.stringify(o); whole(c);
      assert.ok(hit(c.once) < oth(c.once) - 0.2 && c.passed.back > c.once.back, tag);
      assert.ok(hit(c.any) - oth(c.any) > hit(c.passed) - oth(c.passed), tag);
      assert.ok(c.any.wrong > c.passed.wrong, tag);
      assert.ok(c.any.back - c.unreturned.back > 3 * (c.any.wrong - c.unreturned.wrong), tag);
      const g = M.compare(Object.assign({ group: 3 }, o), 600, 70001); assert.ok(g.two.wrong > 3 * c.two.wrong, tag);
    }
  });
  test('the ends of every dial keep the counts whole', () => {
    for (const k of ['lost', 'together', 'absent', 'rival', 'know', 'speak', 'mistaken', 'band']) for (const v of [0, 1]) whole(M.compare({ [k]: v }, 60, 1));
    for (const o of [{ far: 0.2 }, { group: 10, band: 1 }, { group: 4, oneway: 1, band: 1 }, { settle: 2, mistaken: 1, band: 1, group: 4 }, { settle: 1, mistaken: 1 }]) whole(M.compare(o, 100, 1));
  });
}
console.log('all ' + n + ' passed');
