'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const M = require('./model.js');
const Spare = require('../spare/model.js');
let n = 0;
function test(name, fn) { fn(); n++; console.log('ok ' + n + ' - ' + name); }
const cache = {};
const C = (o, count, from) => { const k = JSON.stringify([o || {}, count || 1000, from || 1]); return cache[k] || (cache[k] = M.compare(o || {}, count || 1000, from || 1)); };
const avg = (e, k) => (e[k] / e.runs).toFixed(1);
const whole = (e, k) => Math.round(e[k] / e.runs).toLocaleString('en-US');

test('settings keep their bounds and defaults', () => {
  const p = M.normalize({ way: 'tithe', spares: -1, tithe: 'x', share: 4, span: 2 });
  assert.deepEqual([p.spares, p.tithe, p.share, p.span], [0, 20, 1, 12]);
  assert.throws(() => M.normalize({ way: 'loan' }), /unknown way/);
  assert.deepEqual([M.PRICE, M.DEFAULTS.spares, M.DEFAULTS.rate, M.DEFAULTS.poor, M.DEFAULTS.watch], [Spare.PRICE, Spare.DEFAULTS.spares, Spare.DEFAULTS.rate, Spare.DEFAULTS.poor, Spare.DEFAULTS.watch]);
});

test('with no restocking and Spare\'s two years, the shed matches Spare\'s give rule', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const a = Spare.run({ seed, way: 'give' });
    const b = M.run({ seed, way: 'none', span: 104 });
    assert.equal(b.without, a.without, 'without ' + seed);
    assert.equal(b.helped, a.helped, 'helped ' + seed);
    assert.equal(b.cases, a.cases, 'cases ' + seed);
    assert.equal(b.never, a.never, 'never ' + seed);
  }
});

function whole_(c, o) {
  for (const w of M.WAYS) {
    const e = c[w];
    assert.equal(e.laid, e.bought * M.PRICE + e.purse, w + ' money ' + JSON.stringify(o));
    assert.equal(e.laid, e.fromHelped + e.fromGivers + e.fromHomes + e.fromFour, w + ' bearers');
    assert.equal(e.fromHelped + e.fromGivers + e.fromHomes + e.fromFour, M.KINDS.reduce((s, k) => s + e['bore_' + k], 0), w + ' kinds');
    assert.ok(e.unforeseen <= e.issued, w + ' unforeseen');
    assert.equal(e.issued + e.unissued, e.bought, w + ' bought spares');
    assert.equal(e.early + e.late, e.without, w + ' early and late');
    assert.equal(e.withoutFour + e.withoutHome, e.without, w + ' kinds of weeks');
    assert.ok(e.fromPoorer <= e.fromHomes);
  }
  assert.equal(c.none.bought, 0);
  assert.ok(c.none.helped <= c.none.runs * M.normalize(o).spares, 'no restocking helps at most the starting spares');
}

test('the counts stay whole and balance on the first thousand', () => {
  const c = C({});
  whole_(c, {});
  assert.ok(c.repay.without < c.tithe.without && c.tithe.without < c.named.without && c.named.without < c.none.without);
  assert.ok(c.tithe.late < c.repay.late && c.repay.early < c.tithe.early);
  assert.equal(c.repay.unforeseen, c.repay.issued);
  assert.equal(c.named.helped, 1000 * 11);
  assert.equal(c.tithe.bought, 1000 * 8);
});

test('the published figures are the engine\'s', () => {
  const c = C({});
  assert.deepEqual(M.WAYS.map((w) => whole(c[w], 'without')), ['2,013', '1,717', '1,910', '1,885']);
  assert.deepEqual(M.WAYS.map((w) => whole(c[w], 'early')), ['928', '636', '855', '866']);
  assert.deepEqual(M.WAYS.map((w) => whole(c[w], 'late')), ['1,085', '1,080', '1,055', '1,019']);
  assert.deepEqual(M.WAYS.map((w) => avg(c[w], 'bought')), ['0.0', '11.5', '7.0', '8.0']);
  assert.deepEqual(M.WAYS.map((w) => whole(c[w], 'laid')), ['0', '727', '420', '480']);
  assert.deepEqual(M.WAYS.map((w) => avg(c[w], 'unforeseen')), ['0.0', '11.5', '7.0', '4.7']);
  assert.deepEqual(M.WAYS.map((w) => avg(c[w], 'issued')), ['0.0', '11.5', '7.0', '7.9']);
  assert.deepEqual(M.KINDS.map((k) => avg(c.repay, 'bore_' + k)), ['73.9', '71.3', '70.8', '74.7', '435.9']);
  assert.equal(whole(c.tithe, 'fromPoorer'), '142');
  assert.equal(avg(c.none, 'cases'), '62.1');
  const t40 = C({ tithe: 40 }), t30 = C({ tithe: 30 }), s2 = C({ spares: 2 }), s8 = C({ spares: 8 });
  assert.deepEqual([whole(t30.tithe, 'without'), whole(t30.repay, 'without')], ['1,795', '1,717']);
  assert.deepEqual([whole(t40.tithe, 'without'), whole(t40.repay, 'without')], ['1,708', '1,717']);
  assert.deepEqual([whole(s2.repay, 'without'), whole(s2.tithe, 'without')], ['2,014', '1,954']);
  assert.deepEqual([whole(s8.repay, 'without'), whole(s8.tithe, 'without')], ['900', '1,746']);
  assert.ok(t40.tithe.without < t40.repay.without);
  assert.ok(s2.tithe.without < s2.repay.without && s2.named.without < s2.repay.without);
});

test('the page quotes the engine', () => {
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const F = {};
  const put = (pre, c) => { for (const w of M.WAYS) for (const k of M.FIELDS) {
    const small = /^(cases|helped|never|bought|left|issued|unforeseen|unissued|bore_)/.test(k);
    F[pre + w + '.' + k] = small ? avg(c[w], k) : whole(c[w], k);
  } };
  put('', C({})); put('t30.', C({ tithe: 30 })); put('t40.', C({ tithe: 40 })); put('s2.', C({ spares: 2 })); put('s8.', C({ spares: 8 }));
  const re = /data-f="([^"]+)">([^<]+)</g;
  let m, seen = 0;
  while ((m = re.exec(html))) { seen++; assert.ok(m[1] in F, 'unknown figure ' + m[1]); assert.equal(m[2], F[m[1]], m[1]); }
  assert.ok(seen >= 40, 'figures on the page: ' + seen);
  assert.ok(html.includes('Lay it up within the gates, and leave the gift a gift.'));
  assert.ok(html.includes('Z_GIFT_AS_LOAN'));
});

if (process.env.SHED_ROBUST) {
  test('fresh villages keep the order', () => {
    for (const from of [50001, 200001]) {
      const c = C({}, 1000, from);
      whole_(c, {});
      assert.ok(c.repay.without < c.tithe.without && c.tithe.without < c.named.without && c.named.without < c.none.without, 'from ' + from);
      assert.ok(c.tithe.late < c.repay.late, 'late from ' + from);
    }
  });
  test('moderate changes keep the counts whole', () => {
    for (const o of [{ tithe: 10 }, { tithe: 30 }, { gift: 10 }, { gift: 25 }, { homes: 8 }, { homes: 16 }, { givers: 2 }, { givers: 6 },
      { rate: 0.15 }, { rate: 0.25 }, { poor: 0.2 }, { poor: 0.5 }, { share: 0.2 }, { share: 0.6 }, { watch: 40 }, { watch: 78 }, { span: 260 }, { span: 468 }, { fourLay: 10 }]) {
      whole_(M.compare(o, 300, 70001), o);
    }
  });
  test('where the motto\'s stronger reading turns', () => {
    assert.ok(C({ tithe: 40 }).tithe.without < C({ tithe: 40 }).repay.without);
    assert.ok(C({ tithe: 30 }).tithe.without > C({ tithe: 30 }).repay.without);
    assert.ok(C({ spares: 2 }).tithe.without < C({ spares: 2 }).repay.without);
    assert.ok(C({ spares: 8 }).repay.without < C({ spares: 8 }).tithe.without);
  });
  test('the ends of the dials keep the counts whole', () => {
    for (const o of [{ spares: 0 }, { spares: 60 }, { rate: 0 }, { rate: 1 }, { givers: 0 }, { homes: 0 }, { tithe: 0 }, { gift: 0 }, { span: 12 }, { span: 624 }, { share: 0 }, { share: 1 }, { fourLay: 50 }, { year: 12 }]) {
      whole_(M.compare(o, 40, 1), o);
    }
  });
}
console.log('all ' + n + ' passed');
