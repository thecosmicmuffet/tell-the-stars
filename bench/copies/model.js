/**
 * The copies bench: one engine for the browser and Node.
 *
 * Four shores each hold a copy of the same 24 letters. Every tick, each letter
 * in each copy may slip, and become some other letter. Nobody holds the
 * original any more. Every `gap` ticks the shores may do something about it:
 *   - apart:  nothing. The copies never meet.
 *   - turn:   one shore, taking turns, recopies the whole word from the next.
 *   - first:  everyone recopies the whole word from shore 1.
 *   - quiet:  shore 1 reads all four, takes the reading most of them have, letter
 *             by letter, and tells nobody.
 *   - scribe: the same, and then everyone recopies from shore 1.
 *   - all:    every shore reads all four and takes the reading most of them have.
 * On a tie, a shore keeps the letter it has if that is one of the tied readings.
 *
 * The engine knows the original, so it can say which letters are right. The
 * shores never do.
 *
 * There are no stores or floors here. The only cost counted is `read`: how many
 * whole copies were read by somebody else.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CopiesModel = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var RULES = ['apart', 'turn', 'first', 'quiet', 'scribe', 'all'];
  var SHORES = 4, TICKS = 600;
  // Genesis 15:5, "and tell the stars, if thou be able to number them".
  var WORDS = ['וספר', 'הכוכבים', 'אם', 'תוכל', 'לספר', 'אתם'];
  // In pairs. The first five pairs are letters that copyists really do confuse;
  // the others are paired only so that every letter has a partner.
  var LETTERS = ['ב', 'כ', 'ד', 'ר', 'ה', 'ח', 'ו', 'י', 'ג', 'נ', 'ס', 'מ', 'ע', 'צ', 'ת', 'ק', 'ז', 'ט', 'א', 'ל', 'פ', 'ש'];
  var FINAL = { 'ם': 'מ', 'ן': 'נ', 'ך': 'כ', 'ף': 'פ', 'ץ': 'צ' };
  var ORIGINAL = WORDS.join('').split('').map(function (c) { return LETTERS.indexOf(FINAL[c] || c); });
  var LEN = ORIGINAL.length, SIZE = LETTERS.length;

  var DEFAULTS = Object.freeze({
    rate: 0.001,  // chance that one letter in one copy slips in one tick
    gap: 12,      // ticks between meetings
    alike: false, // true: a letter can only slip to its partner in LETTERS
    seed: 41
  });
  var MAX_RATE = 0.004;

  function normalize(input) {
    var o = input || {}, p = { rule: o.rule === undefined ? 'apart' : o.rule, alike: !!o.alike };
    function num(k, lo, hi, whole) {
      var x = o[k] == null ? DEFAULTS[k] : Number(o[k]);
      if (!isFinite(x)) x = DEFAULTS[k];
      p[k] = Math.min(hi, Math.max(lo, whole ? Math.round(x) : x));
    }
    num('rate', 0, MAX_RATE); num('gap', 1, TICKS, true); num('seed', 0, 4294967295, true);
    if (RULES.indexOf(p.rule) === -1) throw new Error('unknown rule: ' + p.rule);
    return p;
  }

  // Shared with word through rest, heard, set-down and the rest.
  function keyed(seed, tick, event) {
    var h = (seed ^ Math.imul(tick + 1, 0x9e3779b1) ^ Math.imul(event + 1, 0x85ebca6b)) >>> 0;
    h ^= h >>> 16; h = Math.imul(h, 0x7feb352d);
    h ^= h >>> 15; h = Math.imul(h, 0x846ca68b);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }

  // Every place and time in a field where a letter could slip at the highest
  // rate. Each rule sees the same slips. Kept, because drawing them is most of
  // the work.
  var kept = Object.create(null);
  function slips(seed) {
    if (kept[seed]) return kept[seed];
    var out = [];
    for (var t = 1; t <= TICKS; t++) for (var e = 0; e < SHORES * LEN; e++) {
      var u = keyed(seed, t, e);
      if (u < MAX_RATE) out.push([t, (e / LEN) | 0, e % LEN, u]);
    }
    return (kept[seed] = out);
  }

  // The commonest reading of one letter; a tie goes to `own` if it is in it,
  // and otherwise to the lowest-numbered shore that holds a tied reading.
  function commonest(copies, l, own) {
    var best = -1, most = 0;
    for (var i = 0; i < SHORES; i++) {
      var x = copies[i][l], n = 0;
      for (var j = 0; j < SHORES; j++) if (copies[j][l] === x) n++;
      if (n > most || (n === most && x === own)) { most = n; best = x; }
    }
    return best;
  }

  function run(input, trace) {
    var p = normalize(input), S = slips(p.seed), at = 0, meetings = 0, l, i;
    var c = []; for (i = 0; i < SHORES; i++) c.push(ORIGINAL.slice());
    var r = { p: p, copies: c, read: 0, slipped: 0, undone: 0, series: trace ? [c.map(function (x) { return x.slice(); })] : null };

    function recopy(to, from) { c[to] = from.slice(); r.read++; }
    function compare(who, seen) {
      var out = seen[who].slice();
      for (l = 0; l < LEN; l++) {
        out[l] = commonest(seen, l, seen[who][l]);
        if (seen[who][l] === ORIGINAL[l] && out[l] !== ORIGINAL[l]) r.undone++; // a right letter voted away
      }
      c[who] = out; r.read += SHORES - 1;
    }

    for (var t = 1; t <= TICKS; t++) {
      for (; at < S.length && S[at][0] === t; at++) {
        var s = S[at], u = s[3];
        if (u >= p.rate) continue;
        var was = c[s[1]][s[2]];
        c[s[1]][s[2]] = p.alike ? was ^ 1 : (was + 1 + Math.floor(u / p.rate * (SIZE - 1))) % SIZE;
        r.slipped++;
      }
      if (p.rule !== 'apart' && t % p.gap === 0) {
        var seen = c.slice(); // everyone reads what was there when they met
        if (p.rule === 'turn') { i = meetings % SHORES; recopy(i, seen[(i + 1) % SHORES]); }
        if (p.rule === 'quiet' || p.rule === 'scribe') compare(0, seen);
        if (p.rule === 'first' || p.rule === 'scribe') for (i = 1; i < SHORES; i++) recopy(i, c[0]);
        if (p.rule === 'all') for (i = 0; i < SHORES; i++) compare(i, seen);
        meetings++;
      }
      if (trace) r.series.push(c.map(function (x) { return x.slice(); }));
    }
    var m = measure(c);
    for (var k in m) r[k] = m[k];
    return r;
  }

  /* What can be said of four copies, as shares of the 24 letters.
     right:    letters that are right, averaged over the copies
     agree:    letters on which all four copies agree
     together: letters a reader gets right by taking the commonest of the four
               readings; when several tie, the chance that a blind pick is right
     held:     letters that at least one copy still has right
     fooled:   letters on which all four agree and all four are wrong */
  function measure(c) {
    var m = { right: 0, agree: 0, together: 0, held: 0, fooled: 0, each: c.map(function () { return 0; }) };
    for (var l = 0; l < LEN; l++) {
      var good = 0, counts = {}, most = 0, tied = 0;
      for (var i = 0; i < SHORES; i++) {
        var x = c[i][l];
        if (x === ORIGINAL[l]) { good++; m.each[i]++; }
        counts[x] = (counts[x] || 0) + 1; most = Math.max(most, counts[x]);
      }
      for (var k in counts) if (counts[k] === most) tied++;
      m.right += good / SHORES;
      if (most === SHORES) { m.agree++; if (!good) m.fooled++; }
      if (good) m.held++;
      if (counts[ORIGINAL[l]] === most) m.together += 1 / tied;
    }
    ['right', 'agree', 'together', 'held', 'fooled'].forEach(function (n) { m[n] /= LEN; });
    m.each = m.each.map(function (x) { return x / LEN; });
    return m;
  }

  // If nobody ever compares, each letter in each copy has one line of descent
  // back to the original, whoever copied whom. This is the chance it is right.
  function descent(input) {
    var p = normalize(input), k = p.alike ? 2 : SIZE;
    return 1 / k + (1 - 1 / k) * Math.pow(1 - p.rate * k / (k - 1), TICKS);
  }

  var FIELDS = 1000, NAMES = ['right', 'agree', 'together', 'held', 'fooled', 'read', 'slipped', 'undone'];
  function ensemble(input, count, first) {
    count = count || FIELDS; first = first || 1;
    var o = Object.assign({}, input), e = { fields: count, each: [0, 0, 0, 0] };
    NAMES.forEach(function (k) { e[k] = 0; });
    for (var s = first; s < first + count; s++) {
      o.seed = s;
      var r = run(o, false);
      NAMES.forEach(function (k) { e[k] += r[k] / count; });
      for (var i = 0; i < SHORES; i++) e.each[i] += r.each[i] / count;
    }
    return e;
  }

  return { RULES: RULES, DEFAULTS: DEFAULTS, MAX_RATE: MAX_RATE, SHORES: SHORES, TICKS: TICKS, FIELDS: FIELDS,
    WORDS: WORDS, LETTERS: LETTERS, FINAL: FINAL, ORIGINAL: ORIGINAL, normalize: normalize, keyed: keyed,
    slips: slips, commonest: commonest, measure: measure, descent: descent, run: run, ensemble: ensemble };
}));
