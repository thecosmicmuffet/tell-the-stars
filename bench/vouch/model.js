/* The vouch bench. Where papers were lost together, hear those who lost them.
   A keeper holds forty things. Their owners come from four villages, and some have lost their papers.
   Someone else may claim the same thing. The rules differ in whose word counts for a claimant without papers. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('../quiet/model.js'));
  else root.VouchModel = make(root.QuietModel);
}(typeof self !== 'undefined' ? self : this, function (Quiet) {
  'use strict';

  var RUNS = 1000, MAX_SEED = 0x7ffffff, SIZE = 40, VILLAGES = 4, keyed = Quiet.keyed;
  var WAYS = ['papers', 'once', 'passed', 'any', 'two', 'challenged', 'unreturned'];
  var NAMES = { papers: 'Papers only', once: 'One witness who has papers', passed: 'One witness traced back to papers',
    any: 'Any one witness', two: 'Any two witnesses', challenged: 'One witness, two if challenged', unreturned: 'Any witness, unless they vouch for each other' };
  /* lost:     share of owners who have lost their papers, on average.
     together: how far the loss falls on one village. 0: every village alike. Above 0, one village loses more and the other three less.
     absent:   share of owners who never come.   rival: chance that someone else claims a thing.
     know:     chance that two owners of one village know each other.   far: the same across villages.
     speak:    chance that someone who knows an owner speaks for them, drawn for each direction.
     mistaken: chance that one owner, chosen at random, speaks for a rival.
     band:     share of rivals who came with others and speak for them.   group: how many travel together.
     oneway:   1 if each in a group speaks only for the next, so that in a group of three or more no word is returned.
     settle:   how belief is passed on from those with papers. 0: anyone reached may pass it on, even if their own claim is
               disputed, and every thing is decided once at the end. 1: only those given their thing pass it on, and a thing
               once decided stays decided. 2: only those given their thing pass it on, and every thing is looked at again.
     narrow:   1 if the rule against returned words refuses them only between two people without papers. A control. */
  var DEFAULTS = { way: 'passed', lost: 0.5, together: 0.8, absent: 0.15, rival: 0.4, know: 0.3, far: 0.01, speak: 0.7,
    mistaken: 0.1, band: 0.3, group: 2, oneway: 0, settle: 0, narrow: 0, seed: 1 };

  function normalize(input) {
    var p = Object.assign({}, DEFAULTS, input || {});
    if (WAYS.indexOf(p.way) < 0) throw new Error('unknown way: ' + p.way);
    function num(k, lo, hi, whole) {
      var v = p[k] === null || p[k] === '' ? NaN : Number(p[k]);
      if (!isFinite(v)) v = DEFAULTS[k];
      v = Math.min(hi, Math.max(lo, v)); p[k] = whole ? Math.round(v) : v;
    }
    ['lost', 'together', 'absent', 'rival', 'know', 'far', 'speak', 'mistaken', 'band'].forEach(function (k) { num(k, 0, 1); });
    num('group', 2, 10, true); num('oneway', 0, 1, true); num('settle', 0, 2, true); num('narrow', 0, 1, true); num('seed', 0, MAX_SEED, true);
    return p;
  }

  /* Chance of losing papers in the hardest-hit village and in the others. The average over all four stays `lost`. */
  function rates(p) {
    var lift = p.together * Math.min(1 - p.lost, (VILLAGES - 1) * p.lost);
    return { heavy: p.lost + lift, light: p.lost - lift / (VILLAGES - 1) };
  }

  /* Everything drawn beforehand, the same under every rule. Claimant i owns thing i; claimant i + SIZE is the rival for it.
     `by` lists those who speak for a claimant. */
  function story(input) {
    var p = normalize(input), q = rates(p), per = SIZE / VILLAGES, c = [], i, j;
    var k = function (t, e) { return keyed(p.seed, t, 12000 + e); };
    var hit = Math.floor(k(0, 0) * VILLAGES);
    for (i = 0; i < SIZE; i++) {
      var v = Math.floor(i / per);
      c.push({ id: i, thing: i, owner: true, village: v, here: k(i, 1) >= p.absent, papers: k(i, 2) >= (v === hit ? q.heavy : q.light), by: [] });
    }
    for (i = 0; i < SIZE; i++) for (j = i + 1; j < SIZE; j++) {
      var t = i * SIZE + j;
      if (k(t, 3) < (c[i].village === c[j].village ? p.know : p.far) && c[i].here && c[j].here) {
        if (k(t, 4) < p.speak) c[j].by.push(i);
        if (k(t, 5) < p.speak) c[i].by.push(j);
      }
    }
    var band = [];
    for (i = 0; i < SIZE; i++) {
      var r = { id: SIZE + i, thing: i, owner: false, village: -1, here: k(i, 6) < p.rival, papers: false, by: [] };
      c.push(r);
      var who = (i + 1 + Math.floor(k(i, 8) * (SIZE - 1))) % SIZE;
      if (r.here && k(i, 7) < p.mistaken && c[who].here) r.by.push(who);
      if (r.here && k(i, 9) < p.band) band.push({ r: r, o: k(i, 10) });
    }
    band.sort(function (a, b) { return a.o - b.o || a.r.id - b.r.id; });
    for (i = 0; i + p.group <= band.length; i += p.group) { // anyone left over travels alone
      var g = band.slice(i, i + p.group).map(function (b) { return b.r; });
      g.forEach(function (a, x) {
        g.forEach(function (b, y) { if (x !== y && (!p.oneway || y === (x + 1) % g.length)) b.by.push(a.id); });
      });
    }
    return { size: SIZE, hit: hit, c: c };
  }

  /* What the keeper sees: who came, for which thing, with papers or without, and who speaks for whom.
     The rules in `decide` never read ownership from the numbers, but the numbers do carry it (id === thing for an owner),
     so this view hides nothing from a rule that chose to look. */
  function view(s) {
    return { size: s.size, c: s.c.map(function (x) { return { id: x.id, thing: x.thing, here: x.here, papers: x.here && x.papers, by: x.by }; }) };
  }

  /* Returns, for each thing, the claimant it goes to, -1 if nobody qualified, or -2 if more than one did. */
  function decide(v, way, settle, narrow) {
    var c = v.c, claims = [], i, first = c.map(function (x) { return x.papers; });
    for (i = 0; i < v.size; i++) claims.push([]);
    c.forEach(function (x) { if (x.here) claims[x.thing].push(x); });
    var count = function (x, f) { var n = 0; for (var j = 0; j < x.by.length; j++) if (f(x.by[j])) n++; return n; };
    var ok = function (x, many, B) {
      switch (way) {
        case 'once': return count(x, function (w) { return first[w]; }) >= 1;
        case 'passed': return count(x, function (w) { return B[w]; }) >= 1;
        case 'any': return x.by.length >= 1;
        case 'two': return x.by.length >= 2;
        case 'challenged': return x.by.length >= (many ? 2 : 1);
        case 'unreturned': return count(x, function (w) { return (narrow && c[w].papers) || c[w].by.indexOf(x.id) < 0; }) >= 1;
        default: return false;
      }
    };
    var look = function (B, before) {
      return claims.map(function (cs, t) {
        if (before && before[t] !== -1) return before[t];
        var q = cs.filter(function (x) { return x.papers; });
        if (!q.length) q = cs.filter(function (x) { return ok(x, cs.length > 1, B); });
        return q.length === 1 ? q[0].id : q.length ? -2 : -1;
      });
    };
    var B = first, d = look(B), rounds = 0, unsettled = 0;
    if (way === 'passed') {
      var seen = {}, order = [];
      for (;;) {
        var N = c.map(function () { return false; });
        if (settle === 0) claims.forEach(function (cs) {
          var shown = cs.some(function (x) { return x.papers; });
          cs.forEach(function (x) { N[x.id] = x.papers || (!shown && (B[x.id] || ok(x, cs.length > 1, B))); });
        });
        else d.forEach(function (w) { if (w >= 0) N[w] = true; });
        if (N.every(function (b, j) { return b === B[j]; })) break;
        var key = N.map(Number).join('');
        if (seen[key]) {
          /* Only under settle 2. Going round in a circle: hold as disputed every thing whose outcome changes within it. */
          unsettled = 1;
          var loop = order.slice(order.indexOf(key)).map(function (z) { return seen[z]; });
          d = d.map(function (w, t) { return loop.every(function (o) { return o[t] === w; }) ? w : -2; });
          break;
        }
        B = N; d = look(B, settle === 1 ? d : null); seen[key] = d; order.push(key); rounds++;
      }
    }
    return { to: d, rounds: rounds, unsettled: unsettled };
  }

  /* came: owners who came.   bare: of those, the ones without papers.   rivals: other claimants.
     right, wrong, held: where the forty things ended.   disputed: things held because both claimants qualified.
     unclaimed: things held that nobody came for.   waiting: owners who came and whose thing is held.
     taken: owners who came and whose thing went to the rival.   away: things of absent owners that went to a rival.
     back: bare owners who got their thing.   hitBare, hitBack: the same in the hardest-hit village.
     alone: bare owners nobody speaks for.   rounds: steps belief was passed along.   unsettled: 1 if that went round in a circle. */
  var FIELDS = ['came', 'bare', 'rivals', 'right', 'wrong', 'held', 'disputed', 'unclaimed', 'waiting', 'taken', 'away', 'back', 'hitBare', 'hitBack', 'alone', 'rounds', 'unsettled'];

  function run(input, trace, given) {
    var p = normalize(input), s = given || story(p), n = s.size, D = decide(view(s), p.way, p.settle, p.narrow), r = {};
    FIELDS.forEach(function (f) { r[f] = 0; });
    r.rounds = D.rounds; r.unsettled = D.unsettled;
    var cs = [];
    for (var i = 0; i < n; i++) cs.push({ o: null, any: false });
    s.c.forEach(function (x) {
      if (x.owner) cs[x.thing].o = x; else if (x.here) r.rivals++;
      if (x.here) cs[x.thing].any = true;
    });
    D.to.forEach(function (w, t) {
      var o = cs[t].o, mine = w >= 0 && s.c[w].owner;
      if (w >= 0) { if (mine) r.right++; else { r.wrong++; if (o.here) r.taken++; else r.away++; } }
      else { r.held++; if (w === -2) r.disputed++; if (!cs[t].any) r.unclaimed++; if (o.here) r.waiting++; }
      if (!o.here) return;
      r.came++;
      if (o.papers) return;
      r.bare++; if (mine) r.back++; if (!o.by.length) r.alone++;
      if (o.village === s.hit) { r.hitBare++; if (mine) r.hitBack++; }
    });
    if (trace) r.to = D.to;
    return r;
  }

  /* Sums over `count` towns. Divide by `runs` for an average town. */
  function compare(input, count, from) {
    var p = normalize(input), n = count === undefined ? RUNS : count, first = from === undefined ? p.seed : from, out = {};
    if (!(n >= 1 && n <= 20000 && Math.floor(n) === n && first >= 0 && Math.floor(first) === first && first + n - 1 <= MAX_SEED)) throw new Error('bad range of seeds');
    WAYS.forEach(function (w) { out[w] = { runs: n }; FIELDS.forEach(function (f) { out[w][f] = 0; }); });
    for (var i = 0; i < n; i++) {
      var q = Object.assign({}, p, { seed: first + i }), s = story(q);
      WAYS.forEach(function (w) { q.way = w; var r = run(q, false, s); FIELDS.forEach(function (f) { out[w][f] += r[f]; }); });
    }
    return out;
  }
  return { RUNS: RUNS, MAX_SEED: MAX_SEED, SIZE: SIZE, VILLAGES: VILLAGES, WAYS: WAYS, NAMES: NAMES, DEFAULTS: DEFAULTS, FIELDS: FIELDS,
    normalize: normalize, rates: rates, story: story, view: view, decide: decide, run: run, compare: compare };
}));
