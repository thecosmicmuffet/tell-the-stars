(function (globalScope) {
  'use strict';

  var R;
  if (typeof module === 'object' && module.exports) {
    R = require('../rebase/model.js');
  } else {
    R = globalScope.RebaseModel;
  }
  if (!R) throw new Error('RebaseModel must be loaded before CheckModel');

  var ALPHABET = R.ALPHABET;
  var ALPHA_SIZE = R.ALPHA_SIZE; // 22
  var DEFAULT_LENGTH = R.DEFAULT_LENGTH; // 24

  var MODES = ['unchecked', 'check', 'guess', 'frozen', 'rebase'];
  var LATER_KINDS = ['independent', 'replayB', 'none'];
  var BLOCK_SIZES = [1, 2, 3, 4, 6, 8, 12, 24];
  var CHECK_MODS = [2, 4, 7, 11, 22];

  var DEFAULT_CONFIG = {
    seed: 1,
    length: DEFAULT_LENGTH,
    collateTick: 300,
    slipTick: 450,
    readTick: 600,
    driftProb: 0.25,
    driftLater: 0.25,
    slipProb: 0.15,
    blockSize: 4,
    checkMod: 22,
    laterKind: 'independent',
    lookalike: false
  };

  var PRESETS = {
    default: {
      label: 'Default (b=4, M=22)',
      blockSize: 4,
      checkMod: 22,
      slipProb: 0.15,
      driftProb: 0.25,
      driftLater: 0.25,
      laterKind: 'independent',
      lookalike: false
    },
    wholeLine: {
      label: 'Whole-line check (b=24, M=22)',
      blockSize: 24,
      checkMod: 22,
      slipProb: 0.15,
      driftProb: 0.25,
      driftLater: 0.25,
      laterKind: 'independent',
      lookalike: false
    },
    parity: {
      label: 'Parity check (b=4, M=2)',
      blockSize: 4,
      checkMod: 2,
      slipProb: 0.15,
      driftProb: 0.25,
      driftLater: 0.25,
      laterKind: 'independent',
      lookalike: false
    },
    perLetter: {
      label: 'Per-letter check (b=1, M=22)',
      blockSize: 1,
      checkMod: 22,
      slipProb: 0.15,
      driftProb: 0.25,
      driftLater: 0.25,
      laterKind: 'independent',
      lookalike: false
    },
    noLater: {
      label: 'No later witness',
      blockSize: 4,
      checkMod: 22,
      slipProb: 0.15,
      driftProb: 0.25,
      driftLater: 0.25,
      laterKind: 'none',
      lookalike: false
    },
    heavySlip: {
      label: 'Heavy slips (p=0.35)',
      blockSize: 4,
      checkMod: 22,
      slipProb: 0.35,
      driftProb: 0.25,
      driftLater: 0.25,
      laterKind: 'independent',
      lookalike: false
    },
    noSlip: {
      label: 'No slips (frozen line)',
      blockSize: 4,
      checkMod: 22,
      slipProb: 0.0,
      driftProb: 0.25,
      driftLater: 0.25,
      laterKind: 'independent',
      lookalike: false
    },
    lookalike: {
      label: 'Look-alike slips',
      blockSize: 4,
      checkMod: 22,
      slipProb: 0.15,
      driftProb: 0.25,
      driftLater: 0.25,
      laterKind: 'independent',
      lookalike: true
    }
  };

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

  function normalizeConfig(raw) {
    raw = raw || {};
    var p = {
      seed: integer(raw, 'seed', DEFAULT_CONFIG.seed, 0, 999999),
      length: integer(raw, 'length', DEFAULT_CONFIG.length, 1, 96),
      collateTick: integer(raw, 'collateTick', DEFAULT_CONFIG.collateTick, 0, 100000),
      slipTick: integer(raw, 'slipTick', DEFAULT_CONFIG.slipTick, 0, 100000),
      readTick: integer(raw, 'readTick', DEFAULT_CONFIG.readTick, 0, 100000),
      driftProb: probability(raw, 'driftProb', DEFAULT_CONFIG.driftProb),
      driftLater: probability(raw, 'driftLater', DEFAULT_CONFIG.driftLater),
      slipProb: probability(raw, 'slipProb', DEFAULT_CONFIG.slipProb),
      blockSize: integer(raw, 'blockSize', DEFAULT_CONFIG.blockSize, 1, 96),
      checkMod: integer(raw, 'checkMod', DEFAULT_CONFIG.checkMod, 2, ALPHA_SIZE),
      laterKind: LATER_KINDS.indexOf(raw.laterKind) >= 0 ? raw.laterKind : DEFAULT_CONFIG.laterKind,
      lookalike: Boolean(raw.lookalike)
    };
    p.slipTick = Math.max(p.collateTick, p.slipTick);
    p.readTick = Math.max(p.slipTick, p.readTick);
    p.blockSize = Math.min(p.blockSize, p.length);
    return p;
  }

  function driftCopy(orig, p, rollTag, symTag, prob) {
    var out = orig.slice();
    for (var l = 0; l < orig.length; l += 1) {
      if (R.keyed(p.seed, l, rollTag) < prob) {
        out[l] = R.slipSymbol(orig[l], R.keyed(p.seed, l, symTag), p.lookalike);
      }
    }
    return out;
  }

  function buildPassages(raw, custom) {
    var p = normalizeConfig(raw);
    var orig = [];
    var l;
    for (l = 0; l < p.length; l += 1) {
      orig.push(R.keyed(p.seed, l, 11) < 0.5
        ? 0
        : 1 + Math.floor(R.keyed(p.seed, l, 12) * (ALPHA_SIZE - 1)));
    }
    var a0 = driftCopy(orig, p, 21, 22, p.driftProb);
    var b = driftCopy(orig, p, 31, 32, p.driftProb);
    var d = driftCopy(orig, p, 41, 42, p.driftLater);
    var line1 = a0.slice();
    for (l = 0; l < p.length; l += 1) {
      if (R.keyed(p.seed, l, 71) < p.slipProb) {
        line1[l] = R.slipSymbol(a0[l], R.keyed(p.seed, l, 81), p.lookalike);
      }
    }
    if (custom) {
      if (custom.orig) orig = custom.orig.slice();
      if (custom.a0) a0 = custom.a0.slice();
      if (custom.b) b = custom.b.slice();
      if (custom.d) d = custom.d.slice();
      if (custom.line1) line1 = custom.line1.slice();
    }
    var slipped = [];
    var slipCount = 0;
    for (l = 0; l < orig.length; l += 1) {
      var s = line1[l] !== a0[l];
      slipped.push(s);
      if (s) slipCount += 1;
    }
    return {
      config: p,
      orig: orig,
      a0: a0,
      b: b,
      d: d,
      line1: line1,
      slipped: slipped,
      slipCount: slipCount
    };
  }

  function blockChecksum(arr, start, end, mod) {
    var sum = 0;
    for (var i = start; i < end; i += 1) {
      sum = (sum + arr[i]) % mod;
    }
    return sum;
  }

  // Find a symbol v in 0..ALPHA_SIZE-1 (distinct from current) that makes the
  // block checksum pass when placed at the guessed position.
  function solveCheckGuess(currentVal, diff, mod) {
    var targetResidue = (currentVal + diff) % mod;
    for (var v = 0; v < ALPHA_SIZE; v += 1) {
      if (v !== currentVal && (v % mod) === targetResidue) {
        return v;
      }
    }
    return currentVal;
  }

  function tallyVotes(sources, tieBreak, fallbackA0) {
    var groups = {};
    var keys = Object.keys(sources);
    var i;
    for (i = 0; i < keys.length; i += 1) {
      var val = sources[keys[i]];
      if (!groups[val]) groups[val] = [];
      groups[val].push(keys[i]);
    }
    var values = Object.keys(groups).map(Number);
    var maxCount = 0;
    for (i = 0; i < values.length; i += 1) {
      if (groups[values[i]].length > maxCount) maxCount = groups[values[i]].length;
    }
    var winners = values.filter(function (v) { return groups[v].length === maxCount; });
    var chosen = tieBreak;
    if (winners.length === 1) {
      chosen = winners[0];
    } else if (winners.length > 1) {
      if (winners.indexOf(tieBreak) >= 0) chosen = tieBreak;
      else if (fallbackA0 !== null && winners.indexOf(fallbackA0) >= 0) chosen = fallbackA0;
      else chosen = winners[0];
    }
    return {
      chosen: maxCount >= 2 ? chosen : tieBreak,
      support: maxCount,
      corroborated: maxCount >= 2,
      winners: winners
    };
  }

  function runField(mode, raw, trace, prebuilt) {
    if (MODES.indexOf(mode) < 0) throw new Error('Unknown mode: ' + mode);
    var p = normalizeConfig(raw);
    var ps = prebuilt || buildPassages(p, null);
    var L = ps.orig.length;
    var bSize = Math.min(p.blockSize, L);
    var mod = p.checkMod;
    var numBlocks = Math.ceil(L / bSize);

    var spanPre = p.slipTick - p.collateTick;
    var spanPost = p.readTick - p.slipTick;
    var spanTotal = p.readTick - p.collateTick;

    // Collation at collateTick: complete margin for B relative to A0.
    var flags = [];
    var storedB = [];
    var diffCount = 0;
    var l;
    for (l = 0; l < L; l += 1) {
      if (ps.a0[l] === ps.b[l]) {
        flags.push('agrees');
        storedB.push(null);
      } else {
        flags.push('differs');
        storedB.push(ps.b[l]);
        diffCount += 1;
      }
    }

    // Stored checks at collateTick (for check and guess modes)
    var storedChecks = [];
    var k;
    for (k = 0; k < numBlocks; k += 1) {
      var st = k * bSize;
      var en = Math.min(L, st + bSize);
      storedChecks.push(blockChecksum(ps.a0, st, en, mod));
    }

    // Evaluate block mismatches at readTick
    var blockMismatch = [];
    var blockDiff = [];
    for (k = 0; k < numBlocks; k += 1) {
      var s0 = k * bSize;
      var e0 = Math.min(L, s0 + bSize);
      var nowSum = blockChecksum(ps.line1, s0, e0, mod);
      var mm = nowSum !== storedChecks[k];
      blockMismatch.push(mm);
      blockDiff.push((storedChecks[k] - nowSum + mod) % mod);
    }

    // Rebase mode (Gemini's atomic rebase, reported-slip counterfactual):
    // At slipTick, if a position slipped, archive superseded A0 and rebase flag.
    var rebaseCellsPost = diffCount;
    var rebaseStoredA0 = [];
    var rebaseFlags = flags.slice();
    var rebaseStoredB = storedB.slice();
    if (mode === 'rebase') {
      rebaseCellsPost = 0;
      for (l = 0; l < L; l += 1) {
        if (!ps.slipped[l]) {
          rebaseStoredA0.push(null);
          if (rebaseStoredB[l] !== null) rebaseCellsPost += 1;
        } else {
          // Position moved from a0[l] to line1[l]
          rebaseStoredA0.push(ps.a0[l]);
          if (ps.b[l] === ps.line1[l]) {
            // B now agrees with line1: B's old slot is freed; 1 slot holds superseded A0
            rebaseFlags[l] = 'agrees';
            rebaseStoredB[l] = null;
            rebaseCellsPost += 1;
          } else if (ps.b[l] === ps.a0[l]) {
            // A0 and B were equal: shared 1 slot holds both superseded A0 and B
            rebaseFlags[l] = 'differs';
            rebaseStoredB[l] = ps.b[l];
            rebaseCellsPost += 1;
          } else {
            // A0, B, and line1 are all distinct: 2 slots (B and superseded A0)
            rebaseFlags[l] = 'differs';
            rebaseStoredB[l] = ps.b[l];
            rebaseCellsPost += 2;
          }
        }
      }
    }

    // Storage in letter-ticks
    var extraLetterTicks = 0;
    var checkSymbols = 0;
    if (mode === 'unchecked') {
      extraLetterTicks = diffCount * spanTotal;
    } else if (mode === 'check' || mode === 'guess') {
      checkSymbols = numBlocks;
      extraLetterTicks = (diffCount + numBlocks) * spanTotal;
    } else if (mode === 'frozen') {
      extraLetterTicks = (diffCount + L) * spanTotal;
    } else if (mode === 'rebase') {
      extraLetterTicks = diffCount * spanPre + rebaseCellsPost * spanPost;
    }

    // Guess mode: on each mismatched block, pick the first position in the block
    // and overwrite it with a symbol that makes the block checksum pass.
    var guessLine = ps.line1.slice();
    var guessedPos = [];
    for (l = 0; l < L; l += 1) guessedPos.push(false);
    if (mode === 'guess') {
      for (k = 0; k < numBlocks; k += 1) {
        if (blockMismatch[k]) {
          var target = k * bSize;
          guessLine[target] = solveCheckGuess(ps.line1[target], blockDiff[k], mod);
          guessedPos[target] = true;
        }
      }
    }

    var out = {
      mode: mode,
      length: L,
      slips: ps.slipCount,
      slipsDetected: 0,
      slipsMissed: 0,
      blocksMismatched: 0,
      blocksCollided: 0,
      suspectRight: 0,
      suspectFalse: 0,
      restoredRight: 0,
      restoredWrong: 0,
      falseAgrees: 0,
      bErrors: 0,
      origRecoverable: 0,
      chosenRight: 0,
      settled: 0,
      wrongSettled: 0,
      replayConflicts: 0,
      checkSymbols: checkSymbols,
      extraLetterTicks: extraLetterTicks
    };

    // Block-level collision accounting (meaningful for check and guess)
    if (mode === 'check' || mode === 'guess') {
      for (k = 0; k < numBlocks; k += 1) {
        var bStart = k * bSize;
        var bEnd = Math.min(L, bStart + bSize);
        var hasSlip = false;
        for (l = bStart; l < bEnd; l += 1) {
          if (ps.slipped[l]) { hasSlip = true; break; }
        }
        if (blockMismatch[k]) out.blocksMismatched += 1;
        else if (hasSlip) out.blocksCollided += 1;
      }
    }

    var positions = [];

    for (l = 0; l < L; l += 1) {
      var blk = Math.floor(l / bSize);
      var slipped = ps.slipped[l];
      var mmBlk = blockMismatch[blk];

      var detected = false;
      var suspect = false;
      var restoredVal = null; // explicitly restored A0 value, if any
      var recA0 = null;
      var recB = null;
      var falseAgree = false;
      var displayForTie = ps.line1[l];

      if (mode === 'unchecked') {
        recA0 = ps.line1[l];
        recB = flags[l] === 'agrees' ? ps.line1[l] : storedB[l];
        falseAgree = flags[l] === 'agrees' && recB !== ps.b[l];
      } else if (mode === 'check') {
        if (mmBlk) {
          suspect = true;
          if (slipped) detected = true;
          // Check cannot say what A0 was; agrees flag cannot reconstruct B.
          recA0 = null;
          recB = flags[l] === 'differs' ? storedB[l] : null;
        } else {
          recA0 = ps.line1[l];
          recB = flags[l] === 'agrees' ? ps.line1[l] : storedB[l];
          falseAgree = flags[l] === 'agrees' && recB !== ps.b[l];
        }
      } else if (mode === 'guess') {
        displayForTie = guessLine[l];
        if (mmBlk) {
          if (slipped) detected = true;
          // Misuse control treats guessLine as verified restored A0
          if (guessedPos[l]) {
            restoredVal = guessLine[l];
          }
        }
        recA0 = guessLine[l];
        recB = flags[l] === 'agrees' ? guessLine[l] : storedB[l];
        falseAgree = flags[l] === 'agrees' && recB !== ps.b[l];
      } else if (mode === 'frozen') {
        if (slipped) {
          detected = true;
          suspect = true;
          restoredVal = ps.a0[l];
        }
        recA0 = ps.a0[l];
        recB = flags[l] === 'agrees' ? ps.a0[l] : storedB[l];
        displayForTie = ps.a0[l];
      } else if (mode === 'rebase') {
        if (slipped) {
          detected = true;
          suspect = true;
          restoredVal = rebaseStoredA0[l];
        }
        recA0 = slipped ? rebaseStoredA0[l] : ps.line1[l];
        recB = rebaseFlags[l] === 'agrees' ? ps.line1[l] : rebaseStoredB[l];
      }

      // Detection and suspicion counts
      if (slipped) {
        if (detected) out.slipsDetected += 1;
        else out.slipsMissed += 1;
      }
      if (suspect) {
        if (slipped) out.suspectRight += 1;
        else out.suspectFalse += 1;
      }

      // Restoration counts:
      // - restoredRight: a slipped position whose restoredVal equals true A0[l]
      // - restoredWrong: any position where restoredVal is non-null and != true A0[l]
      //   (note: in guess mode, overwriting an innocent slot in a mismatched block
      //    produces restoredVal !== a0[l] and counts as a wrong restoration!)
      var isRestoredRight = false;
      var isRestoredWrong = false;
      if (restoredVal !== null) {
        if (slipped && restoredVal === ps.a0[l]) {
          isRestoredRight = true;
          out.restoredRight += 1;
        } else if (restoredVal !== ps.a0[l]) {
          isRestoredWrong = true;
          out.restoredWrong += 1;
        }
      }

      if (falseAgree) out.falseAgrees += 1;
      var bErr = recB !== null && recB !== ps.b[l];
      if (bErr) out.bErrors += 1;

      // Witness voting at readTick
      var sources = {};
      if (recA0 !== null) sources.A0 = recA0;
      if (recB !== null) sources.B = recB;

      var replayConflict = false;
      if (p.laterKind === 'independent') {
        sources.D = ps.d[l];
      } else if (p.laterKind === 'replayB') {
        if (Object.prototype.hasOwnProperty.call(sources, 'B') && sources.B !== ps.b[l]) {
          replayConflict = true;
        } else if (!Object.prototype.hasOwnProperty.call(sources, 'B')) {
          sources.B = ps.b[l];
        }
      }
      if (replayConflict) out.replayConflicts += 1;

      var avail = {};
      Object.keys(sources).forEach(function (key) { avail[sources[key]] = true; });
      avail[displayForTie] = true;
      var origRec = Object.prototype.hasOwnProperty.call(avail, ps.orig[l]);
      if (origRec) out.origRecoverable += 1;

      var vote = tallyVotes(sources, displayForTie, recA0);
      var chosen = vote.chosen;
      var settled = vote.corroborated;

      // In guess mode, Z_CHECK_AS_RESTORATION treats the checksum-forced guess
      // as restored and settled even without independent corroboration.
      if (mode === 'guess' && guessedPos[l]) {
        settled = true;
      }

      var chosenRight = chosen === ps.orig[l];
      var wrongSettled = settled && !chosenRight;

      if (chosenRight) out.chosenRight += 1;
      if (settled) out.settled += 1;
      if (wrongSettled) out.wrongSettled += 1;

      if (trace) {
        positions.push({
          pos: l,
          block: blk,
          orig: ps.orig[l],
          a0: ps.a0[l],
          b: ps.b[l],
          d: ps.d[l],
          line1: ps.line1[l],
          display: displayForTie,
          slipped: slipped,
          flag: mode === 'rebase' ? rebaseFlags[l] : flags[l],
          blockMismatch: mmBlk,
          detected: detected,
          suspect: suspect,
          guessed: guessedPos[l],
          restoredVal: restoredVal,
          restoredRight: isRestoredRight,
          restoredWrong: isRestoredWrong,
          recA0: recA0,
          recB: recB,
          falseAgree: falseAgree,
          sources: sources,
          chosen: chosen,
          chosenRight: chosenRight,
          settled: settled,
          wrongSettled: wrongSettled
        });
      }
    }

    if (trace) {
      out.positions = positions;
      out.storedChecks = storedChecks;
      out.blockMismatch = blockMismatch;
    }
    return out;
  }

  function runAll(raw, trace, custom) {
    var p = normalizeConfig(raw);
    var ps = buildPassages(p, custom || null);
    var out = {};
    for (var i = 0; i < MODES.length; i += 1) {
      out[MODES[i]] = runField(MODES[i], p, Boolean(trace), ps);
    }
    return out;
  }

  function runBatch(raw, count) {
    var base = normalizeConfig(raw);
    var n = Math.max(1, Math.round(count || 1000));
    var totals = {};
    var i, m;
    for (m = 0; m < MODES.length; m += 1) {
      totals[MODES[m]] = {};
    }
    for (i = 0; i < n; i += 1) {
      var p = Object.assign({}, base, { seed: (base.seed + i) % 1000000 });
      var ps = buildPassages(p, null);
      for (m = 0; m < MODES.length; m += 1) {
        var mode = MODES[m];
        var r = runField(mode, p, false, ps);
        var keys = Object.keys(r);
        for (var j = 0; j < keys.length; j += 1) {
          var k = keys[j];
          if (typeof r[k] === 'number' && k !== 'length') {
            totals[mode][k] = (totals[mode][k] || 0) + r[k];
          }
        }
      }
    }
    var out = { config: base, count: n, modes: {} };
    for (m = 0; m < MODES.length; m += 1) {
      var md = MODES[m];
      var avg = { mode: md, length: base.length };
      var ks = Object.keys(totals[md]);
      for (var j2 = 0; j2 < ks.length; j2 += 1) {
        avg[ks[j2]] = totals[md][ks[j2]] / n;
      }
      out.modes[md] = avg;
    }
    return out;
  }

  function sweepBlockSizes(raw, count, sizes) {
    var bs = sizes || BLOCK_SIZES;
    var rows = [];
    for (var i = 0; i < bs.length; i += 1) {
      var b = bs[i];
      var res = runBatch(Object.assign({}, raw, { blockSize: b }), count);
      rows.push({
        blockSize: b,
        check: res.modes.check,
        guess: res.modes.guess,
        frozen: res.modes.frozen
      });
    }
    return rows;
  }

  function sweepCheckMods(raw, count, mods) {
    var ms = mods || CHECK_MODS;
    var rows = [];
    for (var i = 0; i < ms.length; i += 1) {
      var M = ms[i];
      var res = runBatch(Object.assign({}, raw, { checkMod: M }), count);
      rows.push({
        checkMod: M,
        check: res.modes.check,
        guess: res.modes.guess
      });
    }
    return rows;
  }

  var api = {
    ALPHABET: ALPHABET,
    ALPHA_SIZE: ALPHA_SIZE,
    DEFAULT_LENGTH: DEFAULT_LENGTH,
    MODES: MODES,
    LATER_KINDS: LATER_KINDS,
    BLOCK_SIZES: BLOCK_SIZES,
    CHECK_MODS: CHECK_MODS,
    DEFAULT_CONFIG: DEFAULT_CONFIG,
    PRESETS: PRESETS,
    keyed: R.keyed,
    slipSymbol: R.slipSymbol,
    normalizeConfig: normalizeConfig,
    buildPassages: buildPassages,
    blockChecksum: blockChecksum,
    solveCheckGuess: solveCheckGuess,
    runField: runField,
    runAll: runAll,
    runBatch: runBatch,
    sweepBlockSizes: sweepBlockSizes,
    sweepCheckMods: sweepCheckMods
  };

  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    globalScope.CheckModel = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
