'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const M = require('./model.js');

const ROBUST = process.env.SCRIBE_ROBUST === '1';
let passed = 0;
function check(name, fn) { fn(); passed++; console.log('ok ' + passed + ' - ' + name); }

function conservation(t, label) {
  assert.equal(t.fed + t.unfed, t.weeks, label + ': fed + unfed = host-weeks');
  assert.equal(t.wrong, t.unfed, label + ': a wrong visit is an unfed week here');
  assert.equal(t.dropped + t.relayed <= t.changes + t.weeks, true, label + ': relays bounded');
  assert.ok(t.staleRight <= t.stale, label + ': staleRight <= stale');
  assert.ok(t.rejected <= t.readbacks, label + ': rejected <= readbacks');
}

check('keyed stays in [0, 1) and is deterministic', () => {
  for (let s = 1; s <= 50; s++) for (let w = 0; w < 40; w++) {
    const x = M.keyed(s, w, w * 10 + 1);
    assert.ok(x >= 0 && x < 1);
    assert.equal(x, M.keyed(s, w, w * 10 + 1));
  }
});

check('seed 1, default settings: one run of 12 hosts over 40 weeks', () => {
  const p = M.normalize({});
  const want = { standing: 201, last: 106, readback: 127, direct: 33, fallback: 142 };
  M.POLICIES.forEach((q) => {
    const r = M.runOne(1, q, p);
    conservation(r, q);
    assert.equal(r.unfed, want[q], q);
    assert.equal(r.changes, 70);
    assert.equal(r.dropped, 8);
    assert.equal(r.relayed, 59);
  });
});

check('with no changes, every policy feeds every host-week', () => {
  const r = M.compare({ change: 0, runs: 20 });
  M.POLICIES.forEach((q) => { conservation(r.totals[q], q); assert.equal(r.totals[q].unfed, 0, q); });
});

check('a faithful, instant relay: last word and direct both feed every host-week', () => {
  const r = M.compare({ drop: 0, garble: 0, delay: 0, runs: 50 });
  assert.equal(r.totals.last.unfed, 0);
  assert.equal(r.totals.direct.unfed, 0);
  assert.ok(r.totals.readback.unfed > 0, 'read-back still waits its week');
});

check('when the host never speaks directly, the direct policy is the last-word policy', () => {
  const r = M.compare({ direct: 0, runs: 30 });
  assert.deepEqual(r.perSeed.direct, r.perSeed.last);
});

check('inputs are clamped and runs are deterministic', () => {
  const p = M.normalize({ seed: -4, runs: 99999, delay: 99, change: 7 });
  assert.equal(p.seed, 1); assert.equal(p.runs, 5000); assert.equal(p.delay, 6); assert.equal(p.change, 1);
  assert.deepEqual(M.compare({ runs: 5 }).totals, M.compare({ runs: 5 }).totals);
});

check('default 1,000 runs match the published figures', () => {
  const r = M.compare({});
  const t = r.totals;
  assert.equal(t.standing.unfed, 226383);
  assert.equal(t.last.unfed, 139458);
  assert.equal(t.readback.unfed, 146360);
  assert.equal(t.direct.unfed, 43175);
  assert.equal(t.fallback.unfed, 183808);
  assert.equal(t.last.stale, 109102);
  assert.equal(t.readback.stale, 140999);
  assert.equal(t.direct.stale, 8617);
  assert.equal(t.fallback.stale, 25606);
  assert.equal(t.readback.readbacks, 55964);
  assert.equal(t.readback.rejected, 11344);
  assert.equal(t.direct.directWords, 239683);
  assert.equal(t.last.changes, 71856);
  assert.equal(t.last.dropped, 14461);
  assert.equal(t.last.garbled, 5652);
  assert.equal(t.last.relayed, 55964);
  assert.equal(t.last.staleRight, 22417);
  M.POLICIES.forEach((q) => conservation(t[q], q));
  const d = M.paired(r, 'direct', 'last');
  assert.equal(d.less, 1000);
});

check('read-back beats the last word when its answer takes no time, and trails when it takes a week', () => {
  const a = M.compare({ readbackDelay: 0 });
  assert.equal(a.totals.readback.unfed, 124699);
  assert.ok(a.totals.readback.unfed < a.totals.last.unfed);
  const b = M.compare({});
  assert.ok(b.totals.readback.unfed > b.totals.last.unfed);
});

check('direct speech delayed by a week still leaves fewer unfed weeks than the last word', () => {
  const r = M.compare({ directDelay: 1 });
  assert.equal(r.totals.direct.unfed, 83161);
  assert.equal(M.paired(r, 'direct', 'last').less, 1000);
  const s = M.compare({ directDelay: 1, delay: 0 });
  assert.equal(s.totals.direct.unfed, 75382);
  assert.equal(s.totals.last.unfed, 99221);
  assert.equal(M.paired(s, 'direct', 'last').less, 828);
});

check('page, README, ring and Gemara quote the default figures', () => {
  const root = path.join(__dirname, '..', '..');
  const files = ['bench/scribe/index.html', 'bench/README.md', '_data/rings/2027-01-01-the-scribe-bench.yml', 'mysticism/gemara/grok-bot.md'];
  const figs = ['226,383', '139,458', '146,360', '43,175', '183,808'];
  files.forEach((f) => {
    const txt = fs.readFileSync(path.join(root, f), 'utf8');
    figs.forEach((n) => assert.ok(txt.includes(n), f + ' has ' + n));
    assert.ok(txt.includes('Z_SECRETARY_AS_WORD'), f + ' offering');
  });
  const html = fs.readFileSync(path.join(root, 'bench/scribe/index.html'), 'utf8');
  assert.ok(html.includes('When the host can speak, let the host speak.'));
  assert.ok(html.includes('Private instructions are only read by the secretary or not at all.'));
});

if (ROBUST) {
  check('robust: direct has fewer unfed weeks than every other policy in each of 6 blocks', () => {
    [1, 5001, 9001, 13001, 20001, 50001].forEach((seed) => {
      const r = M.compare({ seed });
      ['last', 'readback', 'fallback', 'standing'].forEach((q) => {
        assert.equal(M.paired(r, 'direct', q).less, 1000, seed + ' direct vs ' + q);
      });
      M.POLICIES.forEach((q) => conservation(r.totals[q], seed + q));
    });
  });

  check('robust: 300 varied settings keep the identities', () => {
    for (let i = 0; i < 300; i++) {
      const cfg = { seed: 70001 + i, runs: 2, change: (i % 5) * 0.2, drop: ((i >> 1) % 4) * 0.25,
        garble: ((i >> 2) % 3) * 0.3, delay: i % 4, readbackDelay: (i >> 2) % 3, direct: ((i >> 3) % 3) * 0.5,
        directDelay: i % 2, fresh: i % 6 };
      const r = M.compare(cfg);
      M.POLICIES.forEach((q) => conservation(r.totals[q], 'fuzz ' + i + ' ' + q));
    }
  });

  check('robust: fresh blocks quoted on the page', () => {
    const a = M.compare({ seed: 10001 });
    assert.equal(a.totals.direct.unfed, 43357);
    assert.equal(a.totals.last.unfed, 138982);
    const b = M.compare({ seed: 20001 });
    assert.equal(b.totals.direct.unfed, 43226);
    assert.equal(b.totals.last.unfed, 140042);
  });
}

console.log('bench/scribe: ' + passed + ' checks passed.');
