/* The midday bench. Hand the visit back.
   A visitor has agreed to come to a household in a certain week. Before that week, or in it,
   the visitor finds they won't be coming. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('../quiet/model.js'));
  else root.MiddayModel = make(root.QuietModel);
}(typeof self !== 'undefined' ? self : this, function (Quiet) {
  'use strict';

  var RUNS = 1000, MAX_SEED = 0x7ffffff, NEVER = 1e9, END = 40;
  var WAYS = ['kept', 'quiet', 'tell', 'hold', 'send', 'ask', 'ahead'];
  var NAMES = { kept: 'Nobody withdraws', quiet: 'Say nothing', tell: 'Tell the household', hold: 'Stay until replaced',
    send: 'Hand back, send someone', ask: 'Hand back, ask first', ahead: 'Ask first, with a second name' };
  var DEFAULTS = { way: 'ask', cannot: 0.5, road: 0.6, find: 0.4, welcome: 0.6, ahead: 0.5, patience: 2, tries: 2,
    lead: -1, lag: 1, walk: 1, confirm: 0, late: 0, seed: 1 };
  /* cannot, road, find, welcome, ahead: shares, explained at story().
     patience: weeks after the agreed one before a household that heard nothing gives up.
     tries:    how many people the field will offer or send.
     lead:     weeks of warning the visitor has; -1 draws 0 to 5.
     lag:      weeks the visitor's word takes to arrive.   walk: weeks between a yes arriving and the visit.
     confirm:  if above 0, the visitor was to confirm that many weeks ahead, and a missing confirmation opens a search.
     late:     weeks before a missing confirmation is noticed. 0 keeps the first version, where it is noticed at once. */
  var keyed = Quiet.keyed;

  function normalize(input) {
    var p = Object.assign({}, DEFAULTS, input || {});
    if (WAYS.indexOf(p.way) < 0) throw new Error('unknown way: ' + p.way);
    function num(k, lo, hi, whole) { var v = p[k] === null || p[k] === '' || !isFinite(Number(p[k])) ? DEFAULTS[k] : Number(p[k]); v = Math.max(lo, Math.min(hi, v)); p[k] = whole ? Math.round(v) : v; }
    ['cannot', 'road', 'find', 'welcome', 'ahead'].forEach(function (k) { num(k, 0, 1); });
    num('patience', 1, 6, true); num('tries', 1, 4, true); num('lead', -1, 5, true);
    num('lag', 0, 3, true); num('walk', 0, 2, true); num('confirm', 0, 5, true); num('late', 0, 3, true); num('seed', 0, MAX_SEED, true);
    return p;
  }

  /* One appointment. Nothing in it depends on what is done about it.
     due:    the agreed week.   known: the week the visitor learns they won't come.
     from, until: the household needs help from `from` up to but not including `until`.
     cannot: the visitor is unable to come. Otherwise they have chosen to stop and could manage this once.
     road:   the household can get word to the field by itself.
     ahead:  at booking, the household named a second person, who agreed and is free.
     free[w]: whether someone would take the visit on if looked for in week w.
     welcome[i]: whether the household would receive the i-th person found. */
  function story(input) {
    var p = normalize(input), k = function (t, e) { return keyed(p.seed, t, 5300 + e); };
    var due = 6 + Math.floor(k(0, 0) * 6), lead = p.lead >= 0 ? p.lead : Math.floor(k(0, 1) * 6);
    var s = { due: due, known: due - lead, from: due - Math.floor(k(0, 2) * 3), until: due + 4 + Math.floor(k(0, 3) * 9),
      cannot: k(0, 4) < p.cannot, road: k(0, 5) < p.road, ahead: k(0, 6) < p.ahead, free: [], welcome: [] };
    for (var w = 0; w < END; w++) s.free.push(k(w, 10) < p.find);
    for (var i = 0; i < 4; i++) s.welcome.push(k(i, 11) < p.welcome);
    return s;
  }

  /* unmet:    weeks the household needed help and had none.
     helped:   1 if a visit was received while help was needed.
     unaware:  weeks from `known` on in which the household still expected the first visitor.
     stranded: 1 if the agreed week ended with no visit and no word.
     unasked:  visits by someone the household hadn't agreed to.   refused: of those, turned away at the door.
     pressed:  1 if the first visitor came after choosing to stop.
     declined: offers the household said no to.
     idle:     visits that arrived after the need had passed. */
  var FIELDS = ['unmet', 'helped', 'unaware', 'stranded', 'unasked', 'refused', 'pressed', 'declined', 'idle'];

  /* All the field knows when it decides whether to look this week. */
  function looks(f, tries) { return f.open && !f.busy && f.week >= f.next && f.tried < tries; }

  function run(input, trace, given) {
    var p = normalize(input), s = given || story(p), way = p.way;
    var r = { log: [], at: NEVER, why: '' }; FIELDS.forEach(function (f) { r[f] = 0; });
    var f = { week: 0, open: false, next: 0, tried: 0, busy: false };
    var told = NEVER, heard = NEVER, visit = NEVER, kind = '', yes = false, answer = NEVER, reply = '';
    var helped = false, replaced = false, asked = false, sought = false, asking = way !== 'send';
    function need(w) { return w >= s.from && w < s.until; }
    function hear(w) { heard = Math.min(heard, w); }

    if (way === 'kept') { visit = s.due; kind = 'first'; yes = true; }
    else if (way !== 'quiet') {
      told = s.known + p.lag;
      if (way !== 'tell') hear(s.known + p.lag);
    }
    // An agreed confirmation: if the visitor already knew by then and stays silent, the field notices at once.
    if (way !== 'kept' && p.confirm > 0 && s.known <= s.due - p.confirm) hear(s.due - p.confirm + p.late);

    for (var w = 0; w < END; w++) {
      var did = ''; f.week = w;
      if (way !== 'kept') {
        if (w === heard && !sought) {
          sought = true; f.open = true; f.next = w;
          if (p.confirm > 0) told = Math.min(told, w + 1);
          if (way === 'ahead' && s.ahead) { visit = Math.max(s.due, w + 1); kind = 'second'; yes = true; f.busy = true; }
        }
        if (w === answer) {
          answer = NEVER;
          if (reply === 'yes') { visit = Math.max(s.due, w + p.walk); kind = 'other'; yes = true; replaced = true; }
          else if (reply === 'no') { r.declined++; f.busy = false; f.next = w; did = 'no'; }
          else if (reply === 'back') { f.busy = false; f.next = w; }
          else f.open = false;
        }
        if (!helped && w === s.due + p.patience && told > w) { told = w; did = 'gives up'; }
        // Knowing, and able to send, the household passes the word on to the field itself.
        if (!asked && !helped && told <= w && s.road && w < s.until) { asked = true; hear(w + 1); if (!sought) did = 'asks'; }
        if (way === 'hold' && !s.cannot && w === s.due && !replaced) {
          visit = w; kind = 'pressed'; yes = true; answer = NEVER; f.open = false; f.busy = true; sought = true;
        }
        if (looks(f, p.tries) && s.free[w]) {
          var ok = s.welcome[f.tried]; f.tried++; f.busy = true;
          if (asking) {
            // The offer arrives next week and the reply the week after.
            told = Math.min(told, w + 1); answer = w + 2;
            reply = w + 1 >= s.until ? 'over' : ok ? 'yes' : 'no'; did = 'offers';
          } else { visit = Math.max(s.due, w + 1); kind = 'sent'; yes = ok; }
        }
      }
      if (w === visit) {
        told = Math.min(told, w); visit = NEVER; f.open = false;
        if (kind === 'sent') r.unasked++;
        if (kind === 'pressed') r.pressed = 1;
        if (w >= s.until) { r.idle++; did = 'idle'; }
        else if (yes) { helped = true; r.helped = 1; r.at = w; did = 'visit'; }
        else { r.refused++; f.open = true; answer = w + 1; reply = 'back'; did = 'turned away'; }
      }
      var dark = way !== 'kept' && !helped && w >= s.known && told > w && w < s.until;
      if (dark) { r.unaware++; if (w === s.due) r.stranded = 1; }
      if (!helped && need(w)) r.unmet++;
      // In the last week of need, why nobody came: the field never heard, every offer was refused,
      // or no welcome visitor was found and brought in time.
      if (!helped && w === s.until - 1) r.why = !sought ? 'unheard' : r.declined + r.refused >= p.tries ? 'declined' : 'unfound';
      if (trace) r.log.push({ week: w, need: need(w) && !helped, helped: helped, dark: dark, did: did });
    }
    return r;
  }

  function blank() { var e = { runs: 0, unheard: 0, refusedAll: 0, unfound: 0 }; FIELDS.forEach(function (f) { e[f] = 0; }); return e; }
  function add(e, r) { e.runs++; if (r.why) e[r.why === 'declined' ? 'refusedAll' : r.why]++; FIELDS.forEach(function (f) { e[f] += r[f]; }); }
  function compare(input, count, from) {
    var p = normalize(input), n = count === undefined ? RUNS : count, start = from === undefined ? p.seed : from;
    if (!(n >= 1 && Math.floor(n) === n && start >= 0 && Math.floor(start) === start && start + n - 1 <= MAX_SEED)) throw new Error('bad range of seeds');
    var out = { runs: n, cannot: 0, roadless: 0, ahead: 0, ways: {} };
    WAYS.forEach(function (w) { out.ways[w] = blank(); ['cannot', 'could', 'roadless', 'roaded'].forEach(function (g) { out.ways[w][g] = blank(); }); });
    for (var i = 0; i < n; i++) {
      var q = Object.assign({}, p, { seed: start + i }), s = story(q);
      if (s.cannot) out.cannot++; if (!s.road) out.roadless++; if (s.ahead) out.ahead++;
      WAYS.forEach(function (w) {
        q.way = w; var r = run(q, false, s), e = out.ways[w];
        add(e, r); add(e[s.cannot ? 'cannot' : 'could'], r); add(e[s.road ? 'roaded' : 'roadless'], r);
      });
    }
    return out;
  }

  return { RUNS: RUNS, MAX_SEED: MAX_SEED, NEVER: NEVER, END: END, WAYS: WAYS, NAMES: NAMES, DEFAULTS: DEFAULTS, FIELDS: FIELDS,
    normalize: normalize, story: story, looks: looks, run: run, compare: compare };
}));
