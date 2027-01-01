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
  assert.ok(t.readbacksAnswered <= t.readbacks, label + ': answered <= readbacks');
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
  const want = { standing: 201, last: 106, readback: 127, direct: 33, fallback: 142, readbackCorrect: 108, directOnChange: 51 };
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

check('default 1,000 runs match the revised figures', () => {
  const r = M.compare({});
  const t = r.totals;
  assert.equal(t.standing.unfed, 226383);
  assert.equal(t.last.unfed, 139458);
  assert.equal(t.readback.unfed, 145093);
  assert.equal(t.direct.unfed, 43175);
  assert.equal(t.fallback.unfed, 183808);
  assert.equal(t.readbackCorrect.unfed, 127940);
  assert.equal(t.directOnChange.unfed, 86762);
  assert.equal(t.last.stale, 109102);
  assert.equal(t.readback.stale, 144876);
  assert.equal(t.direct.stale, 8617);
  assert.equal(t.direct.staleDirect, 30595);
  assert.equal(t.fallback.stale, 25606);
  assert.equal(t.readback.readbacks, 55964);
  assert.equal(t.readback.readbacksAnswered, 54488);
  assert.equal(t.readback.rejected, 16451);
  assert.equal(t.direct.directWords, 239683);
  assert.equal(t.directOnChange.directWords, 35875);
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
  assert.ok(b.totals.readbackCorrect.unfed < b.totals.last.unfed, 'correcting on rejection beats the last word');
});

check('direct speech delayed by a week still leaves fewer unfed weeks than the last word', () => {
  const r = M.compare({ directDelay: 1 });
  assert.equal(r.totals.direct.unfed, 83161);
  assert.equal(M.paired(r, 'direct', 'last').less, 1000);
  const s = M.compare({ directDelay: 1, delay: 0 });
  assert.equal(s.totals.direct.unfed, 33356);
  assert.equal(s.totals.last.unfed, 99221);
  assert.equal(M.paired(s, 'direct', 'last').less, 1000);
});

check('every read-back is answered unless it is still waiting at the end', () => {
  for (const d of [1, 2, 3]) {
    const t = M.compare({ readbackDelay: d, runs: 200 }).totals.readback;
    assert.ok(t.readbacksAnswered > 0);
    assert.ok(t.readbacks - t.readbacksAnswered <= 12 * 200 * d, 'only read-backs due after the end stay unanswered');
  }
});

check('delayed direct words are not cancelled by later ones', () => {
  const t = M.compare({ direct: 1, directDelay: 2, drop: 1 }).totals;
  assert.equal(t.direct.directWords, 480000);
  assert.ok(t.direct.directArrived > 400000, 'delayed direct words arrive');
  assert.equal(t.direct.unfed, 120723);
  assert.equal(t.standing.unfed, 226383);
});

check('a stale word never overwrites a newer one: the field ignores older arrivals', () => {
  const t = M.compare({ delay: 3 }).totals;
  assert.ok(t.direct.ignoredOlder > 0, 'older relays are ignored under direct');
  const s = M.compare({ directDelay: 1, delay: 0 }).totals;
  assert.ok(s.direct.ignoredOlder > 0, 'older direct words are ignored');
});

check('page, README, ring and Gemara quote the revised default figures', () => {
  const root = path.join(__dirname, '..', '..');
  const files = ['bench/scribe/index.html', 'bench/README.md', '_data/rings/2027-01-01-the-scribe-bench.yml', 'mysticism/gemara/grok-bot.md'];
  const figs = ['226,383', '139,458', '145,093', '43,175', '183,808', '127,940', '86,762'];
  files.forEach((f) => {
    const txt = fs.readFileSync(path.join(root, f), 'utf8');
    figs.forEach((n) => assert.ok(txt.includes(n), f + ' has ' + n));
    assert.ok(txt.includes('Z_SECRETARY_AS_WORD'), f + ' offering');
  });
  const html = fs.readFileSync(path.join(root, 'bench/scribe/index.html'), 'utf8');
  assert.ok(html.includes('When the host can speak, let the host speak.'));
  assert.ok(html.includes('Private instructions are only read by the secretary or not at all.'));
  assert.ok(html.includes('Variant: read-back, and a rejection corrects the word'));
  assert.ok(html.includes('Variant: direct speech only in weeks the instruction changed'));
});

check('quoted sensitivity figures are pinned exactly', () => {
  const eq = (cfg, q, n) => assert.equal(M.compare(cfg).totals[q].unfed, n, JSON.stringify(cfg) + ' ' + q);
  eq({ delay: 2 }, 'readback', 159083);
  eq({ delay: 2 }, 'last', 166793);
  eq({ delay: 3 }, 'readback', 169790);
  eq({ delay: 3 }, 'last', 185522);
  eq({ fresh: 0 }, 'fallback', 209040);
  eq({ fresh: 5 }, 'fallback', 161418);
  eq({ drop: 0, garble: 0, delay: 0 }, 'readback', 62607);
  eq({ directDelay: 2 }, 'direct', 94531);
  eq({ direct: 1, directDelay: 2, drop: 1 }, 'direct', 120723);
  eq({ readbackDelay: 0 }, 'readbackCorrect', 106360);
  const d = M.compare({}).totals;
  assert.equal(d.direct.staleRight, 1003);
  assert.equal(d.fallback.staleRight, 3085);
  assert.equal(d.readback.staleRight, 46123);
  assert.equal(d.last.staleRight, 22417);
  const corr = M.paired(M.compare({}), 'readbackCorrect', 'last');
  assert.equal(corr.less, 708);
});

check('queues keep every word: answered or still waiting, and delayed direct words arrive or are still on the way', () => {
  const rb = M.compare({}).totals.readback;
  assert.equal(rb.readbacks, 55964);
  assert.equal(rb.readbacksAnswered, 54488);
  assert.equal(rb.readbacks - rb.readbacksAnswered, 1476);
  assert.equal(rb.rejected, 16451);
  const want = { 1: [233605, 6078], 2: [227604, 12079], 6: [203779, 35904] };
  Object.keys(want).forEach((dd) => {
    const t = M.compare({ directDelay: Number(dd) }).totals.direct;
    assert.equal(t.directWords, 239683);
    assert.equal(t.directArrived, want[dd][0], 'arrived, direct delay ' + dd);
    assert.equal(t.directWords - t.directArrived, want[dd][1], 'still on the way, direct delay ' + dd);
  });
  // Published-engine reconciliations quoted in the Gemara, as arithmetic identities of the figures reproduced there.
  assert.equal(47917 + 6571 + 1476, 55964);
  assert.equal(113890 + 116727 + 9066, 239683);
  assert.equal(6338 + 221528 + 11817, 239683);
});

check('page states the wrong-visitor label and the direct-speech boundary', () => {
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  assert.ok(html.includes('Wrong-visitor weeks'));
  assert.ok(html.includes('No bread is modelled'));
  assert.ok(html.includes('Who hears the direct word'));
  assert.ok(html.includes('Speaking has no price'));
  assert.ok(html.includes('The read-back answer is'));
  const section = html.slice(html.indexOf('Who hears the direct word'), html.indexOf('<h2>Limits</h2>'));
  assert.ok(!/Sam|exception|boundary/.test(section), 'direct-word section states model facts only');
  assert.ok(!html.includes('<th>Unfed weeks</th>'));
});

if (ROBUST) {
  check('robust: direct has fewer unfed weeks than every other policy in each of 6 blocks', () => {
    [1, 5001, 9001, 13001, 20001, 50001].forEach((seed) => {
      const r = M.compare({ seed });
      ['last', 'readback', 'fallback', 'standing', 'readbackCorrect'].forEach((q) => {
        assert.equal(M.paired(r, 'direct', q).less, 1000, seed + ' direct vs ' + q);
      });
      assert.ok(r.totals.directOnChange.unfed < r.totals.last.unfed, seed + ' on-change vs last');
      M.POLICIES.forEach((q) => conservation(r.totals[q], seed + q));
    });
  });

  check('robust: 300 varied settings keep the identities', () => {
    for (let i = 0; i < 300; i++) {
      const cfg = { seed: 70001 + i, runs: 2, change: (i % 5) * 0.2, drop: ((i >> 1) % 4) * 0.25,
        garble: ((i >> 2) % 3) * 0.3, delay: i % 4, readbackDelay: (i >> 2) % 3, direct: ((i >> 3) % 3) * 0.5,
        directDelay: i % 3, fresh: i % 6 };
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

  check('robust: longer direct delays stay below the last word', () => {
    for (let d = 2; d <= 6; d++) {
      const r = M.compare({ directDelay: d });
      assert.ok(r.totals.direct.unfed < r.totals.last.unfed, 'directDelay ' + d);
    }
  });
}

console.log('bench/scribe: ' + passed + ' checks passed.');
