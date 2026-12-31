/* The place bench. How do you point to a letter, when the line it stands in may
   have changed by the time your word arrives?

   The song in 2 Samuel 22 is also Psalm 18. A word sets out from someone reading
   the Samuel copy, naming one letter. While it travels, the other end changes its
   line, one difference at a time, toward the Psalm. Every change is a real
   difference between the two copies. Only the order they come in is invented.

   Text: the Westminster Leningrad Codex, written form where the margin has
   another reading, without points. Letters at the ends of words use their
   ordinary shapes here, so that a letter is the same letter wherever it stands. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.PlaceModel = make();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // One string to a verse.
  var SAMUEL = [
    'וידבר דוד ליהוה את דברי השירה הזאת ביומ הציל יהוה אתו מכפ כל איביו ומכפ שאול', 'ויאמר יהוה סלעי ומצדתי ומפלטי לי',
    'אלהי צורי אחסה בו מגני וקרנ ישעי משגבי ומנוסי משעי מחמס תשעני', 'מהלל אקרא יהוה ומאיבי אושע', 'כי אפפני משברי מות נחלי בליעל יבעתני',
    'חבלי שאול סבני קדמני מקשי מות', 'בצר לי אקרא יהוה ואל אלהי אקרא וישמע מהיכלו קולי ושועתי באזניו',
    'ותגעש ותרעש הארצ מוסדות השמימ ירגזו ויתגעשו כי חרה לו', 'עלה עשנ באפו ואש מפיו תאכל גחלימ בערו ממנו', 'ויט שמימ וירד וערפל תחת רגליו',
    'וירכב על כרוב ויעפ וירא על כנפי רוח', 'וישת חשכ סביבתיו סכות חשרת מימ עבי שחקימ', 'מנגה נגדו בערו גחלי אש', 'ירעמ מנ שמימ יהוה ועליונ יתנ קולו',
    'וישלח חצימ ויפיצמ ברק ויהממ', 'ויראו אפקי ימ יגלו מסדות תבל בגערת יהוה מנשמת רוח אפו', 'ישלח ממרומ יקחני ימשני ממימ רבימ',
    'יצילני מאיבי עז משנאי כי אמצו ממני', 'יקדמני ביומ אידי ויהי יהוה משענ לי', 'ויצא למרחב אתי יחלצני כי חפצ בי',
    'יגמלני יהוה כצדקתי כבר ידי ישיב לי', 'כי שמרתי דרכי יהוה ולא רשעתי מאלהי', 'כי כל משפטו לנגדי וחקתיו לא אסור ממנה',
    'ואהיה תמימ לו ואשתמרה מעוני', 'וישב יהוה לי כצדקתי כברי לנגד עיניו', 'עמ חסיד תתחסד עמ גבור תמימ תתממ', 'עמ נבר תתבר ועמ עקש תתפל',
    'ואת עמ עני תושיע ועיניכ על רמימ תשפיל', 'כי אתה נירי יהוה ויהוה יגיה חשכי', 'כי בכה ארוצ גדוד באלהי אדלג שור',
    'האל תמימ דרכו אמרת יהוה צרופה מגנ הוא לכל החסימ בו', 'כי מי אל מבלעדי יהוה ומי צור מבלעדי אלהינו', 'האל מעוזי חיל ויתר תמימ דרכו',
    'משוה רגליו כאילות ועל במותי יעמדני', 'מלמד ידי למלחמה ונחת קשת נחושה זרעתי', 'ותתנ לי מגנ ישעכ וענתכ תרבני', 'תרחיב צעדי תחתני ולא מעדו קרסלי',
    'ארדפה איבי ואשמידמ ולא אשוב עד כלותמ', 'ואכלמ ואמחצמ ולא יקומונ ויפלו תחת רגלי', 'ותזרני חיל למלחמה תכריע קמי תחתני',
    'ואיבי תתה לי ערפ משנאי ואצמיתמ', 'ישעו ואינ משיע אל יהוה ולא ענמ', 'ואשחקמ כעפר ארצ כטיט חוצות אדקמ ארקעמ',
    'ותפלטני מריבי עמי תשמרני לראש גוימ עמ לא ידעתי יעבדני', 'בני נכר יתכחשו לי לשמוע אזנ ישמעו לי', 'בני נכר יבלו ויחגרו ממסגרותמ',
    'חי יהוה וברוכ צורי וירמ אלהי צור ישעי', 'האל הנתנ נקמת לי ומוריד עמימ תחתני', 'ומוציאי מאיבי ומקמי תרוממני מאיש חמסימ תצילני',
    'על כנ אודכ יהוה בגוימ ולשמכ אזמר', 'מגדיל ישועות מלכו ועשה חסד למשיחו לדוד ולזרעו עד עולמ'
  ];
  var PSALM = [
    'למנצח לעבד יהוה לדוד אשר דבר ליהוה את דברי השירה הזאת ביומ הציל יהוה אותו מכפ כל איביו ומיד שאול', 'ויאמר ארחמכ יהוה חזקי',
    'יהוה סלעי ומצודתי ומפלטי אלי צורי אחסה בו מגני וקרנ ישעי משגבי', 'מהלל אקרא יהוה ומנ איבי אושע', 'אפפוני חבלי מות ונחלי בליעל יבעתוני',
    'חבלי שאול סבבוני קדמוני מוקשי מות', 'בצר לי אקרא יהוה ואל אלהי אשוע ישמע מהיכלו קולי ושועתי לפניו תבוא באזניו',
    'ותגעש ותרעש הארצ ומוסדי הרימ ירגזו ויתגעשו כי חרה לו', 'עלה עשנ באפו ואש מפיו תאכל גחלימ בערו ממנו', 'ויט שמימ וירד וערפל תחת רגליו',
    'וירכב על כרוב ויעפ וידא על כנפי רוח', 'ישת חשכ סתרו סביבותיו סכתו חשכת מימ עבי שחקימ', 'מנגה נגדו עביו עברו ברד וגחלי אש',
    'וירעמ בשמימ יהוה ועליונ יתנ קלו ברד וגחלי אש', 'וישלח חציו ויפיצמ וברקימ רב ויהממ', 'ויראו אפיקי מימ ויגלו מוסדות תבל מגערתכ יהוה מנשמת רוח אפכ',
    'ישלח ממרומ יקחני ימשני ממימ רבימ', 'יצילני מאיבי עז ומשנאי כי אמצו ממני', 'יקדמוני ביומ אידי ויהי יהוה למשענ לי',
    'ויוציאני למרחב יחלצני כי חפצ בי', 'יגמלני יהוה כצדקי כבר ידי ישיב לי', 'כי שמרתי דרכי יהוה ולא רשעתי מאלהי',
    'כי כל משפטיו לנגדי וחקתיו לא אסיר מני', 'ואהי תמימ עמו ואשתמר מעוני', 'וישב יהוה לי כצדקי כבר ידי לנגד עיניו', 'עמ חסיד תתחסד עמ גבר תמימ תתממ',
    'עמ נבר תתברר ועמ עקש תתפתל', 'כי אתה עמ עני תושיע ועינימ רמות תשפיל', 'כי אתה תאיר נרי יהוה אלהי יגיה חשכי', 'כי בכ ארצ גדוד ובאלהי אדלג שור',
    'האל תמימ דרכו אמרת יהוה צרופה מגנ הוא לכל החסימ בו', 'כי מי אלוה מבלעדי יהוה ומי צור זולתי אלהינו', 'האל המאזרני חיל ויתנ תמימ דרכי',
    'משוה רגלי כאילות ועל במתי יעמידני', 'מלמד ידי למלחמה ונחתה קשת נחושה זרועתי', 'ותתנ לי מגנ ישעכ וימינכ תסעדני וענותכ תרבני',
    'תרחיב צעדי תחתי ולא מעדו קרסלי', 'ארדופ אויבי ואשיגמ ולא אשוב עד כלותמ', 'אמחצמ ולא יכלו קומ יפלו תחת רגלי', 'ותאזרני חיל למלחמה תכריע קמי תחתי',
    'ואיבי נתתה לי ערפ ומשנאי אצמיתמ', 'ישועו ואינ מושיע על יהוה ולא ענמ', 'ואשחקמ כעפר על פני רוח כטיט חוצות אריקמ',
    'תפלטני מריבי עמ תשימני לראש גוימ עמ לא ידעתי יעבדוני', 'לשמע אזנ ישמעו לי בני נכר יכחשו לי', 'בני נכר יבלו ויחרגו ממסגרותיהמ',
    'חי יהוה וברוכ צורי וירומ אלוהי ישעי', 'האל הנותנ נקמות לי וידבר עמימ תחתי', 'מפלטי מאיבי אפ מנ קמי תרוממני מאיש חמס תצילני',
    'על כנ אודכ בגוימ יהוה ולשמכ אזמרה', 'מגדל ישועות מלכו ועשה חסד למשיחו לדוד ולזרעו עד עולמ'
  ];

  var ALEFBET = 'אבגדהוזחטיכלמנסעפצקרשת', FINAL = { 'כ': 'ך', 'מ': 'ם', 'נ': 'ן', 'פ': 'ף', 'צ': 'ץ' };
  var WAYS = ['count', 'letter', 'verse', 'near', 'both'];
  var DEFAULTS = { changes: null, reach: 3, seed: 1 };
  var BLOCK = 4, ORDERS = 400;

  // The shared unbiased hash of the other benches.
  function keyed(seed, tick, event) {
    var h = (seed | 0) ^ Math.imul((tick + 1) | 0, 0x9e3779b1) ^ Math.imul((event + 1) | 0, 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d); h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function isLetter(c) { return c !== ' ' && c !== '|'; }

  /* Lay one copy beside the other: the cheapest way to turn the first into the
     second. Two equal letters score 2, two equal gaps between words 1, a verse
     end against a word gap 0. A changed, added or dropped mark costs 1. A letter
     is never laid against a gap. */
  function lay(a, b) {
    var n = a.length, m = b.length, W = m + 1, s = new Int32Array((n + 1) * W), from = new Uint8Array((n + 1) * W), i, j;
    for (i = 1; i <= n; i++) { s[i * W] = -i; from[i * W] = 1; }
    for (j = 1; j <= m; j++) { s[j] = -j; from[j] = 2; }
    for (i = 1; i <= n; i++) for (j = 1; j <= m; j++) {
      var x = a[i - 1], y = b[j - 1], lx = isLetter(x), k = i * W + j;
      var pair = lx !== isLetter(y) ? -99 : x === y ? (lx ? 2 : 1) : lx ? -1 : 0;
      var best = s[k - W - 1] + pair, f = 0;
      if (s[k - W] - 1 > best) { best = s[k - W] - 1; f = 1; }
      if (s[k - 1] - 1 > best) { best = s[k - 1] - 1; f = 2; }
      s[k] = best; from[k] = f;
    }
    var out = [];
    for (i = n, j = m; i || j;) {
      var g = from[i * W + j];
      if (g === 0) out.push([a[--i], b[--j]]); else if (g === 1) out.push([a[--i], '']); else out.push(['', b[--j]]);
    }
    return out.reverse();
  }

  // The two copies as one list of pieces: kept as it is, or changed from a to b.
  var PIECES = (function () {
    var out = [];
    lay(SAMUEL.join('|'), PSALM.join('|')).forEach(function (p) {
      var same = p[0] === p[1], last = out[out.length - 1];
      if (last && last.same === same) { last.a += p[0]; last.b += p[1]; } else out.push({ same: same, a: p[0], b: p[1] });
    });
    var n = 0; out.forEach(function (p) { p.change = p.same ? -1 : n++; });
    return out;
  }());
  var CHANGES = PIECES.filter(function (p) { return !p.same; }).length;

  function normalize(input) {
    var p = Object.assign({}, DEFAULTS, input || {});
    function whole(v, lo, hi, d) { v = v === null || v === '' || !isFinite(Number(v)) ? d : Math.round(Number(v)); return Math.max(lo, Math.min(hi, v)); }
    p.changes = whole(p.changes, 0, CHANGES, CHANGES); p.reach = whole(p.reach, 1, 12, DEFAULTS.reach); p.seed = whole(p.seed, 0, 0x7fffffff, 1);
    return p;
  }

  // A line as letters, each with its verse and its number in the verse.
  function line(marks) {
    var L = { text: '', verse: [], inVerse: [], word: [], starts: [0] }, v = 0, w = 0, k = 0;
    for (var i = 0; i < marks.length; i++) {
      var c = marks[i];
      if (c === '|') { v++; w++; k = 0; L.starts.push(L.text.length); }
      else if (c === ' ') w++;
      else { L.text += c; L.verse.push(v); L.inVerse.push(k++); L.word.push(w); }
    }
    return L;
  }
  var HOME = line(SAMUEL.join('|'));

  // The line when the word arrives, with the first `changes` of the differences
  // made, in an order drawn from the seed (firstOf puts one of them first). where[i] is the place in it of
  // Samuel's letter i, or -1 if that letter has gone.
  function arrive(input) {
    var p = normalize(input), order = [], i;
    for (i = 0; i < CHANGES; i++) order.push([i === p.firstOf ? -1 : keyed(p.seed, i, 0), i]);
    order.sort(function (x, y) { return x[0] - y[0] || x[1] - y[1]; });
    var made = {}; order.slice(0, p.changes).forEach(function (x) { made[x[1]] = true; });
    var marks = '', where = [], at = 0;
    PIECES.forEach(function (q) {
      var now = q.same || !made[q.change], t = now ? q.a : q.b, n = 0, k;
      marks += t;
      for (k = 0; k < t.length; k++) if (isLetter(t[k])) n++;
      if (now) for (k = 0; k < n; k++) where.push(at + k);
      else for (k = 0; k < q.a.length; k++) if (isLetter(q.a[k])) where.push(-1);
      at += n;
    });
    var L = line(marks); L.where = where; L.marks = marks; return L;
  }

  function around(i, reach) {
    var from = Math.max(0, i - reach); return { text: HOME.text.slice(from, i + reach + 1), offset: i - from };
  }

  // Every place where these letters stand in a row. The line remembers its own
  // list for each length, so asking about every letter doesn't take all day.
  function find(L, s) {
    var n = s.length, all = (L.index = L.index || {})[n];
    if (!all) {
      all = L.index[n] = new Map();
      for (var i = 0; i + n <= L.text.length; i++) { var g = L.text.substr(i, n), h = all.get(g); if (h) h.push(i); else all.set(g, [i]); }
    }
    return all.get(s) || [];
  }

  /* Where does a word about Samuel's letter i end up in the line L?
     count:  go to the letter with that number, counting from the beginning
     letter: the same, and send it back if a different letter is there
     verse:  count inside the verse instead, and check the letter
     near:   look for the letter with its neighbours; send it back unless there is exactly one such place
     both:   look for the neighbours, and if there are several take the place nearest the number */
  function send(L, i, way, reach) {
    var c = HOME.text[i], n;
    if (way === 'count' || way === 'letter') n = i;
    else if (way === 'verse') {
      var v = HOME.verse[i], end = v + 1 < L.starts.length ? L.starts[v + 1] : L.text.length;
      n = v < L.starts.length ? L.starts[v] + HOME.inVerse[i] : L.text.length;
      if (n >= end) return { at: -1, found: 0 };
    } else {
      var s = around(i, reach), hits = find(L, s.text).map(function (k) { return k + s.offset; });
      if (!hits.length || (way === 'near' && hits.length > 1)) return { at: -1, found: hits.length };
      hits.sort(function (x, y) { return Math.abs(x - i) - Math.abs(y - i) || x - y; });
      return { at: hits[0], found: hits.length };
    }
    if (n >= L.text.length || (way !== 'count' && L.text[n] !== c)) return { at: -1, found: 0 };
    return { at: n, found: 1 };
  }

  // Send one word about every letter that is still there. Shares of those letters:
  // right (lands on it), wrong (lands on another and nobody notices), back (comes
  // back: `none` found nothing, `many` found more than one place).
  function tally(L, way, reach) {
    var t = { letters: 0, right: 0, wrong: 0, none: 0, many: 0, gone: 0, astray: 0 };
    for (var i = 0; i < HOME.text.length; i++) {
      var r = send(L, i, way, reach);
      if (L.where[i] < 0) { t.gone++; if (r.at >= 0) t.astray++; continue; }
      t.letters++;
      if (r.at === L.where[i]) t.right++; else if (r.at >= 0) t.wrong++; else if (r.found) t.many++; else t.none++;
    }
    ['right', 'wrong', 'none', 'many'].forEach(function (k) { t[k] /= t.letters; });
    t.back = t.none + t.many;
    return t;
  }

  // The check bench's sum on every four letters, kept from Samuel, read on L:
  // the share of blocks that go off, by plain count and by verse.
  function checks(L) {
    function sum(s) { for (var n = 0, i = 0; i < s.length; i++) n += ALEFBET.indexOf(s[i]); return n % 22; }
    var off = 0, n = 0, verses = 0, V = HOME.starts.length;
    for (var i = 0; i < HOME.text.length; i += BLOCK, n++) if (sum(HOME.text.slice(i, i + BLOCK)) !== sum(L.text.slice(i, i + BLOCK))) off++;
    function verse(X, v) { return X.text.slice(X.starts[v], v + 1 < X.starts.length ? X.starts[v + 1] : X.text.length); }
    for (var v = 0; v < V; v++) if (sum(verse(HOME, v)) !== sum(verse(L, v))) verses++;
    return { blocks: off / n, verses: verses / V, count: n };
  }

  // The average over many orders. After a single change there are only as many
  // cases as there are changes, so each is taken once.
  function ensemble(input, orders, first) {
    var p = normalize(input), e = {}, n = p.changes === 1 ? CHANGES : orders || ORDERS, i;
    if (p.changes === 0 || p.changes === CHANGES) n = 1;
    WAYS.forEach(function (w) { e[w] = { right: 0, wrong: 0, none: 0, many: 0, back: 0, letters: 0, gone: 0, astray: 0 }; });
    e.checks = { blocks: 0, verses: 0 }; e.orders = n;
    for (i = 0; i < n; i++) {
      var L = arrive({ changes: p.changes, seed: (first || 1) + i, firstOf: p.changes === 1 ? i : undefined });
      WAYS.forEach(function (w) { var t = tally(L, w, p.reach); for (var k in e[w]) e[w][k] += t[k] / n; });
      var c = checks(L); e.checks.blocks += c.blocks / n; e.checks.verses += c.verses / n;
    }
    return e;
  }

  return { SAMUEL: SAMUEL, PSALM: PSALM, ALEFBET: ALEFBET, FINAL: FINAL, WAYS: WAYS, DEFAULTS: DEFAULTS, PIECES: PIECES, CHANGES: CHANGES, HOME: HOME, BLOCK: BLOCK, ORDERS: ORDERS,
    keyed: keyed, lay: lay, line: line, normalize: normalize, arrive: arrive, around: around, send: send, tally: tally, checks: checks, ensemble: ensemble };
}));
