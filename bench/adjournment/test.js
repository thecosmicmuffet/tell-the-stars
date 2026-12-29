'use strict';
const assert = require('node:assert/strict');
const M = require('./model.js');
const D = require('../dispute/model.js');
const R = require('../rest/model.js');
let checks = 0;
function check(name, fn) { fn(); checks++; console.log('ok - ' + name); }
const near = (actual, expected, eps = 1e-9) => assert.ok(Math.abs(actual - expected) <= eps, actual + ' ≠ ' + expected);
const sum = (r, k) => r.A[k] + r.B[k];
const rounded = (x, places = 3) => Number(x.toFixed(places));
const memo = new Map();
function E(c, w) {
  const k = c + ':' + w;
  if (!memo.has(k)) memo.set(k, M.ensemble(w, M.preset(c), 1000));
  return memo.get(k);
}
check('floor and keyed draws match Dispute; unbounded forecast when recovery cannot reach floor', () => {
  const p = M.normalize();
  near(M.floorOf(p), .4230769230769231);
  assert.equal(M.forecast(.3, .5, .45, p), Infinity);
  assert.equal(M.forecast(.5, .5, .45, p), 0);
  for (let seed = 1; seed <= 24; seed++) for (let t = 1; t <= 100; t++)
    for (let event = 0; event < 6; event++) assert.equal(M.keyed(seed, t, event), D.keyed(seed, t, event));
});
check('voiced matches Rest open hand traces in funded, finite-date default honest and pessimistic cases', () => {
  for (const c of ['honest', 'revisable']) for (let seed = 1; seed <= 24; seed++) {
    const input = { ...M.preset(c), seed };
    const n = M.run('voiced', input, true), old = R.run('open', input, true);
    assert.equal(sum(n, 'unfinancedGift'), 0);
    assert.deepEqual(n.series.map(x => x.A), old.seriesA);
    assert.deepEqual(n.series.map(x => x.B), old.seriesB);
  }
});
check('one steadfast petitioner: exact rounded means and request counts, no gifts nor revisions', () => {
  const expected = [
    [.606, .606, 0, 0], [.532, .557, 100, 100], [.478, .606, 100, 100],
    [.532, .606, 100, 0], [.606, .606, 0, 0]
  ];
  M.WORLDS.forEach((w, i) => {
    const r = E('one', w);
    assert.deepEqual([rounded(r.A.tail), rounded(r.B.tail), sum(r, 'requests'), sum(r, 'answers')], expected[i]);
    assert.equal(r.rooted, 0); assert.equal(sum(r, 'reopened'), 0);
  });
  const o = E('one', 'optional'), a = E('one', 'adjourned'), b = E('one', 'posted');
  assert.equal(sum(o, 'unanswered'), 100); near(o.A.paidRequest, .6); near(o.B.paidAnswer, 0);
  assert.equal(sum(a, 'filtered'), 100); near(sum(a, 'paidRequest') + sum(a, 'paidAnswer'), 0);
  near(b.A.paidAnswer, .4); near(b.B.paidAnswer, 0);
});
check('two steadfast petitioners: posting shifts the bill but not its pair total', () => {
  for (const w of ['shared', 'posted']) {
    const r = E('both', w);
    assert.deepEqual([rounded(r.A.tail), rounded(r.B.tail), sum(r, 'requests'), sum(r, 'answers')], [.478, .478, 200, 200]);
    near(sum(r, 'paidRequest') + sum(r, 'paidAnswer'), 2);
  }
  const o = E('both', 'optional'), a = E('both', 'adjourned');
  assert.deepEqual([rounded(o.A.tail), rounded(o.B.tail), sum(o, 'unanswered')], [.532, .532, 200]);
  assert.deepEqual([rounded(a.A.tail), rounded(a.B.tail), sum(a, 'requests')], [.606, .606, 0]);
});
check('revisable pair: requests, answers, invitations, roots, splits and drained counts in the page', () => {
  for (const [w, expected] of Object.entries({
    voiced: [0, 0, 0, 0, 0, 0],
    shared: [108.359, 108.359, 0, 84.92, 818, 921],
    optional: [109.333, 27.394, 2.839, 84.18, 831, 895],
    adjourned: [25.196, 25.196, 2.258, 89.14, 869, 907]
  })) {
    const r = E('revisable', w);
    assert.deepEqual([rounded(sum(r, 'requests')), rounded(sum(r, 'answers')),
      rounded(sum(r, 'reopened')), rounded(r.rooted, 2), r.split, r.drained], expected);
  }
  assert.equal(rounded(sum(E('revisable', 'optional'), 'unanswered')), 81.939);
  assert.equal(rounded(sum(E('revisable', 'adjourned'), 'unanswered')), 0);
});
check('second seed interval reproduces direction, not the exact numbers', () => {
  for (const [w, expected] of Object.entries({optional: [112.036, 28.614, 81.868, 838, 909],
    adjourned: [25.77, 25.77, 87.471, 884, 921]})) {
    const r = M.ensemble(w, M.preset('revisable'), 1000, 1001);
    assert.deepEqual([rounded(sum(r, 'requests')), rounded(sum(r, 'answers')), rounded(r.rooted), r.split, r.drained], expected);
  }
});
check('honest pair: closure does not cure the directional drain', () => {
  assert.equal(E('honest', 'voiced').drained, 959);
  assert.equal(E('honest', 'adjourned').drained, 947);
  assert.equal(E('honest', 'adjourned').split, 909);
});
check('funded gifts, paid fees, rooted/rotted/in-flight accounting, full trace bounds', () => {
  for (const c of Object.keys(M.PRESETS)) for (const w of M.WORLDS) for (let seed = 1; seed <= 32; seed++) {
    const r = M.run(w, { ...M.preset(c), seed }, true), p = r.p;
    assert.equal(sum(r, 'gave'), sum(r, 'rooted') + sum(r, 'rotted') + r.inflight);
    assert.equal(sum(r, 'requests'), sum(r, 'answers') + sum(r, 'unanswered'));
    for (const S of [r.A, r.B]) {
      near(S.paidGift, S.gave * p.draw * p.mass);
      near(S.paidRequest, S.requests * p.requestPrice);
      near(S.paidNotice, S.reopened * p.noticePrice);
      assert.ok(S.paidNo >= 0 && S.paidNo <= S.noes * p.noPrice + 1e-9);
      assert.ok(r.series.every(x => x[S.id] >= 0 && x[S.id] <= p.max));
      const billed = r.events.filter(e => e.kind === 'answer' && e.payer === S.id);
      near(S.paidAnswer, billed.length * p.answerPrice);
      if (!S.ask) assert.equal(S.requests, 0);
    }
    if (w === 'adjourned') assert.equal(sum(r, 'declined'), 0);
    if (w === 'posted') assert.equal(sum(r, 'unfinancedAnswer'), 0);
  }
});
check('event audit: only author changes the date; tickets unique, consumed once, invalid after expiry', () => {
  let reopen = 0, longer = 0, shorter = 0;
  for (const w of M.WORLDS) for (const c of Object.keys(M.PRESETS)) for (let seed = 1; seed <= 32; seed++) {
    const r = M.run(w, { ...M.preset(c), seed }, true);
    const live = new Map(), used = new Set(), tickets = new Set(), requests = new Set();
    const permissions = new Set();
    for (const e of r.events) {
      const prefix = e.lease && e.lease.split(':')[0];
      if (e.kind === 'no') {
        assert.equal(prefix, e.author); assert.ok(!live.has(e.author));
        live.set(e.author, { id: e.lease, until: e.until, hold: e.hold, ticket: 0 });
      } else if (e.kind === 'invite') {
        const L = live.get(e.author), key = e.lease + '/' + e.ticket;
        assert.equal(prefix, e.author); assert.equal(L.id, e.lease);
        assert.ok(!L.hold && !L.ticket && e.t < L.until && !tickets.has(key));
        tickets.add(key); L.ticket = e.ticket;
        if (e.again) {
          reopen++;
          assert.ok(e.t - e.previousReview >= r.p.reviewGap);
          assert.ok(Math.abs(e.reading - e.previousReading) >= r.p.reviewDelta);
        } else assert.equal(e.ticket, 1);
      } else if (e.kind === 'request') {
        const L = live.get(e.to), key = e.from + '/' + e.t;
        assert.equal(L.id, e.lease); assert.ok(e.t < L.until && !requests.has(key));
        requests.add(key);
        if (w === 'adjourned') assert.ok(e.ticket > 0);
        if (e.ticket) {
          const tk = e.lease + '/' + e.ticket;
          assert.equal(L.ticket, e.ticket); assert.ok(tickets.has(tk) && !used.has(tk));
          used.add(tk); L.ticket = 0;
        }
      } else if (e.kind === 'answer') {
        const L = live.get(e.author);
        assert.equal(prefix, e.author); assert.equal(L.id, e.lease);
        assert.equal(e.old, L.until); assert.ok(requests.has(e.challenger + '/' + e.t));
        assert.equal(e.payer, w === 'posted' ? e.challenger : e.author);
        if (L.hold) assert.equal(e.until, e.old);
        if (w === 'optional' || w === 'adjourned') assert.ok(used.has(e.lease + '/' + e.ticket));
        if (e.until > e.old) longer++;
        if (e.until < e.old) shorter++;
        if (e.until === e.t) { live.delete(e.author); permissions.add(e.lease + '/' + e.t); }
        else L.until = e.until;
      } else if (e.kind === 'expiry') {
        const L = live.get(e.author);
        assert.equal(L.id, e.lease); assert.ok(e.t >= L.until);
        live.delete(e.author);
      } else if (e.kind === 'gift') {
        assert.ok(!live.has(e.to));
        if (e.permission) {
          const k = e.permission + '/' + e.t;
          assert.ok(permissions.delete(k));
          assert.equal(e.permission.split(':')[0], e.to);
        }
      }
    }
  }
  assert.ok(reopen > 0 && longer > 0 && shorter > 0, 'all three mechanisms exercised');
});
check('no funds means no gift or fictitious answer; a delivered ticket cannot be retried without fresh invitation', () => {
  const p = { ...M.preset('revisable'), ticks: 50, startA: .9, startB: 0, fallowA: .9,
    fallowB: .01, everyB: 0, askB: 0, answerPrice: .1, reviewGap: 100, noPrice: 0 };
  const a = M.run('adjourned', p, true);
  assert.equal(a.A.requests, 1); assert.equal(a.B.unfinancedAnswer, 1);
  assert.equal(a.B.answers, 0); assert.equal(a.B.reopened, 0); assert.equal(a.A.gave, 0);
  near(a.B.paidAnswer, 0);
  const posted = M.run('posted', { ...p, startA: .03, fallowA: .03 }, true);
  assert.equal(posted.A.requests, 0); assert.ok(posted.A.unfinancedRequest > 0);
  const gift = M.run('voiced', { ...p, startA: 0, fallowA: 0, startB: .9, fallowB: .9, biasB: 0 });
  assert.equal(gift.A.gave, 0); assert.ok(gift.A.unfinancedGift > 0);
  const empty = M.run('voiced', { ...p, startA: 0, fallowA: 0 });
  assert.equal(empty.B.noes, 0); // no refusal charge for an unfundable fresh offer
});
check('non-requesting counterpart: closing appeal never creates a right or an obligation to ask', () => {
  const p = { ...M.preset('honest'), askA: 0, askB: 0 };
  const v = M.run('voiced', p, true);
  for (const w of M.WORLDS) {
    const r = M.run(w, p, true);
    assert.deepEqual(r.series, v.series);
    assert.equal(sum(r, 'requests'), 0); assert.equal(sum(r, 'reopened'), 0);
  }
});
check('free requests remove the physical difference between free rejection and known closure', () => {
  for (let seed = 1; seed <= 48; seed++) {
    const p = { ...M.preset('revisable'), seed, requestPrice: 0 };
    const o = M.run('optional', p, true), a = M.run('adjourned', p, true);
    assert.deepEqual(o.series, a.series);
    assert.equal(sum(o, 'answers'), sum(a, 'answers'));
    assert.equal(sum(o, 'requests'), sum(a, 'requests') + sum(a, 'filtered'));
    const freeAnswer = { ...p, requestPrice: .006, answerPrice: 0 };
    assert.deepEqual(M.run('shared', freeAnswer, true).series, M.run('posted', freeAnswer, true).series);
  }
});
check('browser global engine matches CommonJS', () => {
  const fs = require('node:fs'), vm = require('node:vm');
  const sandbox = {}; sandbox.self = sandbox;
  vm.runInNewContext(fs.readFileSync(__dirname + '/model.js', 'utf8'), sandbox);
  const p = M.preset('revisable');
  assert.equal(JSON.stringify(sandbox.AdjournmentModel.run('adjourned', p, true)),
    JSON.stringify(M.run('adjourned', p, true)));
});
check('page wiring smoke test: presets, selected world, controls and finite chart/table values', () => {
  // Minimal DOM surrogate, not a layout or real-browser test.
  const fs = require('node:fs'), vm = require('node:vm');
  class Node {
    constructor(tag) { this.tag = tag; this.children = []; this.attrs = {}; this.dataset = {}; this.textContent = ''; }
    appendChild(n) { this.children.push(n); return n; }
    append(...n) { this.children.push(...n); }
    replaceChildren(...n) { this.children = n; this.textContent = ''; }
    setAttribute(k, v) { this.attrs[k] = String(v); }
  }
  const html = fs.readFileSync(__dirname + '/index.html', 'utf8'), nodes = new Map();
  for (const match of html.matchAll(/<([a-z]+)[^>]*\bid="([^"]+)"/g)) nodes.set(match[2], new Node(match[1]));
  const walk = (n, f) => { f(n); n.children.forEach(c => walk(c, f)); };
  const document = {
    getElementById(id) {
      if (!nodes.has(id)) for (const root of Array.from(nodes.values())) walk(root, n => { if (n.id === id) nodes.set(id, n); });
      assert.ok(nodes.has(id), 'missing node ' + id); return nodes.get(id);
    },
    createElement: tag => new Node(tag), createElementNS: (_, tag) => new Node(tag)
  };
  let pending;
  const box = { document, setTimeout(fn) { pending = fn; return 1; }, clearTimeout() { pending = null; } };
  box.self = box; box.window = box;
  box.AdjournmentModel = M;
  vm.runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)[1], box);
  const get = id => document.getElementById(id);
  function flush() { assert.equal(typeof pending, 'function'); const fn = pending; pending = null; fn(); }
  function verify() {
    assert.equal(get('matrix').children[1].children.length, 5);
    assert.equal(get('trace').children.filter(x => x.tag === 'polyline').length, 2);
    for (const root of [get('matrix'), get('trace'), get('costs')]) walk(root, n => {
      assert.ok(!/NaN|undefined|Infinity/.test(n.textContent + JSON.stringify(n.attrs)), 'invalid render value');
    });
  }
  flush(); verify();
  assert.equal(get('askA').checked, true); assert.equal(get('askB').checked, false);
  get('preset').value = 'revisable'; get('preset').onchange(); flush(); verify();
  assert.equal(get('holdA').value, 0); assert.equal(get('askB').checked, true);
  get('world-posted').onclick(); verify(); assert.equal(get('world-posted').attrs['aria-pressed'], 'true');
  get('seed').value = '88'; get('seed').onchange(); verify(); assert.ok(get('chartTitle').textContent.includes('88'));
  get('askB').checked = false; get('askB').onchange(); flush(); verify();
  get('reset').onclick(); flush(); verify(); assert.equal(get('askB').checked, true);
});
console.log(checks + ' named checks passed (including ensemble and event audits).');
