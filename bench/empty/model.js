/* The empty place bench. Twelve people come to a field each week, some of them
   for others at home. One week somebody's place is empty. The field can see that,
   and it can't see why. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('../quiet/model.js'));
  else root.EmptyModel = make(root.QuietModel);
}(typeof self !== 'undefined' ? self : this, function (Quiet) {
  'use strict';

  // How many people are at home behind each of the twelve who come. The field doesn't know.
  var HOMES = [0, 0, 0, 0, 0, 0, 1, 1, 1, 2, 3, 3], WEEKS = 52, NEVER = 99, RUNS = 2000;
  var WHY = ['here', 'rest', 'ill', 'away', 'moved', 'lost'];
  var WAYS = [
    { id: 'nobody', name: 'Nobody asks', send: false, after: NEVER },
    { id: 'once', name: 'Knock the first week', send: false, after: 1 },
    { id: 'second', name: 'Knock the second week', send: false, after: 2 },
    { id: 'send', name: 'Send a portion, never ask', send: true, after: NEVER },
    { id: 'both', name: 'Send a portion, then knock', send: true, after: 3 }
  ];
  var DEFAULTS = { rest: 0.08, ill: 0.02, away: 0.01, moved: 0.002, lost: 0.002, astray: 0.1, send: true, after: 3, usual: true, overhears: true, seed: 1 };
  var keyed = Quiet.keyed;

  function normalize(input) {
    var p = Object.assign({}, DEFAULTS, input || {});
    function num(k, lo, hi, whole) { var v = p[k] === null || p[k] === '' || !isFinite(Number(p[k])) ? DEFAULTS[k] : Number(p[k]); v = Math.max(lo, Math.min(hi, v)); p[k] = whole ? Math.round(v) : v; }
    ['rest', 'ill', 'away', 'moved', 'lost'].forEach(function (k) { num(k, 0, 0.2); });
    num('astray', 0, 1); num('after', 1, NEVER, true); num('seed', 0, 0x3ffffff, true); p.send = p.send !== false; p.usual = p.usual !== false; p.overhears = p.overhears !== false;
    return p;
  }

  /* Why each place is empty, week by week. It's the same whatever the field does.
     rest:  one week. They have enough and are having a quiet week.
     ill:   one to six weeks. Nobody can come, and nobody in the house has anything.
     away:  one to four weeks. They have enough, and would rather nobody came to the door.
     moved: for good. The house is empty.
     lost:  for good. The one who came has died. Those at home have nothing, until somebody finds them.
            Where nobody was at home it's the same as moved. */
  function reasons(p) {
    return HOMES.map(function (home, h) {
      var out = [], why = 'here', left = 0;
      for (var w = 0; w < WEEKS; w++) {
        if (left > 0) left--;
        if (left === 0) {
          var k = w * 16 + h, u = keyed(p.seed, k, 1400), v = keyed(p.seed, k, 1401), at = 0;
          why = 'here';
          [['rest', p.rest, 1], ['ill', p.ill, 1 + Math.floor(6 * v)], ['away', p.away, 1 + Math.floor(4 * v)], ['moved', p.moved, WEEKS], ['lost', p.lost, WEEKS]].some(function (c) {
            at += c[1]; if (u < at) { why = c[0]; left = c[2]; return true; } return false;
          });
          if (why === 'lost' && !home) why = 'moved';
        }
        out.push(why);
      }
      return out;
    });
  }

  /* send:  a portion is left at the door in every empty week until somebody has knocked. It's the size that hand usually took,
          or one measure if the field doesn't remember (`usual`). A share of them (`astray`) never reach the house.
     after: somebody knocks once a place has been empty this many weeks running. Whoever answers the door is asked one thing: do you need anything?
          If they do, they're brought bread that week and every week until they can come. If the one who came has died, somebody
          at home or next door comes in their place from then on. If not, they're left alone until the place fills again.
     The field decides from the empty place, and from what it was told at a door, with one exception that was my mistake.
     When a house that said it was fine falls into need, the field stops counting it as fine, and nobody has told it.
     The published figures have that in them. With overhears: false the field knows only what it's told. */
  function run(input, trace, custom) {
    var p = normalize(input), why = custom || reasons(p), out = { hungry: 0, spells: 0, long: 0, worst: 0, knocks: 0, needless: 0, unwelcome: 0, sent: 0, unneeded: 0, astray: 0, brought: 0, empty: 0, homes: [] };
    HOMES.forEach(function (home, h) {
      var size = 1 + home, gap = 0, told = null, filled = false, streak = 0, log = [];
      for (var w = 0; w < WEEKS; w++) {
        var r = filled ? 'here' : why[h][w], needs = r === 'ill' || r === 'lost', mouths = !needs ? 0 : r === 'lost' ? home : size, got = 0, did = null, portion = p.usual ? size : 1;
        if (r === 'here') { gap = 0; told = null; }
        else {
          gap++; out.empty++;
          if (told === 'needs' && !needs) told = 'fine';                 // better again, and says so
          else if (told === 'fine' && needs && p.overhears) { told = null; gap = 1; }   // a new trouble. Nobody told the field, so it shouldn't know. See overhears.
          if (told === null && gap >= p.after) {
            did = 'knock'; out.knocks++; told = needs ? 'needs' : 'fine';
            if (r === 'rest' || r === 'moved') out.needless++; if (r === 'away') out.unwelcome++;
          }
          if (needs && told === 'needs') { got = mouths; out.brought += mouths; if (did === null) did = 'bring'; if (r === 'lost') filled = true; }
          if (told === null && p.send) {
            did = 'send'; out.sent += portion;
            if (keyed(p.seed, w * 16 + h, 1402) < p.astray) out.astray += portion;
            else { got = Math.min(portion, mouths); out.unneeded += portion - got; }
          }
        }
        var short = mouths - got, fed = short === 0; out.hungry += short;
        if (fed) { if (streak) { out.spells++; if (streak >= 3) out.long++; } streak = 0; } else { streak++; if (streak > out.worst) out.worst = streak; }
        if (trace) log.push({ why: r, did: did, short: short });
      }
      if (streak) { out.spells++; if (streak >= 3) out.long++; }
      if (trace) out.homes.push(log);
    });
    return out;
  }
  var FIELDS = ['hungry', 'spells', 'long', 'knocks', 'needless', 'unwelcome', 'sent', 'unneeded', 'astray', 'brought', 'empty', 'worst'];
  function ensemble(input, count, from) {
    var p = normalize(input), n = count || RUNS, e = { runs: n }; FIELDS.forEach(function (k) { e[k] = 0; });
    for (var i = 0; i < n; i++) { var r = run(Object.assign({}, p, { seed: (from === undefined ? 1 : from) + i })); FIELDS.forEach(function (k) { e[k] += r[k]; }); }
    return e;
  }
  return { HOMES: HOMES, WEEKS: WEEKS, NEVER: NEVER, RUNS: RUNS, WHY: WHY, WAYS: WAYS, DEFAULTS: DEFAULTS, normalize: normalize, reasons: reasons, run: run, ensemble: ensemble, Quiet: Quiet };
}));
