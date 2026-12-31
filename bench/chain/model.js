/*
 * Chain bench: two editorial moves and one keeper handoff.
 *
 * The evaluator owns the synthetic witnesses. The keeper receives only a
 * deep-copied record and the displayed line. Derived displays are history,
 * not votes. The keeper world deliberately breaks that rule as a control.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('../rebase/model.js'));
  } else {
    root.ChainModel = factory(root.RebaseModel);
  }
}(typeof self !== 'undefined' ? self : this, function (R) {
  'use strict';

  var ALPHABET = R.ALPHABET;
  var MODES = ['silent', 'pinned', 'rebase', 'keeper', 'abstain', 'shelf'];
  var EDIT_RULES = ['replace', 'majority', 'unauthored', 'none'];
  var LATER_KINDS = ['independent', 'replayB', 'none'];
  var CELL_TAGS = { B: 1001, L0: 1002, L1: 1003, L2: 1004, A0: 1005 };
  var hasOwn = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };

  function clamp(x, lo, hi) { return Math.max(lo, Math.min(hi, x)); }
  function num(raw, key, fallback) {
    return raw && Object.prototype.hasOwnProperty.call(raw, key) && isFinite(Number(raw[key]))
      ? Number(raw[key]) : fallback;
  }
  function integer(raw, key, fallback, lo, hi) {
    return Math.round(clamp(num(raw, key, fallback), lo, hi));
  }
  function probability(raw, key, fallback) {
    return clamp(num(raw, key, fallback), 0, 1);
  }
  function copyArray(a) { return Array.prototype.slice.call(a); }
  function deepCopy(o) { return JSON.parse(JSON.stringify(o)); }

  function normalizeConfig(raw) {
    raw = raw || {};
    var p = {
      seed: integer(raw, 'seed', 1, 0, 999999),
      length: integer(raw, 'length', 24, 1, 96),
      collateTick: integer(raw, 'collateTick', 300, 0, 100000),
      edit1Tick: integer(raw, 'edit1Tick', 450, 0, 100000),
      handoffTick: integer(raw, 'handoffTick', 500, 0, 100000),
      edit2Tick: integer(raw, 'edit2Tick', 525, 0, 100000),
      readTick: integer(raw, 'readTick', 600, 0, 100000),
      driftProb: probability(raw, 'driftProb', 0.25),
      driftLater: probability(raw, 'driftLater', 0.25),
      editProb: probability(raw, 'editProb', 0.25),
      handoffLoss: probability(raw, 'handoffLoss', 0),
      editRule: EDIT_RULES.indexOf(raw.editRule) >= 0 ? raw.editRule : 'replace',
      laterKind: LATER_KINDS.indexOf(raw.laterKind) >= 0 ? raw.laterKind : 'independent',
      lookalike: !!(raw && raw.lookalike)
    };
    p.edit1Tick = Math.max(p.collateTick, p.edit1Tick);
    p.handoffTick = Math.max(p.edit1Tick, p.handoffTick);
    p.edit2Tick = Math.max(p.handoffTick, p.edit2Tick);
    p.readTick = Math.max(p.edit2Tick, p.readTick);
    return p;
  }

  function drift(orig, p, rollTag, symbolTag) {
    var out = copyArray(orig);
    for (var l = 0; l < out.length; l += 1) {
      if (R.keyed(p.seed, l, rollTag) < (rollTag < 40 ? p.driftProb : p.driftLater)) {
        out[l] = R.slipSymbol(orig[l], R.keyed(p.seed, l, symbolTag), p.lookalike);
      }
    }
    return out;
  }

  function displaysFor(p, ps) {
    var line1 = copyArray(ps.a0);
    var line2;
    var edit1Count = 0;
    var edit2Count = 0;
    var l;
    if (p.editRule === 'none') {
      line2 = copyArray(line1);
      return { line1: line1, line2: line2, edit1Count: 0, edit2Count: 0 };
    }
    if (p.editRule === 'replace') {
      for (l = 0; l < p.length; l += 1) {
        if (ps.c[l] !== ps.a0[l]) { line1[l] = ps.c[l]; edit1Count += 1; }
      }
    } else if (p.editRule === 'majority') {
      for (l = 0; l < p.length; l += 1) {
        if (ps.b[l] === ps.c[l] && ps.c[l] !== ps.a0[l]) {
          line1[l] = ps.c[l];
          edit1Count += 1;
        }
      }
    } else {
      for (l = 0; l < p.length; l += 1) {
        if (R.keyed(p.seed, l, 71) < p.editProb) {
          line1[l] = R.slipSymbol(line1[l], R.keyed(p.seed, l, 81), p.lookalike);
          if (line1[l] !== ps.a0[l]) edit1Count += 1;
        }
      }
    }
    line2 = copyArray(line1);
    if (p.editRule === 'replace') {
      for (l = 0; l < p.length; l += 1) {
        if (ps.d[l] !== line1[l]) { line2[l] = ps.d[l]; edit2Count += 1; }
      }
    } else if (p.editRule === 'majority') {
      for (l = 0; l < p.length; l += 1) {
        if (ps.c[l] === ps.d[l] && ps.d[l] !== line1[l]) {
          line2[l] = ps.d[l];
          edit2Count += 1;
        }
      }
    } else {
      for (l = 0; l < p.length; l += 1) {
        if (R.keyed(p.seed, l, 91) < p.editProb) {
          line2[l] = R.slipSymbol(line2[l], R.keyed(p.seed, l, 101), p.lookalike);
          if (line2[l] !== line1[l]) edit2Count += 1;
        }
      }
    }
    return { line1: line1, line2: line2, edit1Count: edit1Count, edit2Count: edit2Count };
  }

  function buildPassages(p, custom) {
    var orig = [];
    var l;
    for (l = 0; l < p.length; l += 1) {
      orig.push(R.keyed(p.seed, l, 11) < 0.5 ? 0 : 1 + Math.floor(R.keyed(p.seed, l, 12) * (ALPHABET.length - 1)));
    }
    var ps = {
      orig: orig,
      a0: drift(orig, p, 21, 22),
      b: drift(orig, p, 31, 32),
      c: drift(orig, p, 41, 42),
      d: drift(orig, p, 51, 52),
      e: drift(orig, p, 61, 62)
    };
    if (custom) {
      ['orig', 'a0', 'b', 'c', 'd', 'e'].forEach(function (key) {
        if (custom[key]) ps[key] = copyArray(custom[key]);
      });
    }
    var displays = displaysFor(p, ps);
    if (custom && custom.line1) displays.line1 = copyArray(custom.line1);
    if (custom && custom.line2) displays.line2 = copyArray(custom.line2);
    displays.edit1Count = 0;
    displays.edit2Count = 0;
    for (l = 0; l < p.length; l += 1) {
      if (displays.line1[l] !== ps.a0[l]) displays.edit1Count += 1;
      if (displays.line2[l] !== displays.line1[l]) displays.edit2Count += 1;
    }
    ps.line1 = displays.line1;
    ps.line2 = displays.line2;
    ps.edit1Count = displays.edit1Count;
    ps.edit2Count = displays.edit2Count;
    return ps;
  }

  function initialRecord(mode, a, b) {
    var rec = {
      currentVersion: 'L0',
      current: a,
      cells: {},
      aliases: { A0: 'L0' },
      flag: a === b ? 'agrees' : 'differs',
      flagBase: 'L0',
      flagTarget: 'B',
      baseVersion: 0,
      edges: [],
      degraded: false
    };
    if (mode === 'shelf') {
      rec.cells.B = b;
      rec.flag = 'shelf';
      rec.flagBase = null;
      rec.flagTarget = null;
    } else if (a === b) {
      rec.aliases.B = 'A0';
    } else {
      rec.cells.B = b;
    }
    return rec;
  }

  function resolve(rec, key, seen) {
    if (key === rec.currentVersion) return rec.current;
    if (hasOwn(rec.cells, key)) return rec.cells[key];
    if (!hasOwn(rec.aliases, key)) return null;
    seen = seen || {};
    if (seen[key]) return null;
    seen[key] = true;
    return resolve(rec, rec.aliases[key], seen);
  }

  function cellCount(records) {
    var n = 0;
    records.forEach(function (rec) { n += Object.keys(rec.cells).length; });
    return n;
  }

  function applyMove(records, newValues, newVersion, tick, editor, mode, globalChanged) {
    records.forEach(function (rec, l) {
      var oldVersion = rec.currentVersion;
      var oldValue = rec.current;
      var newValue = newValues[l];
      if (mode === 'silent') {
        rec.currentVersion = newVersion;
        rec.current = newValue;
        return;
      }
      if (!globalChanged) {
        rec.aliases[oldVersion] = newVersion;
        delete rec.cells[oldVersion];
        rec.currentVersion = newVersion;
        rec.current = newValue;
        return;
      }
      if (mode === 'pinned' || mode === 'shelf') {
        rec.cells[oldVersion] = oldValue;
        delete rec.aliases[oldVersion];
      } else if (oldValue === newValue) {
        rec.aliases[oldVersion] = newVersion;
        delete rec.cells[oldVersion];
      } else {
        rec.cells[oldVersion] = oldValue;
        delete rec.aliases[oldVersion];
      }
      rec.currentVersion = newVersion;
      rec.current = newValue;
      rec.edges.push({
        from: oldVersion,
        to: newVersion,
        tick: tick,
        editor: editor,
        changed: oldValue !== newValue
      });
      if (mode === 'rebase' || mode === 'keeper' || mode === 'abstain') {
        var b = resolve(rec, 'B');
        if (b === null) {
          rec.flag = 'unknown';
        } else if (b === newValue) {
          rec.aliases.B = newVersion;
          delete rec.cells.B;
          rec.flag = 'agrees';
        } else {
          rec.flag = 'differs';
        }
        rec.flagBase = newVersion;
        rec.flagTarget = 'B';
        rec.baseVersion += 1;
        rec.degraded = rec.flag === 'unknown' || resolve(rec, 'A0') === null;
      } else if (mode === 'pinned') {
        rec.degraded = resolve(rec, 'A0') === null || resolve(rec, 'B') === null;
        if (rec.degraded) rec.flag = 'unknown';
      } else if (mode === 'shelf') {
        rec.degraded = resolve(rec, 'A0') === null || resolve(rec, 'B') === null;
      }
    });
  }

  function handoff(records, p) {
    var copied = deepCopy(records);
    var lost = 0;
    copied.forEach(function (rec, l) {
      Object.keys(rec.cells).forEach(function (key) {
        var tag = CELL_TAGS[key] || 1100;
        if (R.keyed(p.seed, l, tag) < p.handoffLoss) {
          delete rec.cells[key];
          lost += 1;
        }
      });
    });
    return { records: copied, lost: lost };
  }

  function readPosition(mode, rec, ps, l) {
    var silent = mode === 'silent';
    var recA0;
    var recB;
    if (silent) {
      recA0 = rec.current;
      recB = rec.flag === 'agrees' ? rec.current : resolve(rec, 'B');
    } else {
      recA0 = resolve(rec, 'A0');
      recB = resolve(rec, 'B');
      if (mode !== 'shelf' && (recA0 === null || recB === null)) {
        rec.flag = 'unknown';
        rec.degraded = true;
      }
    }
    var h0 = resolve(rec, 'L0');
    var h1 = resolve(rec, 'L1');
    var historyLost = (h0 === null ? 1 : 0) + (h1 === null ? 1 : 0);
    var provenanceGap = recA0 === null || recB === null || h0 === null || h1 === null;
    var falseAgree = false;
    var staleDiffer = false;
    if (mode === 'silent') {
      falseAgree = rec.flag === 'agrees' && ps.b[l] !== rec.current;
      staleDiffer = rec.flag === 'differs' && ps.b[l] === rec.current;
    } else if (mode === 'pinned') {
      falseAgree = rec.flag === 'agrees' && ps.a0[l] !== ps.b[l];
      staleDiffer = rec.flag === 'differs' && ps.a0[l] === ps.b[l];
    } else if (mode === 'rebase' || mode === 'keeper' || mode === 'abstain') {
      falseAgree = rec.flag === 'agrees' && ps.b[l] !== rec.current;
      staleDiffer = rec.flag === 'differs' && ps.b[l] === rec.current;
    }

    var sources = {};
    if (recA0 !== null) sources.A0 = recA0;
    if (recB !== null) sources.B = recB;
    var preLater = {};
    Object.keys(sources).forEach(function (key) { preLater[sources[key]] = true; });
    if (h0 !== null) preLater[h0] = true;
    if (h1 !== null) preLater[h1] = true;
    preLater[rec.current] = true;

    var replayConflict = false;
    var laterKey = null;
    var laterValue = null;
    if (ps.laterKind === 'independent') {
      laterKey = 'E';
      laterValue = ps.e[l];
    } else if (ps.laterKind === 'replayB') {
      laterKey = 'B';
      laterValue = ps.b[l];
    }
    if (laterKey !== null) {
      if (hasOwn(sources, laterKey) && sources[laterKey] !== laterValue) {
        replayConflict = true;
      } else if (!hasOwn(sources, laterKey)) {
        sources[laterKey] = laterValue;
      }
    }
    if (mode === 'keeper') sources.K = rec.current;

    var postLater = {};
    Object.keys(sources).forEach(function (key) { postLater[sources[key]] = true; });
    if (h0 !== null) postLater[h0] = true;
    if (h1 !== null) postLater[h1] = true;
    postLater[rec.current] = true;

    var groups = {};
    Object.keys(sources).forEach(function (key) {
      var value = sources[key];
      if (!groups[value]) groups[value] = [];
      groups[value].push(key);
    });
    var values = Object.keys(groups).map(function (key) { return Number(key); });
    var maxCount = 0;
    values.forEach(function (value) { maxCount = Math.max(maxCount, groups[value].length); });
    var winners = values.filter(function (value) { return groups[value].length === maxCount; });
    var bestValue = rec.current;
    if (winners.length === 1) {
      bestValue = winners[0];
    } else if (winners.length > 1) {
      if (winners.indexOf(rec.current) >= 0) bestValue = rec.current;
      else if (recA0 !== null && winners.indexOf(recA0) >= 0) bestValue = recA0;
      else bestValue = winners[0];
    }
    var corroborated = maxCount >= 2;
    var missingDissent = rec.flag === 'differs' && recB === null;
    var hasDissent = values.length > 1 || missingDissent || provenanceGap;
    var chosen = rec.current;
    var settled = false;
    var abstained = false;
    if (corroborated) {
      chosen = bestValue;
      if (mode === 'abstain' && hasDissent) {
        chosen = rec.current;
        abstained = true;
      } else {
        settled = true;
      }
    } else if (mode === 'abstain') {
      abstained = true;
    }

    return {
      orig: ps.orig[l],
      a0: ps.a0[l],
      b: ps.b[l],
      line1: ps.line1[l],
      line2: ps.line2[l],
      e: ps.e[l],
      current: rec.current,
      currentVersion: rec.currentVersion,
      recA0: recA0,
      recB: recB,
      h0: h0,
      h1: h1,
      flag: rec.flag,
      flagBase: rec.flagBase,
      baseVersion: rec.baseVersion,
      cells: deepCopy(rec.cells),
      aliases: deepCopy(rec.aliases),
      edges: deepCopy(rec.edges),
      sources: sources,
      support: maxCount,
      chosen: chosen,
      chosenRight: chosen === ps.orig[l],
      settled: settled,
      wrongSettled: settled && chosen !== ps.orig[l],
      abstained: abstained,
      corroborated: corroborated,
      hasDissent: hasDissent,
      provenanceGap: provenanceGap,
      degraded: rec.flag === 'unknown',
      falseAgree: falseAgree,
      staleDiffer: staleDiffer,
      a0Error: recA0 !== null && recA0 !== ps.a0[l],
      bError: recB !== null && recB !== ps.b[l],
      a0Lost: recA0 === null,
      bLost: recB === null,
      historyLost: historyLost,
      replayConflict: replayConflict,
      origRecoverablePreLater: hasOwn(preLater, ps.orig[l]),
      origRecoverablePostLater: hasOwn(postLater, ps.orig[l])
    };
  }

  function blankAggregate() {
    return {
      falseAgrees: 0,
      staleDiffers: 0,
      a0Errors: 0,
      bErrors: 0,
      a0Lost: 0,
      bLost: 0,
      historyLost: 0,
      degraded: 0,
      provenanceGaps: 0,
      replayConflicts: 0,
      origRecoverablePreLater: 0,
      origRecoverablePostLater: 0,
      chosenRight: 0,
      settled: 0,
      wrongSettled: 0,
      abstained: 0,
      corroborated: 0,
      supportTotal: 0,
      changedEdges: 0,
      derivationEdges: 0,
      baseVersionMax: 0
    };
  }

  function runField(mode, raw, trace, custom) {
    var p = normalizeConfig(raw);
    var ps = buildPassages(p, custom);
    ps.laterKind = p.laterKind;
    p.length = ps.orig.length;
    var records = [];
    var l;
    for (l = 0; l < p.length; l += 1) records.push(initialRecord(mode, ps.a0[l], ps.b[l]));
    var phase0 = cellCount(records);
    applyMove(records, ps.line1, 'L1', p.edit1Tick, 'C', mode, ps.edit1Count > 0);
    var phase1 = cellCount(records);
    var handed = handoff(records, p);
    records = handed.records;
    var phase2 = cellCount(records);
    applyMove(records, ps.line2, 'L2', p.edit2Tick, 'D', mode, ps.edit2Count > 0);
    var phase3 = cellCount(records);
    var spans = [
      p.edit1Tick - p.collateTick,
      p.handoffTick - p.edit1Tick,
      p.edit2Tick - p.handoffTick,
      p.readTick - p.edit2Tick
    ];
    var phases = [phase0, phase1, phase2, phase3];
    var extraLetterTicks = 0;
    phases.forEach(function (count, i) { extraLetterTicks += count * spans[i]; });
    var out = blankAggregate();
    var positions = [];
    for (l = 0; l < p.length; l += 1) {
      var pos = readPosition(mode, records[l], ps, l);
      positions.push(pos);
      out.falseAgrees += pos.falseAgree ? 1 : 0;
      out.staleDiffers += pos.staleDiffer ? 1 : 0;
      out.a0Errors += pos.a0Error ? 1 : 0;
      out.bErrors += pos.bError ? 1 : 0;
      out.a0Lost += pos.a0Lost ? 1 : 0;
      out.bLost += pos.bLost ? 1 : 0;
      out.historyLost += pos.historyLost;
      out.degraded += pos.degraded ? 1 : 0;
      out.provenanceGaps += pos.provenanceGap ? 1 : 0;
      out.replayConflicts += pos.replayConflict ? 1 : 0;
      out.origRecoverablePreLater += pos.origRecoverablePreLater ? 1 : 0;
      out.origRecoverablePostLater += pos.origRecoverablePostLater ? 1 : 0;
      out.chosenRight += pos.chosenRight ? 1 : 0;
      out.settled += pos.settled ? 1 : 0;
      out.wrongSettled += pos.wrongSettled ? 1 : 0;
      out.abstained += pos.abstained ? 1 : 0;
      out.corroborated += pos.corroborated ? 1 : 0;
      out.supportTotal += pos.support;
      out.baseVersionMax = Math.max(out.baseVersionMax, pos.baseVersion);
      pos.edges.forEach(function (edge) {
        out.derivationEdges += 1;
        if (edge.changed) out.changedEdges += 1;
      });
    }
    out.mode = mode;
    out.length = p.length;
    out.extraLetterTicks = extraLetterTicks;
    out.storedLettersActual = phase3;
    out.handoffLostLetters = handed.lost;
    out.phaseCells = phases;
    out.phaseSpans = spans;
    out.edit1Count = ps.edit1Count;
    out.edit2Count = ps.edit2Count;
    if (trace) out.positions = positions;
    return out;
  }

  function runAll(raw, trace, custom) {
    var out = {};
    MODES.forEach(function (mode) { out[mode] = runField(mode, raw, true, custom); });
    MODES.forEach(function (mode) {
      var choiceDelta = 0;
      var supportDelta = 0;
      var supportInflated = 0;
      var newlySettled = 0;
      var lostSettled = 0;
      for (var l = 0; l < out[mode].length; l += 1) {
        var a = out[mode].positions[l];
        var b = out.rebase.positions[l];
        if (a.chosen !== b.chosen) choiceDelta += 1;
        supportDelta += a.support - b.support;
        if (a.support > b.support) supportInflated += 1;
        if (a.settled && !b.settled) newlySettled += 1;
        if (!a.settled && b.settled) lostSettled += 1;
      }
      out[mode].choiceDeltaVsRebase = choiceDelta;
      out[mode].supportDeltaVsRebase = supportDelta;
      out[mode].supportInflatedPositions = supportInflated;
      out[mode].newlySettledVsRebase = newlySettled;
      out[mode].lostSettledVsRebase = lostSettled;
    });
    if (!trace) MODES.forEach(function (mode) { delete out[mode].positions; });
    return out;
  }

  function runBatch(raw, count) {
    var base = normalizeConfig(raw);
    var totals = {};
    MODES.forEach(function (mode) {
      totals[mode] = { phaseCells: [0, 0, 0, 0], phaseSpans: null };
    });
    for (var i = 0; i < count; i += 1) {
      var p = deepCopy(base);
      p.seed = (base.seed + 1000003 * i) % 1000000;
      var ps = buildPassages(p, null);
      var all = runAll(p, false, ps);
      MODES.forEach(function (mode) {
        var result = all[mode];
        Object.keys(result).forEach(function (key) {
          if (typeof result[key] === 'number' && key !== 'length' && key !== 'baseVersionMax') {
            totals[mode][key] = (totals[mode][key] || 0) + result[key];
          }
        });
        if (!totals[mode].phaseSpans) totals[mode].phaseSpans = result.phaseSpans.slice();
        for (var phase = 0; phase < 4; phase += 1) {
          totals[mode].phaseCells[phase] += result.phaseCells[phase];
        }
      });
    }
    MODES.forEach(function (mode) {
      Object.keys(totals[mode]).forEach(function (key) {
        if (typeof totals[mode][key] === 'number') totals[mode][key] /= count;
      });
      totals[mode].phaseCells = totals[mode].phaseCells.map(function (value) { return value / count; });
      totals[mode].fields = count;
      totals[mode].length = base.length;
    });
    return totals;
  }

  return {
    ALPHABET: ALPHABET,
    MODES: MODES,
    EDIT_RULES: EDIT_RULES,
    LATER_KINDS: LATER_KINDS,
    keyed: R.keyed,
    slipSymbol: R.slipSymbol,
    normalizeConfig: normalizeConfig,
    buildPassages: buildPassages,
    initialRecord: initialRecord,
    resolve: resolve,
    applyMove: applyMove,
    handoff: handoff,
    readPosition: readPosition,
    runField: runField,
    runAll: runAll,
    runBatch: runBatch
  };
}));
