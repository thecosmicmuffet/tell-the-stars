'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const M = require('./model.js');
const page = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const prose = page.slice(0, page.indexOf('<script')).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
const says = (t) => assert.ok(prose.includes(t), 'the page should say: ' + t);
const sum = (a) => a.reduce((x, y) => x + y, 0), pc = (x) => (100 * x).toFixed(1) + '%', nm = (x) => x.toLocaleString('en-US');
const cache = {}, E = (o, n, f) => cache[JSON.stringify([o, n, f])] || (cache[JSON.stringify([o, n, f])] = M.ensemble(o, n, f));
let n = 0;
function test(name, fn) { fn(); n++; console.log('ok ' + n + ' - ' + name); }

test('a run repeats exactly, and bad input is refused or brought into range', () => {
  assert.deepEqual(M.run({ leaves: 'betterCorner', seed: 15 }, true), M.run({ leaves: 'betterCorner', seed: 15 }, true));
  assert.throws(() => M.run({ leaves: 'grudge' }));
  assert.equal(M.normalize({ chance: 9 }).chance, 1); assert.equal(M.normalize({ sheaves: 'x' }).sheaves, M.DEFAULTS.sheaves);
});

test('the same people are wronged and come back whatever is left for them, while the rule stays the same', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const a = M.run({ leaves: 'nothing', seed }), b = M.run({ leaves: 'record', seed }), c = M.run({ leaves: 'corner', seed });
    for (const r of [b, c]) { assert.deepEqual(r.bySeason, a.bySeason); assert.equal(r.back, a.back); assert.equal(r.passed, a.passed); }
    const d = M.run({ leaves: 'better', seed }), f = M.run({ leaves: 'betterCorner', seed });
    assert.deepEqual(d.bySeason, f.bySeason); assert.equal(d.learned, f.learned);
    // Up to and including the season in which somebody first returns, the better door is the old door.
    const upto = d.learned === null ? M.SEASONS : d.learned + 1;
    assert.deepEqual(d.bySeason.slice(0, upto), a.bySeason.slice(0, upto));
  }
});

test('the counts add up: everyone wronged has come back or has not, and was given something or was not', () => {
  for (const leaves of M.LEAVES) for (let seed = 1; seed <= 200; seed++) {
    const r = M.run({ leaves, seed }, true);
    assert.equal(r.wronged, r.back + r.never); assert.equal(r.back, r.met + r.away);
    assert.ok(r.fed <= r.passed && (r.fed + r.met <= r.left || /ecord$/.test(leaves)));
    assert.equal(sum(r.seasons.map((q) => q.wronged)), r.wronged);
  }
});

test('nobody comes back when chance never brings them, and then the better door never changes', () => {
  const a = M.ensemble({ leaves: 'better', chance: 0 }, 300), b = M.ensemble({ leaves: 'nothing', chance: 0 }, 300);
  assert.equal(a.back, 0); assert.equal(a.learnedRuns, 0); assert.equal(a.wronged, b.wronged);
});

test('a better door wrongs fewer later on, and gives nothing to those who come back', () => {
  const a = E({ leaves: 'nothing' }), b = E({ leaves: 'better' });
  assert.equal(sum(b.bySeason.slice(15)), 800); assert.equal(sum(a.bySeason.slice(15)), 1677); assert.equal(b.back, 3686); assert.equal(b.met, 0);
  says('it wrongs 800 people over 2,000 runs, where a door that never changes wrongs 1,677'); says('3,686 people come back to that door');
  let unlearned = 0; for (let seed = 1; seed <= M.RUNS; seed++) { const r = M.run({ leaves: 'better', seed }); if (r.wronged && r.learned === null) { unlearned++; assert.equal(r.back, 0); } }
  assert.equal(unlearned, 113); says('In 113 of the runs it wrongs somebody and none of them ever comes back');
});

test('a record serves whoever comes before the line fades, and is mostly about people who had gone', () => {
  const r = E({ leaves: 'record' }), whole = E({ leaves: 'record', fade: 0 });
  assert.equal(pc(r.met / r.back), '66.3%'); says('something to 66.3% of those who come back');
  assert.equal(whole.met, whole.back); assert.equal(Math.round(whole.lines / whole.runs), 71); assert.equal(Math.round(r.lines / r.runs), 28); says('hold 71 lines at the end of a run and not 28');
  let off = 0, wronged = 0; for (let seed = 1; seed <= M.RUNS; seed++) M.run({ leaves: 'record', seed }, true).seasons.forEach((q) => { off += q.off; wronged += q.wronged; });
  assert.equal(pc((off - wronged) / off), '95.4%'); says('95.4% of them really had gone');
});

test('sheaves left outside reach most who come back, go mostly to strangers, and run out in a crowd', () => {
  const c = E({ leaves: 'corner' });
  assert.equal(pc(c.met / c.back), '85.0%'); says('85.0% of those who come back find something there');
  assert.equal(c.left / c.runs, 60); assert.equal((c.fed / c.runs).toFixed(1), '36.6'); assert.equal((c.passed / c.runs).toFixed(0), '40'); assert.equal(Math.round(c.back / c.runs), 2);
  says('It leaves 60 sheaves in a run, and only about two of the people it wronged come by'); says('36.6 of the 40 who pass are fed');
  for (const sheaves of [1, 2, 3, 5]) { const row = [0, 2, 4, 6].map((strangers) => { const e = E({ leaves: 'corner', strangers, sheaves }); return e.met / e.back; }); for (let i = 1; i < 4; i++) assert.ok(row[i] < row[i - 1]); }
});

test('in the opening run the one who teaches the door finds the sheaves gone', () => {
  assert.ok(page.includes('strangers:2,seed:15}'));
  const r = M.run({ leaves: 'betterCorner', seed: 15 }, true), q = r.seasons[12];
  assert.equal(r.learned, 12); assert.deepEqual([q.back, q.met, q.strangers, q.fed], [1, 0, 4, 3]);
  says('comes in season 13. Four strangers come that season too, and there is nothing left for that person');
});

test('both together leave the fewest people with nothing, and still nobody goes to look', () => {
  const b = E({ leaves: 'betterCorner' }), z = E({ leaves: 'nothing' });
  assert.equal(b.away, 518); assert.equal(z.away, 4653); assert.equal(b.never, 1258); assert.equal(b.lines, 0);
  says('518 people in 2,000 runs come back and find nothing'); says('With neither it is ' + nm(z.away)); says('1,258 of those wronged by the better door never happen to come by');
});

test('which of the record and the sheaves does better depends on the settings', () => {
  const share = (o) => { const e = E(o); return e.met / e.back; };
  assert.ok(share({ leaves: 'corner' }) > share({ leaves: 'record' }));
  assert.ok(share({ leaves: 'corner', strangers: 6 }) < share({ leaves: 'record', strangers: 6 }));
  assert.ok(share({ leaves: 'corner' }) < share({ leaves: 'record', fade: 0 }));
  says('which of the record and the sheaf does better depends on them');
});

test('the table in bench/README.md is the one the engine gives', () => {
  const readme = fs.readFileSync(path.join(__dirname, '..', 'README.md'), 'utf8');
  for (const [leaves, label] of [['nothing', 'Nothing'], ['record', 'A record, a tenth of it fading each season'], ['corner', 'Three sheaves outside each season'], ['better', 'A better rule, once somebody has come back'], ['betterRecord', 'A better rule and a record'], ['betterCorner', 'A better rule and sheaves']]) {
    const e = E({ leaves });
    const row = '| ' + [label, nm(e.wronged), nm(sum(e.bySeason.slice(15))), nm(e.back), e.met ? pc(e.met / e.back) : '0', nm(e.away), nm(e.never)].join(' | ') + ' |';
    assert.ok(readme.includes(row), row);
  }
});

test('the main results hold on fresh runs', () => {
  for (const from of [2001, 4001]) {
    const z = E({ leaves: 'nothing' }, 2000, from), b = E({ leaves: 'better' }, 2000, from), r = E({ leaves: 'record' }, 2000, from), c = E({ leaves: 'corner' }, 2000, from), d = E({ leaves: 'betterCorner' }, 2000, from);
    const late = sum(b.bySeason.slice(15)) / sum(z.bySeason.slice(15)); assert.ok(late > 0.4 && late < 0.6, String(late));
    assert.ok(Math.abs(r.met / r.back - 0.663) < 0.03); assert.ok(Math.abs(c.met / c.back - 0.85) < 0.03);
    assert.ok(d.away < 0.16 * z.away); assert.ok(d.away < r.away && d.away < c.away);
  }
});

console.log('1..' + n + '\nall ' + n + ' passed');
