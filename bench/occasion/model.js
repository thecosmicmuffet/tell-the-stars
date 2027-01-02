/* The occasion bench. A day can be given back; the company has to be asked again.
   A company keeps one day together. Some of them are called away on it. The rules differ in what is offered afterwards. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('../quiet/model.js'));
  else root.OccasionModel = make(root.QuietModel);
}(typeof self !== 'undefined' ? self : this, function (Quiet) {
  'use strict';

  var RUNS = 1000, MAX_SEED = 0x7ffffff, keyed = Quiet.keyed;
  var WAYS = ['none', 'next', 'second', 'invite', 'again', 'move'];
  var NAMES = { none: 'Let the day go', next: 'The next free day', second: 'One later day for those who missed',
    invite: 'Ask one companion', again: 'Keep it again, everyone invited', move: 'Move the whole day' };
  /* size:   people in the company.   away: share called away on the day, on average.
     shared: how far calls come together. 0: every occasion alike. Above 0, one occasion in four has a heavier call and the rest a lighter one.
     wish:   share of those called away who want another day.
     window: days afterwards in which another day can be kept.
     busy:   chance that a person can't take a given later day, known beforehand.   call: chance of being called away on a later day, not known.
     yes:    chance that someone who kept the first day agrees to give another.
     many:   how many must be away before the whole day is moved.
     room:   most people who can be spared on one later day. It doesn't bind a day that was moved. 0 for no limit.
     fixed:  0 to choose the later day on which most are free; otherwise that day is fixed beforehand.
     once:   control, added in round 17. 1 gives each person under `next` and `invite` a single planned day, as the shared days have.
     aim:    control, added in round 17. Under `again`, 1 breaks ties by how many would be with their companion, before counting guests.
             2 counts a companion as much as one more of those who missed. */
  var DEFAULTS = { way: 'invite', size: 8, away: 0.25, shared: 0.5, wish: 0.8, window: 10, busy: 0.3, call: 0.08,
    yes: 0.6, many: 4, room: 0, fixed: 0, once: 0, aim: 0, seed: 1 };

  function normalize(input) {
    var p = Object.assign({}, DEFAULTS, input || {});
    if (WAYS.indexOf(p.way) < 0) throw new Error('unknown way: ' + p.way);
    function num(k, lo, hi, whole) {
      var v = p[k] === null || p[k] === '' ? NaN : Number(p[k]);
      if (!isFinite(v)) v = DEFAULTS[k];
      v = Math.min(hi, Math.max(lo, v)); p[k] = whole ? Math.round(v) : v;
    }
    num('size', 2, 20, true); num('window', 1, 30, true); num('many', 1, p.size, true); num('room', 0, 20, true); num('fixed', 0, p.window, true);
    num('once', 0, 1, true); num('aim', 0, 2, true);
    ['away', 'shared', 'wish', 'busy', 'call', 'yes'].forEach(function (k) { num(k, 0, 1); });
    num('seed', 0, MAX_SEED, true);
    return p;
  }

  /* Chance of being away on a heavy and on a light occasion. The average over both stays `away`. */
  function rates(p) {
    var lift = p.shared * Math.min(1 - p.away, 3 * p.away);
    return { heavy: p.away + lift, light: p.away - lift / 3 };
  }

  /* Everything drawn beforehand, the same under every rule. */
  function story(input) {
    var p = normalize(input), s = { away: [], wish: [], friend: [], yes: [], busy: [], call: [] }, n = p.size, q = rates(p);
    var rate = keyed(p.seed, 0, 9100) < 0.25 ? q.heavy : q.light;
    for (var i = 0; i < n; i++) {
      s.away.push(keyed(p.seed, i, 9102) < rate);
      s.wish.push(keyed(p.seed, i, 9103) < p.wish);
      s.friend.push((i + 1 + Math.floor(keyed(p.seed, i, 9104) * (n - 1))) % n);
      s.yes.push(keyed(p.seed, i, 9105) < p.yes);
      var b = [false], c = [false];
      for (var d = 1; d <= p.window; d++) { b.push(keyed(p.seed, i * 100 + d, 9106) < p.busy); c.push(keyed(p.seed, i * 100 + d, 9107) < p.call); }
      s.busy.push(b); s.call.push(c);
    }
    return s;
  }

  /* away: people called away on the first day.   wanted: of those, the ones who want another day.   kept: of those, the ones who got one.
     beside: kept it on a day when someone else was off too.   alone: kept it with nobody else off.   chosen: kept it with their own companion.
     company: other people off that day, summed over `kept`.   waited: days from the first day to the later one, summed over `kept`.
     own: later days taken by those who missed the first.   lent: later days given by those who kept the first.
     declined: invitations refused by someone who kept the first day.   moved: 1 if the whole day was moved.
     lost: people who could come on the first day and missed the moved one.   whole: 1 if everyone was there on one day. */
  var FIELDS = ['away', 'wanted', 'kept', 'beside', 'chosen', 'alone', 'company', 'waited', 'own', 'lent', 'declined', 'moved', 'lost', 'whole'];

  function run(input, trace, given) {
    var p = normalize(input), s = given || story(p), n = s.away.length, W = s.busy[0].length - 1, way = p.way, r = {}, i, d;
    FIELDS.forEach(function (f) { r[f] = 0; });
    if (trace) r.log = [];
    var all = [], out = [], want = [], came = [];
    for (i = 0; i < n; i++) { all.push(i); if (s.away[i]) { out.push(i); if (s.wish[i]) want.push(i); } else came.push(i); }
    r.away = out.length; r.wanted = want.length;
    var wants = function (i) { return s.away[i] && s.wish[i]; };
    var free = function (i, d) { return !s.busy[i][d]; };
    var moved = way === 'move' && out.length >= p.many;
    r.moved = moved ? 1 : 0;
    var room = moved || !p.room ? n : Math.min(n, p.room);
    function close(d, off) {
      if (off.length === n) r.whole = 1;
      if (trace) r.log.push({ day: d, off: off.slice() });
    }
    close(0, moved ? [] : came);

    /* The earliest later day on which the most of `lead` are free; `rest` breaks ties. */
    function best(lead, rest) {
      var pick = 0, top = 0;
      if (!lead.length) return 0;
      if (p.fixed) return p.fixed;
      for (var d = 1; d <= W; d++) {
        var a = lead.filter(function (i) { return free(i, d); }).length, b = rest.filter(function (i) { return free(i, d); }).length;
        var v = a ? Math.min(a, room) * 100 + Math.min(b, Math.max(0, room - a)) : 0;
        if (a && p.aim && way === 'again') {
          var pairs = lead.filter(function (i) { var f = s.friend[i]; return free(i, d) && free(f, d) && (lead.indexOf(f) >= 0 || rest.indexOf(f) >= 0); }).length;
          v = (p.aim === 1 ? Math.min(a, room) * 10000 + pairs * 100 : (Math.min(a, room) + pairs) * 100) + Math.min(b, Math.max(0, room - a));
        }
        if (v > top) { top = v; pick = d; }
      }
      return pick;
    }
    var date = 0, guests = [], asked = {};
    if (way === 'second') date = best(want, []);
    if (way === 'again' && want.length) {
      guests = came.filter(function (i) { return s.yes[i]; }); r.declined = came.length - guests.length; date = best(want, guests);
    }
    if (moved) date = best(all, []);
    /* A companion who also missed and wants a day always agrees. One who missed and wants no other day isn't asked.
       One who kept the first day may decline. If only one person can be spared, nobody is asked. */
    if (way === 'invite' && room > 1) want.forEach(function (i) {
      var f = s.friend[i];
      if (wants(f) || (!s.away[f] && s.yes[f])) asked[i] = f; else if (!s.away[f]) r.declined++;
    });

    var done = {}, tried = {};
    for (d = 1; d <= W; d++) {
      var plan = [], open = want.filter(function (i) { return !done[i] && !tried[i]; });
      var add = function (g) {
        var extra = g.filter(function (i) { return plan.indexOf(i) < 0; });
        if (plan.length + extra.length <= room) { plan = plan.concat(extra); if (p.once) tried[g[0]] = true; }
      };
      if (way === 'next') open.forEach(function (i) { if (free(i, d)) add([i]); });
      if ((way === 'second' || way === 'again') && d === date) want.concat(guests).forEach(function (i) { if (free(i, d)) add([i]); });
      if (way === 'invite') open.forEach(function (i) {
        if (!free(i, d)) return;
        var f = asked[i];
        if (f === undefined) add([i]); else if (free(f, d)) add([i, f]);
      });
      if (moved && d === date) plan = all.filter(function (i) { return free(i, d); });
      var off = plan.filter(function (i) { return !s.call[i][d]; });
      off.forEach(function (i) {
        if (wants(i) && !done[i]) {
          done[i] = true; r.kept++; r.waited += d; r.company += off.length - 1;
          if (off.length > 1) r.beside++; else r.alone++;
          if (off.indexOf(s.friend[i]) >= 0) r.chosen++;
        }
        if (!moved) { if (s.away[i]) r.own++; else r.lent++; }
      });
      close(d, off);
    }
    if (moved) r.lost = came.filter(function (i) { return !date || !free(i, date) || s.call[i][date]; }).length;
    return r;
  }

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
  return { RUNS: RUNS, MAX_SEED: MAX_SEED, WAYS: WAYS, NAMES: NAMES, DEFAULTS: DEFAULTS, FIELDS: FIELDS, normalize: normalize, rates: rates, story: story, run: run, compare: compare };
}));
