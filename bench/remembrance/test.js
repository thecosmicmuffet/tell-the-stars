'use strict';
const assert = require('node:assert/strict');
const M = require('./model.js');
const Missed = require('../missed/model.js');
let checks = 0;
function check(name, fn) { fn(); checks++; console.log('ok - ' + name); }
const defaultRows = {
  letter:   [1110, 214, 0, 0, 214, 0, 0, 0, 1324, 0],
  witness:  [1110, 214, 0, 0, 27, 187, 0, 0, 2648, 0],
  docket:   [1110, 214, 0, 0, 214, 0, 1284, 1004, 3612, 0],
  both:     [1297, 27, 0, 0, 27, 0, 411, 351, 3410, 0],
  census:   [1297, 27, 0, 0, 27, 0, 4467, 3485, 10600, 4056],
  shortcut: [1284, 0, 17, 23, 27, 13, 286, 250, 3184, 0]
};
const cols = ['certified', 'unresolved', 'falseRelease', 'luckyRelease', 'sourceMissing',
  'archiveUnread', 'asks', 'replies', 'letters', 'idleAsks'];
for (const mode of M.MODES) check('default row: ' + mode, () => {
  const r = M.ensemble(mode);
  assert.deepEqual([r.real, r.owed, r.released, r.idle], [1324, 614, 710, 676]);
  assert.deepEqual(cols.map(k => r[k]), defaultRows[mode]);
  assert.equal(r.real, r.certified + r.unresolved + r.falseRelease + r.luckyRelease);
});
check('clear wire answers all real promises and never invents an idle one', () => {
  for (const mode of M.MODES) for (const story of M.STORIES) {
    const r = M.run(mode, { story, loss: 0 });
    assert.equal(r.certified, story !== 'idle');
    assert.equal(r.status, story === 'idle' ? 'unknown' : story);
    assert.equal(r.guessed, false);
    assert.equal(r.counts.letter, +(story !== 'idle'));
  }
});
check('total loss cannot be repaired by questions or copies', () => {
  for (const mode of M.MODES) {
    const r = M.run(mode, { story: 'owed', loss: 1, copies: 4 });
    assert.equal(r.certified, false);
    assert.equal(r.sourceMissing, true);
    assert.equal(r.status, mode === 'shortcut' ? 'released' : 'unknown');
    assert.equal(r.falseRelease, mode === 'shortcut');
  }
});
check('idle census asks six times; a docket does not invent a promise', () => {
  for (const mode of M.MODES) {
    const r = M.run(mode, { loss: 0, story: 'idle' });
    assert.equal(r.counts.ask, mode === 'census' ? 6 : 0);
    assert.ok(r.counts.reply <= r.counts.ask);
    assert.ok(r.missingReplies <= r.counts.reply);
    assert.ok(r.missingReplies >= (mode === 'census' ? 5 : 0));
    assert.equal(r.expectation, false);
    assert.equal(r.status, 'unknown');
  }
});
check('witness alone and docket alone recover no additional answers; retained expectation avoids idle traffic', () => {
  for (let seed = 41; seed < 2041; seed++) for (const story of M.STORIES) {
    const p = { seed, story };
    const a = M.run('letter', p), b = M.run('witness', p), c = M.run('docket', p);
    const d = M.run('both', p), e = M.run('census', p);
    assert.equal(a.status, b.status); assert.equal(a.status, c.status);
    assert.equal(b.counts.ask, 0);
    assert.equal(d.status, e.status);
    assert.equal(d.counts.ask, story === 'idle' ? 0 : e.counts.ask);
    if (story !== 'idle') assert.deepEqual(d.counts, e.counts);
  }
});
check('matched hidden dispositions have identical traffic; no empty reply counts as release', () => {
  for (let seed = 41; seed < 2041; seed++) {
    const a = M.run('both', { seed, story: 'owed' });
    const b = M.run('both', { seed, story: 'released' });
    assert.deepEqual(a.counts, b.counts);
    assert.equal(a.certified, b.certified);
    if (!a.certified) assert.equal(a.status, b.status);
    assert.equal(a.guessed, false);
  }
});
check('after departure the writer sends nothing; asking is a read, not an amendment', () => {
  for (const mode of M.MODES) for (let seed = 41; seed < 141; seed++) {
    const r = M.run(mode, { seed, story: 'owed' }, true);
    for (const e of r.events) if (['send letter', 'send deposit'].includes(e.event)) {
      assert.equal(e.t, M.WRITTEN); assert.ok(e.t < M.DEPARTURE);
    }
    assert.ok(!r.certified || r.status === 'owed');
  }
});
check('source loss is exactly joint loss on direct and deposited roads', () => {
  for (let seed = 41; seed < 2041; seed++) for (const copies of [1, 2, 3, 4]) {
    const lost = Missed.keyed(seed, 1, 600) < .15 &&
      Array.from({ length: copies }, (_, i) => Missed.keyed(seed, i + 1, 601) < .15).every(Boolean);
    const r = M.run('both', { seed, copies, story: 'owed' });
    assert.equal(r.sourceMissing, lost);
    if (lost) assert.equal(r.status, 'unknown');
  }
});
check('a timeout cannot certify; a lucky guess is still unsigned', () => {
  const a = M.ensemble('shortcut', { story: 'owed' }), b = M.ensemble('shortcut', { story: 'released' });
  assert.equal(a.falseRelease, 58); assert.equal(b.luckyRelease, 58);
  assert.equal(a.certified, 1942); assert.equal(b.certified, 1942);
  assert.equal(a.archiveUnread, 20);
});
check('hand traces: both first roads lost, and recovery through continued inquiry', () => {
  const lost = M.run('both', { story: 'owed', seed: 104 }, true);
  assert.equal(lost.sourceMissing, true);
  assert.equal(lost.status, 'unknown');
  const late = M.run('both', { story: 'owed', seed: 42 }, true);
  const guess = M.run('shortcut', { story: 'owed', seed: 42 }, true);
  assert.equal(late.learnedAt, 84);
  assert.equal(late.status, 'owed');
  assert.equal(guess.falseRelease, true);
  assert.equal(guess.archiveUnread, true);
  assert.equal(guess.counts.ask, 2);
  assert.equal(late.counts.ask, 5);
  assert.equal(guess.events.at(-1).t, 42);
  assert.equal(guess.events.at(-1).event, 'assume release');
  assert.ok(!guess.events.some(e => e.event === 'late answer ignored'));
});
check('a signed answer arriving after the shortcut deadline is ignored', () => {
  const r = M.run('shortcut', { seed: 53, story: 'owed', expiry: 5 }, true);
  assert.deepEqual(r.events.filter(e => e.event === 'assume release'),
    [{ t: 17, event: 'assume release', detail: 'no signed answer' }]);
  assert.deepEqual(r.events.filter(e => e.event === 'late answer ignored'),
    [{ t: 19, event: 'late answer ignored', detail: 'owed' }]);
  assert.ok(r.events.some(e => e.t === 19 && e.event === 'arrive reply' && e.detail === 'owed'));
  assert.equal(r.falseRelease, true);
  assert.equal(r.archiveUnread, true);
  assert.equal(r.expectation, true);
  assert.equal(r.status, 'released');
  assert.equal(r.certified, false);
  assert.equal(r.learnedAt, null);
});
check('the retained docket makes an unresolved promise visible to the door', () => {
  const expected = { letter: [214, 0], witness: [214, 0], docket: [214, 214],
    both: [27, 27], census: [27, 0], shortcut: [0, 0] };
  for (const mode of M.MODES) {
    let unresolved = 0, withDocket = 0;
    for (let seed = 41; seed < 2041; seed++) {
      const r = M.run(mode, { seed, story: 'mixed' });
      if (!r.unresolved) continue;
      unresolved++;
      if (r.expectation) withDocket++;
      assert.equal(r.status, 'unknown');
      assert.equal(r.certified, false);
    }
    assert.deepEqual([unresolved, withDocket], expected[mode]);
  }
});
check('more than one deposit is the same authored record, not extra authority', () => {
  const a = M.run('both', { story: 'released', copies: 4, loss: 0 }, true);
  assert.equal(a.counts.deposit, 4);
  assert.equal(a.events.filter(e => e.event === 'read signed answer').length, 1);
  assert.equal(a.status, 'released');
});
check('unresolved evidence is partitioned into source loss and surviving unread record', () => {
  for (const copies of [1, 2, 3, 4]) {
    const a = M.ensemble('both', { story: 'owed', copies, fields: 10000 });
    assert.equal(a.unresolved, a.sourceMissing + a.archiveUnread);
  }
});
const robustness = [[1, 233, 230, 3], [2, 33, 30, 3], [3, 11, 8, 3], [4, 4, 0, 4]];
for (const [copies, unresolved, missing, unread] of robustness) check('10,000 stories, copies ' + copies, () => {
  const r = M.ensemble('both', { story: 'owed', fields: 10000, copies });
  assert.deepEqual([r.unresolved, r.sourceMissing, r.archiveUnread], [unresolved, missing, unread]);
});
check('eight disjoint or fresh seed blocks retain the result', () => {
  for (const [seed, unresolved, missing] of [[41,20,20],[1041,18,18],[2041,24,23],[3041,18,18],
    [4041,38,37],[5041,18,18],[10001,23,23],[50001,20,20]]) {
    const a = M.ensemble('both', { story: 'owed', fields: 1000, seed });
    const b = M.ensemble('letter', { story: 'owed', fields: 1000, seed });
    assert.deepEqual([a.unresolved, a.sourceMissing], [unresolved, missing]);
    assert.ok(a.unresolved < b.unresolved);
  }
});
console.log(checks + ' checks passed');
