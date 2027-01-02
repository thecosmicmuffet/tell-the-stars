const assert = require('assert');
const fs = require('fs');
const path = require('path');
const M = require('./model.js');

const ROBUST = process.env.FALLOW_ROBUST === '1';
let checks = 0;
function check(name, fn) {
  fn();
  checks++;
  console.log('ok ' + checks + ' - ' + name);
}

// 1. Exact grain conservation across all 5 policies and 100 seeds
check('exact grain conservation across all policies and 100 seeds', () => {
  for (const w of M.WAYS) {
    for (let s = 1; s <= 100; s++) {
      const r = M.run({ way: w.id, seed: s });
      const lhs = r.opening + r.grown + r.volunteer;
      const rhs = r.eaten + r.given + r.gleaned + r.rotted + r.spilt + r.closing;
      assert(Math.abs(lhs - rhs) < 1e-9, w.id + ' seed ' + s + ': ' + lhs + ' !== ' + rhs);
      assert.strictEqual(r.opening, 0);
      assert(Math.abs(r.eaten + r.shortfall - M.YEARS) < 1e-9);
    }
  }
});

// 2. Shared weather and asking across policies (no policy-specific RNG)
check('shared weather and asking across policies; no lookahead in rest decision', () => {
  const yA = M.years(M.normalize({ seed: 42, way: 'never' }));
  const yB = M.years(M.normalize({ seed: 42, way: 'seventh_reserve' }));
  assert.deepStrictEqual(yA, yB);
  // Rest decision in 'exhausted' depends only on start-of-year f, not lean/ask
  const rLean = M.run({ way: 'exhausted', seed: 7, leanProb: 1, askProb: 1 }, true);
  const rGood = M.run({ way: 'exhausted', seed: 7, leanProb: 0, askProb: 0 }, true);
  assert.deepStrictEqual(rLean.log.map(x => x.rest), rGood.log.map(x => x.rest));
  // lean and ask draws must be independent (~0.07 joint, not ~0.20)
  let both = 0, total = 0;
  for (let s = 1; s <= 500; s++) {
    for (const row of M.years(M.normalize({ seed: s }))) {
      total++;
      if (row.lean && row.ask > 0) both++;
    }
  }
  const joint = both / total;
  assert(joint > 0.05 && joint < 0.09, 'lean and ask appear correlated: ' + joint);
});

// 3. Hand-worked deterministic trace (no lean years, no asks, 7 years)
check('hand-worked 7-year deterministic trace', () => {
  const r = M.run({ way: 'seventh_reserve', years: 7, leanProb: 0, askProb: 0, seed: 1 }, true);
  let f = 1.60, barn = 0;
  for (let y = 1; y <= 7; y++) {
    const row = r.log[y - 1];
    assert(Math.abs(row.fBefore - f) < 1e-12);
    if (y === 7) {
      assert.strictEqual(row.rest, true);
      const vol = f * 0.30;
      const have = barn + vol;
      const ate = Math.min(1, have);
      const afterAte = Math.min(3.0, have - ate);
      const rot = afterAte * 0.10;
      barn = afterAte - rot;
      f = f + 0.55 * (1.70 - f);
    } else {
      assert.strictEqual(row.rest, false);
      const have = barn + f;
      const ate = Math.min(1, have);
      const afterAte = Math.min(3.0, have - ate);
      const rot = afterAte * 0.10;
      barn = afterAte - rot;
      f = f - 0.10 * (f - 0.80);
    }
    assert(Math.abs(row.fAfter - f) < 1e-12);
    assert(Math.abs(row.barn - barn) < 1e-12);
  }
  assert(Math.abs(r.endFertility - f) < 1e-12);
});

// 4. Default 1,000-run published figures
const def = M.compare({}, 1000, 1);
check('default 1,000-run published figures', () => {
  const f2 = (w, k) => def[w][k].toFixed(2);
  assert.deepStrictEqual(
    [f2('never', 'shortfall'), f2('never', 'lacked'), f2('never', 'rotted'), f2('never', 'grown'), f2('never', 'meanFertility'), f2('never', 'endFertility')],
    ['10.69', '12.13', '1.16', '50.96', '0.93', '0.80']
  );
  assert.deepStrictEqual(
    [f2('seventh_reserve', 'shortfall'), f2('seventh_reserve', 'restShortfall'), f2('seventh_reserve', 'lacked'), f2('seventh_reserve', 'given'), f2('seventh_reserve', 'rotted'), f2('seventh_reserve', 'grown'), f2('seventh_reserve', 'meanFertility'), f2('seventh_reserve', 'endFertility')],
    ['1.05', '0.72', '11.31', '1.32', '4.40', '62.93', '1.31', '1.23']
  );
  assert.deepStrictEqual(
    [f2('seventh_bare', 'shortfall'), f2('seventh_bare', 'restShortfall'), f2('seventh_bare', 'lacked'), f2('seventh_bare', 'rotted'), f2('seventh_bare', 'spilt'), f2('seventh_bare', 'grown')],
    ['8.25', '5.46', '7.82', '0.00', '8.91', '62.93']
  );
  assert.deepStrictEqual(
    [f2('exhausted', 'shortfall'), f2('exhausted', 'lacked'), f2('exhausted', 'rotted'), f2('exhausted', 'restYears'), f2('exhausted', 'meanFertility'), f2('exhausted', 'endFertility')],
    ['1.18', '11.21', '4.18', '8.00', '1.30', '1.33']
  );
  assert.deepStrictEqual(
    [f2('seventh_poor', 'shortfall'), f2('seventh_poor', 'restShortfall'), f2('seventh_poor', 'lacked'), f2('seventh_poor', 'given'), f2('seventh_poor', 'gleaned'), f2('seventh_poor', 'rotted')],
    ['2.59', '2.09', '10.86', '0.89', '2.54', '3.88']
  );
});

// 5. Pairwise win counts on default 1,000 runs and year-6 lack
check('pairwise win counts (1,000 of 1,000) and year-6 neighbours lack', () => {
  let rN = 0, rB = 0, rP = 0, pN = 0;
  let y6N = 0, y6R = 0;
  for (let s = 1; s <= 1000; s++) {
    const a = M.run({ way: 'never', seed: s }, true);
    const b = M.run({ way: 'seventh_reserve', seed: s }, true);
    const c = M.run({ way: 'seventh_bare', seed: s });
    const d = M.run({ way: 'seventh_poor', seed: s });
    if (b.shortfall < a.shortfall) rN++;
    if (b.shortfall < c.shortfall) rB++;
    if (b.shortfall < d.shortfall) rP++;
    if (d.shortfall < a.shortfall) pN++;
    for (const row of a.log) if (row.year % 7 === 6) y6N += (row.ask - row.gift);
    for (const row of b.log) if (row.year % 7 === 6) y6R += (row.ask - row.gift);
  }
  assert.strictEqual(rN, 1000);
  assert.strictEqual(rB, 1000);
  assert.strictEqual(rP, 1000);
  assert.strictEqual(pN, 1000);
  assert.strictEqual((y6N / 1000).toFixed(2), '1.61');
  assert.strictEqual((y6R / 1000).toFixed(2), '1.68');
});

// 6. Structural identities across seventh-year policies
check('seventh-year policies share identical grown, volunteer, and fertility', () => {
  for (const k of ['grown', 'volunteer', 'meanFertility', 'endFertility', 'restYears']) {
    assert(Math.abs(def.seventh_reserve[k] - def.seventh_bare[k]) < 1e-12);
    assert(Math.abs(def.seventh_reserve[k] - def.seventh_poor[k]) < 1e-12);
  }
  assert.strictEqual(def.seventh_bare.rotted, 0);
  assert.strictEqual(def.seventh_bare.closing, 0);
  assert(def.seventh_poor.gleaned > 2.5);
  assert(def.seventh_poor.lacked < def.seventh_reserve.lacked);
  assert(def.seventh_poor.shortfall > def.seventh_reserve.shortfall);
});

// 7. Negative control: when soil does not exhaust (decay = 0), rest is a loss
check('negative control (decay=0): resting is a net loss in grain and neighbours lack', () => {
  const nc = M.compare({ decay: 0 }, 1000, 1);
  assert.strictEqual(nc.never.grown.toFixed(2), '87.40');
  assert.strictEqual(nc.never.shortfall.toFixed(2), '0.03');
  assert.strictEqual(nc.never.lacked.toFixed(2), '1.30');
  assert.strictEqual(nc.seventh_reserve.grown.toFixed(2), '79.47');
  assert.strictEqual(nc.seventh_reserve.shortfall.toFixed(2), '0.04');
  assert.strictEqual(nc.seventh_reserve.lacked.toFixed(2), '2.82');
  assert.strictEqual(nc.seventh_bare.shortfall.toFixed(2), '5.12');
  assert(nc.never.grown > nc.seventh_reserve.grown);
  assert(nc.never.lacked < nc.seventh_reserve.lacked);
});

// 8. Regime flips: fast decay, slow recovery, high spoilage, sixth-year surplus
check('regime flips: fast decay, slow recovery, high spoilage, sixth-year surplus', () => {
  const fast = M.compare({ decay: 0.18 }, 1000, 1);
  assert.strictEqual(fast.exhausted.shortfall.toFixed(2), '2.99');
  assert.strictEqual(fast.seventh_reserve.shortfall.toFixed(2), '4.29');
  assert.strictEqual(fast.exhausted.restYears.toFixed(2), '13.00');
  assert.strictEqual(fast.exhausted.endFertility.toFixed(2), '1.43');
  assert.strictEqual(fast.seventh_reserve.endFertility.toFixed(2), '1.06');

  const slow = M.compare({ recover: 0.15 }, 1000, 1);
  assert.strictEqual(slow.seventh_reserve.grown.toFixed(2), '51.33');
  assert.strictEqual(slow.exhausted.grown.toFixed(2), '48.22');
  assert.strictEqual(slow.exhausted.restYears.toFixed(2), '17.00');
  assert.strictEqual(slow.exhausted.shortfall.toFixed(2), '8.69');

  const hiRot = M.compare({ rot: 0.30 }, 1000, 1);
  assert.strictEqual(hiRot.seventh_reserve.rotted.toFixed(2), '8.42');
  assert.strictEqual(hiRot.seventh_poor.shortfall.toFixed(2), '5.93');

  const sixth = M.compare({ sixthBonus: 0.50 }, 1000, 1);
  assert.strictEqual(sixth.seventh_reserve.shortfall.toFixed(2), '0.24');
  assert.strictEqual(sixth.seventh_poor.shortfall.toFixed(2), '0.73');
  assert.strictEqual(sixth.seventh_reserve.rotted.toFixed(2), '6.05');
  assert.strictEqual(sixth.seventh_poor.rotted.toFixed(2), '5.26');
});

// 9. HTML prose figure assertions
check('index.html prose contains every asserted published figure', () => {
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const mustHave = [
    'Z_FALLOW_AS_LOSS',
    'Rest pays the field; the store pays for the rest.',
    '10.69', '1.05', '62.93', '50.96', '8.25', '2.59', '1,000 of 1,000',
    '0.80', '0.93', '1.23', '1.31', '1.33', '1.30',
    '4.40', '1.16', '0.72', '1.68', '1.61', '11.31', '12.13',
    '5.46', '8.91', '4.81', '7.82', '1.54', '2.09', '0.43', '0.89', '1.32', '2.54', '10.86',
    '8.00', '1.18', '11.21', '4.18',
    '87.40', '0.03', '1.30', '79.47', '0.04', '2.82', '5.12',
    '51.33', '17.00', '48.22', '8.69',
    '13.00', '2.99', '4.29', '1.43', '1.06',
    '8.42', '5.93', '0.24', '0.73', '6.05', '5.26',
    'Exodus 23:10–11', 'Leviticus 25:4–6', 'Leviticus 25:20–22',
  ];
  for (const s of mustHave) {
    assert(html.includes(s), 'index.html missing expected text: ' + s);
  }
});

// 10. Deliberate mutant suite (10 engine mutations, each must be caught)
check('10 of 10 deliberate engine mutants caught', () => {
  const src = fs.readFileSync(path.join(__dirname, 'model.js'), 'utf8');
  const mutants = [
    ['drop soil decay', 'f = fStartYear - p.decay * (fStartYear - p.fMin);', 'f = fStartYear;'],
    ['drop soil recovery', 'f = fStartYear + p.recover * (p.fMax - fStartYear);', 'f = fStartYear;'],
    ['drop barn spoilage', 'rotted = have * p.rot;', 'rotted = 0;'],
    ['drop rest spoilage', 'rotted = barn * p.rot;', 'rotted = 0;'],
    ['drop volunteer growth', 'vol = fStartYear * p.volunteer * weather;', 'vol = 0;'],
    ['poor glean wrong actor', 'gleaned = vol;', 'gleaned = 0;'],
    ['seventh_bare stores grain', "if (wayId === 'seventh_bare') {\n          spilt = have;\n          have = 0;", "if (false) {\n          spilt = have;\n          have = 0;"],
    ['wrong seventh schedule', 'var isSeventh = (yr % 7 === 0);', 'var isSeventh = (yr % 6 === 0);'],
    ['drop year-6 restKeep', "((wayId === 'seventh_reserve' || wayId === 'seventh_poor') && isSixth) ? p.restKeep :", 'false ? p.restKeep :'],
    ['end fertility copies mean', 'r.endFertility = f;', 'r.endFertility = r.meanFertility;'],
  ];
  const baseline = M.compare({}, 40, 1);
  for (const [label, find, rep] of mutants) {
    assert(src.includes(find), 'mutant anchor missing: ' + label);
    const mutated = src.replace(find, rep);
    const mod = { exports: {} };
    const fn = new Function('module', 'exports', 'require', mutated);
    fn(mod, mod.exports, (p) => require(path.resolve(__dirname, p)));
    const MM = mod.exports;
    const got = MM.compare({}, 40, 1);
    let diff = false;
    for (const w of M.WAYS) {
      for (const k of M.FIELDS) {
        if (Math.abs(got[w.id][k] - baseline[w.id][k]) > 1e-6) diff = true;
      }
    }
    assert(diff, 'mutant not caught: ' + label);
  }
});


// Council corrections (Round 15): recipient split, sixth-year buffer, yield floor, rest-year spoilage, Grown
check('council corrections: volunteer split, ordinary barn vs extra sixth-year buffer, yield floor, rest-year spoilage', () => {
  const f2 = (w, k, cfg) => M.ensemble(Object.assign({ way: w }, cfg || {}), 1000, 1)[k].toFixed(2);
  const poor = M.ensemble({ way: 'seventh_poor' }, 1000, 1);
  assert.strictEqual(poor.gleaned.toFixed(2), '2.54');
  assert.strictEqual(poor.gleanedAsks.toFixed(2), '0.88');
  assert.strictEqual(poor.gleanedOther.toFixed(2), '1.66');
  assert(Math.abs(poor.gleanedAsks + poor.gleanedOther - poor.gleaned) < 1e-9);
  for (const w of M.WAYS) if (w.id !== 'seventh_poor') { const e = M.ensemble({ way: w.id }, 1000, 1); assert.strictEqual(e.gleanedAsks, 0); assert.strictEqual(e.gleanedOther, 0); }
  let met = 0;
  for (let sd = 1; sd <= 1000; sd++) { const r = M.run({ way: 'seventh_poor', seed: sd }, true); for (const row of r.log) if (row.rest) met += Math.min(row.ask, row.gleaned); }
  assert.strictEqual((met / 1000).toFixed(4), '0.8797');
  assert.strictEqual((poor.asked - poor.given - poor.lacked).toFixed(2), '0.88');

  const ord = { restKeep: 1.0 };
  assert.deepStrictEqual([f2('seventh_reserve', 'shortfall', ord), f2('seventh_reserve', 'shortfall'), f2('seventh_bare', 'shortfall')], ['1.09', '1.05', '8.25']);
  assert.deepStrictEqual([f2('seventh_reserve', 'lacked', ord), f2('seventh_reserve', 'lacked'), f2('seventh_bare', 'lacked')], ['11.13', '11.31', '7.82']);
  const y6 = (cfg) => { let t = 0; for (let sd = 1; sd <= 1000; sd++) { const r = M.run(Object.assign({ way: 'seventh_reserve', seed: sd }, cfg), true); for (const row of r.log) if (row.year % 7 === 6) t += row.ask - row.gift; } return (t / 1000).toFixed(2); };
  assert.deepStrictEqual([y6(ord), y6({})], ['1.39', '1.68']);

  const lower = (fm) => { let n = 0; for (let sd = 1; sd <= 1000; sd++) if (M.run({ fMin: fm, way: 'seventh_reserve', seed: sd }).shortfall < M.run({ fMin: fm, way: 'never', seed: sd }).shortfall) n++; return n; };
  assert.deepStrictEqual([f2('never', 'shortfall', { fMin: 1.0 }), f2('seventh_reserve', 'shortfall', { fMin: 1.0 }), lower(1.0)], ['2.96', '0.38', 999]);
  assert.deepStrictEqual([f2('never', 'shortfall', { fMin: 1.2 }), f2('seventh_reserve', 'shortfall', { fMin: 1.2 }), lower(1.2)], ['0.21', '0.14', 377]);
  assert.deepStrictEqual([f2('never', 'shortfall', { fMin: 1.3 }), f2('seventh_reserve', 'shortfall', { fMin: 1.3 }), lower(1.3)], ['0.06', '0.09', 78]);

  let rr = 0; for (let sd = 1; sd <= 1000; sd++) { const r = M.run({ way: 'seventh_reserve', seed: sd }, true); for (const row of r.log) if (row.rest) rr += row.rotted; }
  assert.strictEqual((rr / 1000).toFixed(2), '0.18');

  const slow = M.compare({ recover: 0.15 }, 1000, 1);
  assert.strictEqual(slow.exhausted.volunteer.toFixed(2), '5.30');
  assert.strictEqual((slow.exhausted.grown + slow.exhausted.volunteer).toFixed(2), '53.51');
  assert.strictEqual(M.ensemble({ way: 'seventh_reserve' }, 1000, 1).volunteer.toFixed(2), '2.54');

  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  for (const t of ['Volunteer growth, poor glean', 'Of it, met neighbours’ asks', 'Of it, left for other poor', 'That count is grower shortfall only', 'still leaves <strong>1.09</strong> shortfall', '<strong>0.21</strong> against <strong>0.14</strong>', 'it reverses: <strong>0.06</strong> against <strong>0.09</strong>', '<strong>0.88</strong> meets neighbours’ current asks', '<strong>53.51</strong>', 'Grown counts the cropped-year harvest only', '<strong>0.18</strong> rots during the rest years']) assert(html.includes(t), 'index.html missing: ' + t);
  assert(!html.includes('Poor gleaned'), 'old label remains');
  const readme = fs.readFileSync(path.join(__dirname, '..', 'README.md'), 'utf8');
  assert(readme.includes('Grown (cropped years)') && readme.includes('Of it, left for other poor'));
});

if (ROBUST) {
  // 11. Three fresh blocks of 1,000 seeds
  check('three fresh blocks of 1,000 seeds preserve ranking and figures', () => {
    for (const start of [10001, 20001, 30001]) {
      const b = M.compare({}, 1000, start);
      assert(b.seventh_reserve.shortfall < 1.10);
      assert(b.seventh_reserve.shortfall < b.exhausted.shortfall);
      assert(b.exhausted.shortfall < b.seventh_poor.shortfall);
      assert(b.seventh_poor.shortfall < b.seventh_bare.shortfall);
      assert(b.seventh_bare.shortfall < b.never.shortfall);
      assert(b.seventh_reserve.grown > b.never.grown + 11.0);
      assert(b.seventh_poor.gleaned > 2.4 && b.seventh_poor.gleaned < 2.7);
    }
  });

  // 12. Monotone sweeps: spoilage and decay
  check('monotone sweeps across spoilage and decay', () => {
    let prevRot = -1;
    for (const rot of [0, 0.05, 0.10, 0.20, 0.30]) {
      const e = M.ensemble({ way: 'seventh_reserve', rot }, 200, 1);
      assert(e.shortfall >= prevRot - 1e-9);
      prevRot = e.shortfall;
    }
    let prevNever = -1;
    for (const decay of [0, 0.05, 0.10, 0.18, 0.25]) {
      const e = M.ensemble({ way: 'never', decay }, 200, 1);
      assert(e.shortfall >= prevNever - 1e-9);
      prevNever = e.shortfall;
    }
  });

  // 13. Boundary / extreme dial checks
  check('extreme dial bounds conserve grain and never produce NaN', () => {
    const extremes = [
      { rot: 0, cap: 0, volunteer: 0, askProb: 0, leanProb: 0 },
      { rot: 0.9, cap: 10, volunteer: 1, askProb: 1, leanProb: 1, leanMult: 0 },
      { decay: 1, recover: 1, sixthBonus: 2 },
    ];
    for (const ex of extremes) {
      for (const w of M.WAYS) {
        const r = M.run(Object.assign({}, ex, { way: w.id, seed: 5 }));
        for (const k of M.FIELDS) assert(Number.isFinite(r[k]), w.id + '.' + k + ' not finite');
        const lhs = r.opening + r.grown + r.volunteer;
        const rhs = r.eaten + r.given + r.gleaned + r.rotted + r.spilt + r.closing;
        assert(Math.abs(lhs - rhs) < 1e-9);
      }
    }
  });
}

console.log('bench/fallow: ' + checks + ' checks passed' + (ROBUST ? ' (robust).' : '.'));
