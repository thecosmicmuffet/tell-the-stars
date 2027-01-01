'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const M = require('./model.js');
const page = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const prose = page.slice(0, page.indexOf('<script')).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
const says = (t) => assert.ok(prose.includes(t), 'the page should say: ' + t);
const cache = {}, E = (o, n, f) => cache[JSON.stringify([o, n, f])] || (cache[JSON.stringify([o, n, f])] = M.ensemble(o, n, f));
const avg = (e, k) => (e[k] / e.runs).toFixed(1), good = (o) => avg(E(o), 'right'), later = (M.STEWARDS - 1) * M.RUNS;
let n = 0;
function test(name, fn) { fn(); n++; console.log('ok ' + n + ' - ' + name); }

test('a run repeats exactly, and bad input is refused or brought into range', () => {
  assert.deepEqual(M.run({ note: 'both', seed: 121 }, true), M.run({ note: 'both', seed: 121 }, true));
  assert.throws(() => M.run({ note: 'rumour' }));
  assert.equal(M.normalize({ turns: 9 }).turns, 1); assert.equal(M.normalize({ telling: 'x' }).telling, M.DEFAULTS.telling); assert.equal(M.normalize({}).listens, true);
});

test('every day is good, wrong or spent explaining, whatever the note, and the world does not depend on the note', () => {
  for (const note of M.NOTES) for (const listens of [true, false]) for (const mistaken of [true, false]) for (let seed = 1; seed <= 150; seed++) {
    const r = M.run({ note, listens, mistaken, seed }, true), W = M.world(M.normalize({ seed }));
    assert.equal(r.right + r.wrong + r.telling, r.days); assert.equal(r.log.length, r.days); assert.equal(r.need, W.need);
    r.log.forEach((d) => {
      assert.equal(d.weather, W.weather[d.day]);
      if (d.did !== null) assert.equal(d.right, d.did === M.right(W.need, d.weather));
      if (d.said) assert.ok(W.speaks[d.day]);
    });
    if (note === 'nothing' || note === 'errand') assert.equal(r.telling, 0);
  }
});

test('a steward who stays needs no note, and a note is only as good as the one who hears it', () => {
  assert.equal(E({ stays: true }, 200).right, 200 * 60);
  const clear = E({ note: 'reason', misheard: 0 }, 300); assert.equal(clear.wrong, 0); assert.equal(clear.telling, 300 * 5);
  const none = E({ note: 'errand', misheard: 0, turns: 0 }, 300); assert.equal(none.wrong, 0);
});

test('a listening steward never does twice what the person has said is wrong for that weather', () => {
  for (const note of M.NOTES) for (let seed = 1; seed <= 300; seed++) {
    const no = {};
    M.run({ note, seed, speaks: 0.5 }, true).log.forEach((d) => {
      if (d.did === null) return;
      assert.ok(!(no[d.steward] || new Set()).has((d.did - d.weather + 6) % 6));
      if (d.said === 'no') (no[d.steward] = no[d.steward] || new Set()).add((d.did - d.weather + 6) % 6);
    });
  }
});

test('the four notes, by default', () => {
  assert.deepEqual(M.NOTES.map((note) => good({ note })), ['27.7', '37.4', '49.1', '53.7']);
  says('It gives the person 37.4 good days of sixty, where nothing at all gives 27.7');
  assert.equal(avg(E({ note: 'nothing' }), 'corrected'), '8.1'); assert.ok(E({ note: 'both' }).corrected / M.RUNS < 0.05); says('say “no, not that” 8.1 times');
});

test('a reason alone is misheard along the way, and the errand beside it catches that', () => {
  const r = E({ note: 'reason' }), b = E({ note: 'both' });
  assert.equal((100 * r.carried / later).toFixed(1), '16.1'); says('16.1% of the later stewards begin with the wrong reason');
  assert.equal((100 * b.carried / later).toFixed(1), '0.4'); says('With both, 0.4% begin with the wrong reason');
  for (const turns of [0, 0.05, 0.5]) assert.equal(E({ note: 'reason', turns }).right, r.right);
});

test('telling the reason twice does as well as sending the errand with it', () => {
  // The same engine, with the errand taken from a second hearing of the reason.
  let src = fs.readFileSync(path.join(__dirname, 'model.js'), 'utf8'), swaps = 0;
  src = src.replace(/heardErrand = (u\([^)]*\)) < p\.misheard \? other\(told, (u\([^)]*\))\) : told;/g, (_, a, b) => { swaps++; return 'heardErrand = right(' + a + ' < p.misheard ? other(toldNeed, ' + b + ') : toldNeed, last);'; });
  assert.equal(swaps, 2);
  const m = { exports: {} }; new Function('module', 'exports', 'require', src)(m, m.exports, () => M.Quiet);
  assert.ok(Math.abs(m.exports.ensemble({ note: 'both' }).right - E({ note: 'both' }).right) < 0.1 * M.RUNS); says('I tried telling the reason twice and no errand, and it does just as well');
});

test('when the first steward is mistaken and nobody listens, the best note is the worst', () => {
  const deaf = M.NOTES.map((note) => E({ note, mistaken: true, listens: false })), hear = M.NOTES.map((note) => E({ note, mistaken: true }));
  assert.equal(avg(deaf[3], 'right'), '0.0'); assert.ok(deaf[3].right < deaf[2].right && deaf[2].right < deaf[1].right && deaf[1].right < deaf[0].right);
  assert.equal(avg(deaf[0], 'right'), '8.3'); says('Leaving nothing gives each of them 8.3, by luck'); assert.equal(deaf[3].right, 162); says('Leaving both gives 162 good days among 4,000 people');
  assert.equal(avg(deaf[3], 'corrected'), '13.4'); says('They say so 13.4 times');
  assert.ok(hear[3].right > hear[2].right && hear[2].right > hear[1].right && hear[1].right > hear[0].right);
  assert.equal(avg(hear[3], 'right'), '38.3'); assert.equal((hear[3].byStay[5] / M.RUNS).toFixed(1), '9.3'); says('with 38.3 good days, and by the last steward it’s 9.3 in ten');
});

test('an errand is enough when nothing changes or the person can always be asked, and explaining can cost too much', () => {
  assert.ok(E({ note: 'errand', turns: 0 }).right > E({ note: 'both', turns: 0 }).right); assert.ok(E({ note: 'errand', turns: 0.05 }).right < E({ note: 'both', turns: 0.05 }).right);
  assert.deepEqual([good({ note: 'errand', speaks: 1 }), good({ note: 'both', speaks: 1 })], ['55.8', '53.8']); says('with 55.8 to 53.8');
  assert.deepEqual([good({ note: 'errand', telling: 4 }), good({ note: 'reason', telling: 4 })], ['37.4', '34.5']); says('the errand beats the reason alone, 37.4 to 34.5');
});

test('the table in bench/README.md is the one the engine gives', () => {
  const readme = fs.readFileSync(path.join(__dirname, '..', 'README.md'), 'utf8'), N = { nothing: 'Nothing', errand: 'The errand', reason: 'The reason', both: 'Both' };
  for (const note of M.NOTES) {
    const row = '| ' + [N[note], good({ note }), avg(E({ note }), 'corrected'), good({ note, mistaken: true }), good({ note, mistaken: true, listens: false })].join(' | ') + ' |';
    assert.ok(readme.includes(row), row);
  }
});

test('the main results hold on fresh people', () => {
  for (const from of [10001, 20001]) {
    const g = M.NOTES.map((note) => E({ note }, 4000, from).right / 4000); [27.7, 37.4, 49.1, 53.7].forEach((x, i) => assert.ok(Math.abs(g[i] - x) < 0.7, M.NOTES[i] + ' ' + g[i]));
    const d = M.NOTES.map((note) => E({ note, mistaken: true, listens: false }, 4000, from).right / 4000); assert.ok(d[3] < 0.1 && d[2] < d[0] && d[0] > 7);
  }
});

console.log('1..' + n + '\nall ' + n + ' passed');
