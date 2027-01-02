'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const M = require('./model.js');
const page = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const body = page.slice(0, page.indexOf('<script'));
const prose = body.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
const says = (t) => assert.ok(prose.includes(t), 'the page should say: ' + t);
const cache = {}, C = (o) => { const k = JSON.stringify(o || {}); return cache[k] || (cache[k] = M.compare(o || {})); };
const num = (x) => x.toLocaleString('en-US');
const per = (e, k) => (e.kept ? (e[k] / e.kept).toFixed(1) : '–');
let n = 0;
function test(name, fn) { fn(); n++; console.log('ok ' + n + ' - ' + name); }

/* A hand-made company. `busy` and `call` map a person to the later days affected. */
function S(o) {
  const n = (o.away || '0000').length, W = o.W || 4, bits = (t, d) => Array.from({ length: n }, (_, i) => (t || d.repeat(n))[i] === '1');
  const days = (m) => Array.from({ length: n }, (_, i) => Array.from({ length: W + 1 }, (_, d) => ((m || {})[i] || []).includes(d)));
  return { away: bits(o.away, '0'), wish: bits(o.wish, '1'), yes: bits(o.yes, '1'), friend: o.friend || [1, 2, 3, 0], busy: days(o.busy), call: days(o.call) };
}
const R = (way, o, p) => { const s = S(o); return M.run(Object.assign({ size: s.away.length, window: s.busy[0].length - 1, many: 2 }, p, { way }), true, s); };
const on = (r) => r.log.map((l) => l.off.join('') || '-').join(' ');

test('runs repeat, and bad input is refused or brought into range', () => {
  assert.deepEqual(M.run({ seed: 9 }, true), M.run({ seed: 9 }, true));
  assert.throws(() => M.run({ way: 'x' })); assert.throws(() => M.compare({}, 0)); assert.throws(() => M.compare({}, 5, M.MAX_SEED));
  const p = M.normalize({ size: 99, window: 3, fixed: 9, away: -1, yes: 'x', room: '' });
  assert.deepEqual([p.size, p.fixed, p.away, p.yes, p.room], [20, 3, 0, 0.6, 0]);
  for (const away of [0, 0.1, 0.25, 0.7, 1]) for (const shared of [0, 0.5, 1]) {
    const q = M.rates({ away, shared }); assert.ok(Math.abs(q.heavy / 4 + 0.75 * q.light - away) < 1e-12 && q.heavy <= 1 + 1e-12 && q.light >= -1e-12);
  }
  const s = M.story({ seed: 4 }); s.friend.forEach((f, i) => assert.ok(f !== i && f >= 0 && f < 8));
});

test('letting it go, and the next free day', () => {
  const o = { away: '1100', busy: { 0: [1] }, call: { 1: [1] } };
  const a = R('none', o); assert.equal(on(a), '23 - - - -'); assert.deepEqual([a.away, a.wanted, a.kept], [2, 2, 0]);
  const b = R('next', o); assert.equal(on(b), '23 - 01 - -'); assert.deepEqual([b.kept, b.beside, b.chosen, b.waited, b.company, b.own], [2, 2, 1, 4, 2, 2]);
  const c = R('next', { away: '1100', wish: '0111' }); assert.equal(on(c), '23 1 - - -'); assert.equal(c.alone, 1);
  assert.equal(R('none', {}).whole, 1);
});

test('one later day gathers those who missed', () => {
  const o = { away: '1110', busy: { 0: [1], 2: [2, 3, 4] } };
  assert.equal(on(R('second', o)), '3 12 - - -'); // a tie goes to the earlier day
  const p = { away: '1110', busy: { 0: [1, 2] }, call: { 2: [3] } };
  const r = R('second', p); assert.equal(on(r), '3 - - 01 -'); assert.equal(r.kept, 2);
  assert.equal(on(R('second', p, { fixed: 1 })), '3 12 - - -');
  assert.equal(R('second', { away: '1000', busy: { 0: [1, 2, 3, 4] } }).kept, 0);
});

test('a companion is asked and may refuse', () => {
  const o = { away: '1000', busy: { 1: [1] } };
  const r = R('invite', o); assert.equal(on(r), '123 - 01 - -'); assert.deepEqual([r.chosen, r.lent, r.own, r.declined], [1, 1, 1, 0]);
  const d = R('invite', Object.assign({ yes: '1011' }, o)); assert.equal(on(d), '123 0 - - -'); assert.deepEqual([d.declined, d.alone, d.lent], [1, 1, 0]);
  const e = R('invite', { away: '1100', wish: '1011' }); assert.equal(on(e), '23 0 - - -'); assert.equal(e.declined, 0);
  // 1 takes day 1 with 2, then comes back on day 2 for 0.
  const f = R('invite', { away: '1100', busy: { 0: [1] }, yes: '1100' }); assert.equal(on(f), '23 1 01 - -'); assert.deepEqual([f.kept, f.own, f.chosen], [2, 3, 1]);
  assert.equal(on(R('invite', o, { room: 1 })), '123 0 - - -');
  assert.equal(on(R('invite', { away: '1000', call: { 1: [1] } })), '123 0 - - -');
});

test('everyone who kept the first day can be invited back', () => {
  const o = { away: '1000', yes: '1101', busy: { 1: [1] } };
  const r = R('again', o); assert.equal(on(r), '123 - 013 - -'); assert.deepEqual([r.lent, r.declined, r.company], [2, 1, 2]);
  assert.equal(R('again', { away: '1000' }).whole, 1);
  const z = R('again', { away: '1000', wish: '0111', yes: '0000' }); assert.equal(z.declined + z.lent, 0);
  assert.equal(on(R('again', o, { room: 2 })), '123 03 - - -');
});

test('moving the whole day can displace someone', () => {
  const o = { away: '1100', wish: '1011', busy: { 3: [1, 2, 3, 4] } };
  const r = R('move', o); assert.equal(on(r), '- 012 - - -'); assert.deepEqual([r.moved, r.kept, r.lost, r.own + r.lent, r.company], [1, 1, 1, 0, 2]);
  assert.equal(on(R('move', o, { room: 1 })), '- 012 - - -');
  assert.equal(on(R('move', { away: '1100', busy: { 3: [1] } }, { room: 2 })), '- - 0123 - -');
  assert.equal(on(R('move', { away: '1000' })), '123 - - - -');
  assert.equal(R('move', { away: '1100', call: { 2: [1] } }).lost, 1);
});

function whole(c) {
  for (const w of M.WAYS) {
    const e = c[w];
    assert.equal(e.away, c.none.away); assert.equal(e.wanted, c.none.wanted);
    assert.ok(e.kept <= e.wanted && e.wanted <= e.away && e.chosen <= e.beside); assert.equal(e.beside + e.alone, e.kept);
    assert.ok(e.whole >= c.none.whole);
    if (w !== 'move') assert.ok(e.own >= e.kept && e.lost + e.moved === 0); else assert.equal(e.own + e.lent, 0);
    if (w !== 'invite') assert.ok(e.own <= e.kept);
    if (w !== 'invite' && w !== 'again') assert.equal(e.lent + e.declined, 0);
  }
  assert.equal(c.none.kept, 0);
}
test('the counts agree, and nobody who refused or was unavailable is there', () => {
  whole(C());
  for (let seed = 1; seed <= 300; seed++) for (const way of M.WAYS) for (const room of [0, 3]) {
    const q = { seed, way, room }, s = M.story(q), r = M.run(q, true, s);
    for (const l of r.log.slice(1)) {
      if (room && !r.moved) assert.ok(l.off.length <= room);
      for (const i of l.off) { assert.ok(!s.busy[i][l.day] && !s.call[i][l.day]); if (!r.moved) assert.ok(s.away[i] ? s.wish[i] : s.yes[i]); }
    }
  }
  const z = C({ away: 0 }); for (const w of M.WAYS) assert.equal(z[w].whole, 1000);
});

function figures() {
  const c = C(), F = {};
  const put = (pre, c) => { for (const w of M.WAYS) { for (const k of M.FIELDS) F[pre + w + '.' + k] = num(c[w][k]); F[pre + w + '.co'] = per(c[w], 'company'); F[pre + w + '.wa'] = per(c[w], 'waited'); } };
  put('', c);
  F.unwanted = num(c.none.away - c.none.wanted);
  F.extra = num(c.invite.own - c.invite.kept);
  F.more = num(c.again.whole - c.none.whole);
  put('s0.', C({ shared: 0 })); put('s8.', C({ shared: 0.8 })); put('fx.', C({ fixed: 5 })); put('w3.', C({ window: 3 }));
  put('y1.', C({ yes: 1 })); put('m2.', C({ many: 2 })); put('r2.', C({ room: 2 }));
  const y = C({ yes: 1 }); F.y1more = num(y.again.whole - y.none.whole);
  let only = 0, onlyAlone = 0, multi = 0, outside = 0, inside = 0, asked = 0, mutual = 0;
  for (let seed = 1; seed <= 1000; seed++) {
    const s = M.story({ seed }), w = [];
    s.away.forEach((a, i) => { if (a && s.wish[i]) w.push(i); });
    if (w.length === 1) { only++; onlyAlone += M.run({ way: 'second' }, false, s).alone; }
    const cnt = {};
    for (const l of M.run({ way: 'invite' }, true, s).log.slice(1)) for (const i of l.off) if (!s.away[i]) cnt[i] = (cnt[i] || 0) + 1;
    for (const k in cnt) if (cnt[k] > 1) multi++;
    for (const i of w) { const f = s.friend[i]; if (!s.away[f]) asked++; else if (s.wish[f]) mutual++; }
    const m = M.run({ way: 'move' }, false, s); if (m.moved) inside += m.wanted; else outside += m.wanted;
  }
  Object.assign(F, { only, onlyAlone, multi, outside, inside, asked, mutual });
  for (const k of ['only', 'onlyAlone', 'multi', 'outside', 'inside', 'asked', 'mutual']) F[k] = num(F[k]);
  F.other = num(onlyAlone === c.second.alone ? 0 : c.second.alone - onlyAlone);
  return F;
}
const cells = (e) => [num(e.kept), num(e.beside), num(e.chosen), per(e, 'company'), per(e, 'waited'), num(e.own), num(e.lent), num(e.lost), num(e.whole)];
function row(w, e) { return '<tr><th scope="row">' + M.NAMES[w] + '</th>' + cells(e).map((x) => '<td>' + x + '</td>').join('') + '</tr>'; }

const CLAIMS = [["s, seeds 1–1,000. ", "none.away", " people were c"], ["e called away and ", "none.wanted", " of them wante"], ["ree day gives all ", "next.kept", " a day, after "], [" a day, after ", "next.wa", " days on avera"], [" days on average. ", "next.alone", " of them spend"], ["end it alone, and ", "next.chosen", " happen to spe"], ["hes fewer people, ", "second.kept", ", but each has"], [", but each has ", "second.co", " others there "], [" there instead of ", "next.co", "."], ["y one wanting it. ", "only", " people were i"], [" they account for ", "onlyAlone", " of the "], [" of the ", "second.alone", " who kept it a"], ["ne companion puts ", "invite.chosen", " people with t"], [" they wanted, for ", "invite.lent", " days given by"], ["veryone back gets ", "again.chosen", " for "], [" for ", "again.lent", " days. Invitin"], ["ring more people: ", "again.co", " others on ave"], ["n average against ", "invite.co", "."], ["sts nobody extra. ", "mutual", " of those who "], [" position. Of the ", "asked", " who asked som"], ["pt the first day, ", "invite.declined", " were refused."], ["veral people, and ", "multi", " gave more tha"], ["ssed it also took ", "extra", " extra days wh"], ["from, asking gets ", "w3.invite.kept", " people a day "], ["ext free one gets ", "w3.next.kept", "."], ["red later day has ", "s0.second.co", " others there."], ["gether, they have ", "s8.second.co", ". The days oth"], ["s asked fall from ", "s0.invite.lent", " to "], [" to ", "s8.invite.lent", ", because more"], [" the first day at ", "none.whole", " occasions. In"], ["veryone back adds ", "more", ". Even if ever"], ["pted it adds only ", "y1more", ", for "], [", for ", "y1.again.lent", " days given, s"], ["nyone. It happens ", "move.moved", " times, and "], [" times, and ", "move.kept", " of the "], [" of the ", "inside", " people it cov"], ["t their day, with ", "move.co", " others there."], ["others there. But ", "move.lost", " people who co"], [" lose it, and the ", "outside", " who wanted a "], [" are away reaches ", "m2.move.kept", " and displaces"], [" and displaces ", "m2.move.lost", "."], ["nce as the fifth, ", "fx.move.lost", " are displaced"], ["later day reaches ", "fx.second.kept", "."], ["later day reaches ", "r2.second.kept", " people, and i"], ["veryone back puts ", "r2.again.chosen", " with their co"], ["ion still manages ", "r2.invite.chosen", ", because pair"], ["es no effort. The ", "unwanted", " who didn’t wa"]];

test('every figure on the page comes from the engine', () => {
  const d = M.DEFAULTS;
  assert.deepEqual([d.size, d.away, d.shared, d.wish, d.window, d.busy, d.call, d.yes, d.many, d.room, d.fixed], [8, 0.25, 0.5, 0.8, 10, 0.3, 0.08, 0.6, 4, 0, 0]);
  assert.deepEqual(M.rates(d), { heavy: 0.625, light: 0.125 });
  for (const w of M.WAYS) { assert.ok(body.includes(row(w, C()[w])), w); assert.ok(body.includes('<dt>' + M.NAMES[w] + '</dt>'), w); }
  const F = figures();
  for (const [a, k, b] of CLAIMS) says((a + F[k] + b).trim());
  assert.equal(F['next.kept'], F['none.wanted']);
});

test('equal attempts and companion-minded dates, the round 17 controls', () => {
  assert.deepEqual([M.DEFAULTS.once, M.DEFAULTS.aim], [0, 0]);
  const o = { away: '1000', call: { 0: [1] } };
  assert.equal(on(R('next', o)), '123 - 0 - -'); assert.equal(on(R('next', o, { once: 1 })), '123 - - - -');
  assert.equal(on(R('invite', o)), '123 1 01 - -'); assert.equal(on(R('invite', o, { once: 1 })), '123 1 - - -');
  // Person 0 wants 1, who is busy on day 1. Two guests are free on day 1 and one on day 2.
  const t = { W: 2, away: '1000', busy: { 1: [1], 2: [2], 3: [2] } };
  assert.equal(on(R('again', t)), '123 023 -'); assert.equal(on(R('again', t, { aim: 1 })), '123 - 01');
  const a = M.compare({ once: 1 }), b = M.compare({ once: 1, aim: 1 }), e = M.compare({ once: 1, aim: 2 }), g = M.compare({ once: 1, aim: 1 }, 5000, 100001);
  says('With one attempt each (once: 1), it’s ' + a.invite.chosen + ' against ' + a.again.chosen + '.');
  says('(aim: 1), it’s ' + b.invite.chosen + ' against ' + b.again.chosen + ', and ' + e.again.chosen + ' if');
  says('is ' + Math.round(g.invite.chosen / 5) + ' against ' + Math.round(g.again.chosen / 5) + ' per thousand');
  says('with one attempt, ' + a.invite.lent + ' days given by others against ' + num(a.again.lent));
  const lost = (from) => { let x = 0; for (let seed = from; seed < from + 20000; seed++) x += M.run({ way: 'move', seed }).lost; return Math.round(x / 20); };
  says('It displaces ' + lost(1) + ' per thousand over seeds 1–20,000 and ' + lost(100001) + ' over seeds 100,001–120,000.');
});

function order(from, count) {
  const K = (o) => (from === 1 && count === 1000 ? C(o) : M.compare(o, count, from)), co = (e) => e.company / e.kept;
  const c = K({}); whole(c);
  assert.ok(c.next.kept >= c.invite.kept && c.invite.kept > c.second.kept);
  assert.ok(co(c.next) < co(c.second) && co(c.second) < co(c.again) && co(c.again) < co(c.move));
  assert.ok(c.invite.chosen > c.again.chosen && c.again.lent > 3 * c.invite.lent);
  assert.ok(c.again.whole - c.none.whole < count * 0.03 && c.move.whole - c.none.whole > count * 0.03);
  const a = K({ shared: 0 }), b = K({ shared: 0.8 });
  assert.ok(co(b.second) > 2 * co(a.second) && b.invite.lent < a.invite.lent / 2);
  const w = K({ window: 3 }); assert.ok(w.next.kept - w.invite.kept > count * 0.05);
  const f = K({ fixed: 5 }); assert.ok(f.move.lost > 2 * c.move.lost);
  const r = K({ room: 2 }); assert.ok(r.invite.chosen > 3 * r.again.chosen);
}
test('the order of things on the first thousand', () => order(1, 1000));

if (process.env.OCCASION_ROBUST) {
  test('the same order on occasions not used for the page', () => { order(50001, 1000); order(90001, 1000); order(200001, 4000); });
  test('the findings survive moderate changes', () => {
    for (const o of [{ away: 0.15 }, { away: 0.35 }, { shared: 0.3 }, { shared: 0.7 }, { wish: 0.6 }, { wish: 1 }, { window: 7 }, { window: 14 }, { busy: 0.2 }, { busy: 0.4 }, { call: 0.04 }, { call: 0.15 }, { yes: 0.4 }, { yes: 0.8 }]) {
      const c = M.compare(o, 800, 70001), tag = JSON.stringify(o); whole(c);
      assert.ok(c.invite.chosen > c.again.chosen && c.again.lent > 2 * c.invite.lent, tag);
      assert.ok(c.again.company / c.again.kept > c.invite.company / c.invite.kept, tag);
      assert.ok(c.second.company / c.second.kept > c.next.company / c.next.kept, tag);
      assert.ok(c.next.kept > c.second.kept, tag);
    }
  });
  test('the ends of every dial keep the counts whole', () => {
    for (const o of [{ size: 2 }, { size: 20 }, { away: 1 }, { shared: 1 }, { wish: 0 }, { window: 1 }, { window: 30 }, { busy: 0 }, { busy: 1 }, { call: 1 }, { yes: 0 }, { many: 1 }, { room: 1 }, { fixed: 10 }]) whole(M.compare(o, 200, 80001));
  });
}
console.log('all ' + n + ' passed');
