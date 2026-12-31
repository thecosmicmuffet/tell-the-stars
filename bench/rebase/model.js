(function (globalScope) {
  'use strict';

  const ALPHABET = [
    'א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ז', 'ח', 'ט', 'י', 'כ',
    'ל', 'מ', 'נ', 'ס', 'ע', 'פ', 'צ', 'ק', 'ר', 'ש', 'ת'
  ];
  const ALPHA_SIZE = ALPHABET.length; // 22 (even for look-alike pairs)
  const DEFAULT_LENGTH = 24;

  const MODES = ['silent', 'pinned', 'rebase', 'abstain', 'shelf'];
  const EDIT_RULES = ['replaceC', 'majority3', 'unauthored', 'none'];
  const LATER_KINDS = ['independent', 'replayB', 'none'];

  const DEFAULT_CONFIG = {
    seed: 1,
    length: DEFAULT_LENGTH,
    collateTick: 300,
    editTick: 450,
    readTick: 600,
    driftProb: 0.25,
    driftLater: 0.25,
    editProb: 0.25,
    editRule: 'replaceC',
    laterKind: 'independent',
    lookalike: false,
    slots: 48
  };

  const PRESETS = {
    replaceC: {
      label: 'Editorial replace (C)',
      editRule: 'replaceC',
      laterKind: 'independent',
      driftProb: 0.25,
      driftLater: 0.25,
      editProb: 0.25,
      lookalike: false,
      slots: 48,
      editTick: 450
    },
    majority3: {
      label: '2-of-3 majority edit',
      editRule: 'majority3',
      laterKind: 'independent',
      driftProb: 0.25,
      driftLater: 0.25,
      editProb: 0.25,
      lookalike: false,
      slots: 48,
      editTick: 450
    },
    unauthored: {
      label: 'Unauthored slip',
      editRule: 'unauthored',
      laterKind: 'independent',
      driftProb: 0.25,
      driftLater: 0.25,
      editProb: 0.25,
      lookalike: false,
      slots: 48,
      editTick: 450
    },
    lookalike: {
      label: 'Look-alike pairs',
      editRule: 'replaceC',
      laterKind: 'independent',
      driftProb: 0.25,
      driftLater: 0.25,
      editProb: 0.25,
      lookalike: true,
      slots: 48,
      editTick: 450
    },
    bounded: {
      label: 'Bounded margin (8 slots)',
      editRule: 'replaceC',
      laterKind: 'independent',
      driftProb: 0.25,
      driftLater: 0.25,
      editProb: 0.25,
      lookalike: false,
      slots: 8,
      editTick: 450
    },
    replay: {
      label: 'Replay of B (echo)',
      editRule: 'replaceC',
      laterKind: 'replayB',
      driftProb: 0.25,
      driftLater: 0.25,
      editProb: 0.25,
      lookalike: false,
      slots: 48,
      editTick: 450
    },
    frozen: {
      label: 'Frozen line (control)',
      editRule: 'none',
      laterKind: 'independent',
      driftProb: 0.25,
      driftLater: 0.25,
      editProb: 0.25,
      lookalike: false,
      slots: 48,
      editTick: 450
    }
  };

  function clamp(x, lo, hi) {
    return x < lo ? lo : (x > hi ? hi : x);
  }

  function num(val, fallback) {
    if (val === undefined || val === null || val === '') return fallback;
    const n = Number(val);
    return Number.isFinite(n) ? n : fallback;
  }

  function bool(val, fallback) {
    if (val === undefined || val === null) return fallback;
    return Boolean(val);
  }

  function hasOwn(obj, key) {
    return Object.prototype.hasOwnProperty.call(obj, key);
  }

  // Shared keyed hash (Heard / Rest / Ricochet / Resignation), uniform on [0, 1).
  function keyed(seed, tick, event) {
    let h = (seed | 0) ^ Math.imul((tick + 1) | 0, 0x9e3779b1) ^ Math.imul((event + 1) | 0, 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    h = (h ^ (h >>> 16)) >>> 0;
    return h / 4294967296;
  }

  function normalizeConfig(raw) {
    const c = Object.assign({}, DEFAULT_CONFIG, raw || {});
    const length = clamp(Math.floor(num(c.length, DEFAULT_CONFIG.length)), 1, 48);
    const collateTick = clamp(Math.floor(num(c.collateTick, DEFAULT_CONFIG.collateTick)), 0, 1000);
    const readTick = clamp(Math.floor(num(c.readTick, DEFAULT_CONFIG.readTick)), collateTick, 1500);
    const editTick = clamp(Math.floor(num(c.editTick, DEFAULT_CONFIG.editTick)), collateTick, readTick);
    const editRule = EDIT_RULES.indexOf(c.editRule) >= 0 ? c.editRule : DEFAULT_CONFIG.editRule;
    const laterKind = LATER_KINDS.indexOf(c.laterKind) >= 0 ? c.laterKind : DEFAULT_CONFIG.laterKind;
    return {
      seed: Math.floor(num(c.seed, DEFAULT_CONFIG.seed)),
      length: length,
      collateTick: collateTick,
      editTick: editTick,
      readTick: readTick,
      driftProb: clamp(num(c.driftProb, DEFAULT_CONFIG.driftProb), 0, 1),
      driftLater: clamp(num(c.driftLater, DEFAULT_CONFIG.driftLater), 0, 1),
      editProb: clamp(num(c.editProb, DEFAULT_CONFIG.editProb), 0, 1),
      editRule: editRule,
      laterKind: laterKind,
      lookalike: bool(c.lookalike, DEFAULT_CONFIG.lookalike),
      slots: clamp(Math.floor(num(c.slots, 2 * length)), 0, 2 * length)
    };
  }

  function slipSymbol(sym, u, lookalike) {
    if (lookalike) return sym ^ 1;
    const offset = 1 + Math.floor(u * (ALPHA_SIZE - 1));
    return (sym + offset) % ALPHA_SIZE;
  }

  function driftPassage(orig, prob, seed, tagRoll, tagSym, lookalike) {
    const L = orig.length;
    const out = new Array(L);
    for (let l = 0; l < L; l++) {
      if (prob > 0 && (prob >= 1 || keyed(seed, l, tagRoll) < prob)) {
        out[l] = slipSymbol(orig[l], keyed(seed, l, tagSym), lookalike);
      } else {
        out[l] = orig[l];
      }
    }
    return out;
  }

  function buildPassages(p, custom) {
    if (custom) {
      const orig = custom.orig.slice();
      const a0 = custom.a0.slice();
      const b = custom.b.slice();
      const c = custom.c ? custom.c.slice() : null;
      const d = custom.d ? custom.d.slice() : null;
      const line1 = custom.line1.slice();
      return { orig: orig, a0: a0, b: b, c: c, d: d, line1: line1 };
    }
    const L = p.length;
    const orig = new Array(L);
    for (let l = 0; l < L; l++) orig[l] = l % ALPHA_SIZE;
    const a0 = driftPassage(orig, p.driftProb, p.seed, 11, 12, p.lookalike);
    const b = driftPassage(orig, p.driftProb, p.seed, 21, 22, p.lookalike);
    const c = driftPassage(orig, p.driftLater, p.seed, 31, 32, p.lookalike);
    const d = driftPassage(orig, p.driftLater, p.seed, 41, 42, p.lookalike);
    const line1 = a0.slice();

    if (p.editRule === 'replaceC') {
      for (let l = 0; l < L; l++) {
        if (c[l] !== a0[l]) line1[l] = c[l];
      }
    } else if (p.editRule === 'majority3') {
      for (let l = 0; l < L; l++) {
        if (b[l] === c[l] && b[l] !== a0[l]) line1[l] = b[l];
      }
    } else if (p.editRule === 'unauthored') {
      for (let l = 0; l < L; l++) {
        if (p.editProb > 0 && (p.editProb >= 1 || keyed(p.seed, l, 51) < p.editProb)) {
          line1[l] = slipSymbol(a0[l], keyed(p.seed, l, 52), p.lookalike);
        }
      }
    }
    return { orig: orig, a0: a0, b: b, c: c, d: d, line1: line1 };
  }

  function runField(mode, raw, trace, custom) {
    if (MODES.indexOf(mode) === -1) {
      throw new Error('Unknown rebase mode: ' + mode);
    }
    const p = normalizeConfig(raw);
    const keepTrace = trace === true;
    const ps = buildPassages(p, custom);
    const orig = ps.orig;
    const a0 = ps.a0;
    const b = ps.b;
    const d = ps.d;
    const line1 = ps.line1;
    const L = orig.length;

    const span1 = p.editTick - p.collateTick;
    const span2 = p.readTick - p.editTick;

    // 1. Collation at collateTick (B compared relative to A0).
    const records = new Array(L);
    let usedSlots = 0;
    let agreesAtCollate = 0;
    let differsAtCollate = 0;
    let bDroppedAtCollate = 0;

    for (let l = 0; l < L; l++) {
      const differs = a0[l] !== b[l];
      if (differs) differsAtCollate++;
      else agreesAtCollate++;

      if (mode === 'shelf') {
        records[l] = {
          flag: differs ? 'differs' : 'agrees',
          wasAgreesAtCollate: !differs,
          b: b[l],
          oldA: null,
          priorIsB: false,
          edited: false
        };
      } else {
        let keepB = false;
        if (differs) {
          if (usedSlots < p.slots) {
            keepB = true;
            usedSlots++;
          } else {
            bDroppedAtCollate++;
          }
        }
        records[l] = {
          flag: differs ? 'differs' : 'agrees',
          wasAgreesAtCollate: !differs,
          b: keepB ? b[l] : null,
          oldA: null,
          priorIsB: false,
          edited: false
        };
      }
    }

    const usedAtCollate = usedSlots;

    // 2. Editorial move at editTick (A0 -> line1).
    let editCount = 0;
    let agreesEdited = 0;
    let differsEdited = 0;
    for (let l = 0; l < L; l++) {
      if (line1[l] !== a0[l]) {
        editCount++;
        if (a0[l] === b[l]) agreesEdited++;
        else differsEdited++;
      }
    }
    const lineMoved = editCount > 0;
    const archivedA0 = lineMoved && (mode === 'pinned' || mode === 'shelf') ? a0.slice() : null;

    let degradedUnknown = 0;
    let bLostToCap = 0;
    let a0Lost = 0;
    let baseVersion = 0;

    if (mode === 'rebase' || mode === 'abstain') {
      if (lineMoved) baseVersion = 1;
      // Pass 1: free slots where B now agrees with line1; degrade unvalued differs.
      for (let l = 0; l < L; l++) {
        if (line1[l] === a0[l]) continue;
        const rec = records[l];
        if (rec.flag === 'differs') {
          if (rec.b !== null && rec.b === line1[l]) {
            rec.flag = 'agrees';
            rec.b = null;
            usedSlots--;
          } else if (rec.b === null) {
            rec.flag = 'unknown';
            degradedUnknown++;
          }
        }
      }
      // Pass 2a: materialize B for agrees -> differs.
      for (let l = 0; l < L; l++) {
        if (line1[l] === a0[l]) continue;
        const rec = records[l];
        if (rec.wasAgreesAtCollate) {
          rec.flag = 'differs';
          if (usedSlots < p.slots) {
            rec.b = a0[l];
            usedSlots++;
          } else {
            rec.b = null;
            bLostToCap++;
          }
        }
      }
      // Pass 2b: preserve superseded A0 symbol, sharing the slot if B === A0.
      for (let l = 0; l < L; l++) {
        if (line1[l] === a0[l]) continue;
        const rec = records[l];
        rec.edited = true;
        if (rec.b !== null && rec.b === a0[l]) {
          rec.priorIsB = true;
        } else if (usedSlots < p.slots) {
          rec.oldA = a0[l];
          usedSlots++;
        } else {
          rec.oldA = null;
          a0Lost++;
        }
      }
    } else if (mode === 'silent') {
      // Unrebased margin silently drops every superseded A0 symbol.
      a0Lost = editCount;
    }

    const usedAfterEdit = usedSlots;

    // Occupancy in extra letter-ticks (excluding the single displayed primary line).
    let phase1Letters = 0;
    let phase2Letters = 0;
    if (mode === 'shelf') {
      phase1Letters = L;
      phase2Letters = L + (lineMoved ? L : 0);
    } else if (mode === 'pinned') {
      phase1Letters = usedAtCollate;
      phase2Letters = usedAtCollate + (lineMoved ? L : 0);
    } else if (mode === 'silent') {
      phase1Letters = usedAtCollate;
      phase2Letters = usedAtCollate;
    } else {
      phase1Letters = usedAtCollate;
      phase2Letters = usedAfterEdit;
    }
    const extraLetterTicks = phase1Letters * span1 + phase2Letters * span2;
    const statusFlags = mode === 'shelf' ? 0 : L;

    // 3. Truthfulness audit at editTick and reading at readTick.
    let falseAgrees = 0;
    let staleDiffers = 0;
    let bKnown = 0;
    let bReconstructErr = 0;
    let a0ReconstructErr = 0;
    let origRecoverablePostEdit = 0;
    let origRecoverablePostRead = 0;
    let chosenRight = 0;
    let settled = 0;
    let wrongSettled = 0;
    let abstained = 0;
    let corroborated = 0;
    let replayConflicts = 0;
    let storedLettersActual = 0;

    const positions = keepTrace ? new Array(L) : null;

    for (let l = 0; l < L; l++) {
      const rec = records[l];
      if (mode === 'rebase' || mode === 'abstain' || mode === 'silent' || mode === 'pinned') {
        if (rec.b !== null) storedLettersActual++;
        if (rec.oldA !== null) storedLettersActual++;
      }

      const sources = {};
      let recA0 = null;
      let recB = null;
      let posFalseAgree = false;
      let posStaleDiffer = false;
      let posDegraded = false;
      let posReplayConflict = false;

      if (mode === 'silent') {
        // Naive reader assumes displayed line1 is still the margin's base A0.
        recA0 = line1[l];
        sources.A0 = recA0;
        if (rec.b !== null) {
          recB = rec.b;
          sources.B = recB;
        } else if (rec.flag === 'agrees') {
          recB = line1[l];
          sources.B = recB;
        }
        if (rec.flag === 'agrees' && b[l] !== line1[l]) {
          posFalseAgree = true;
          falseAgrees++;
        }
        if (rec.flag === 'differs' && b[l] === line1[l]) {
          posStaleDiffer = true;
          staleDiffers++;
        }
      } else if (mode === 'pinned') {
        const baseSym = archivedA0 ? archivedA0[l] : line1[l];
        recA0 = baseSym;
        sources.A0 = recA0;
        if (rec.b !== null) {
          recB = rec.b;
          sources.B = recB;
        } else if (rec.flag === 'agrees') {
          recB = baseSym;
          sources.B = recB;
        }
      } else if (mode === 'shelf') {
        recA0 = archivedA0 ? archivedA0[l] : line1[l];
        recB = rec.b;
        sources.A0 = recA0;
        sources.B = recB;
      } else {
        // rebase / abstain: strict provenance relative to line1.
        if (!rec.edited) {
          recA0 = line1[l];
          sources.A0 = recA0;
        } else if (rec.priorIsB) {
          recA0 = rec.b;
          sources.A0 = recA0;
        } else if (rec.oldA !== null) {
          recA0 = rec.oldA;
          sources.A0 = recA0;
        }

        if (rec.b !== null) {
          recB = rec.b;
          sources.B = recB;
        } else if (rec.flag === 'agrees') {
          recB = line1[l];
          sources.B = recB;
        }
        if (rec.flag === 'unknown') posDegraded = true;
      }

      if (recB !== null) {
        bKnown++;
        if (recB !== b[l]) bReconstructErr++;
      }
      if (recA0 !== null && recA0 !== a0[l]) {
        a0ReconstructErr++;
      }

      const preEditAvail = [line1[l]];
      if (recA0 !== null && preEditAvail.indexOf(recA0) === -1) preEditAvail.push(recA0);
      if (recB !== null && preEditAvail.indexOf(recB) === -1) preEditAvail.push(recB);
      if (preEditAvail.indexOf(orig[l]) !== -1) origRecoverablePostEdit++;

      // Later witness at readTick.
      let later = null;
      if (p.laterKind === 'independent' && d) {
        later = { source: 'D', value: d[l] };
      } else if (p.laterKind === 'replayB') {
        later = { source: 'B', value: b[l] };
      }

      if (later) {
        if (hasOwn(sources, later.source)) {
          if (sources[later.source] !== later.value) {
            posReplayConflict = true;
            replayConflicts++;
          }
        } else {
          sources[later.source] = later.value;
        }
      }

      const postReadAvail = preEditAvail.slice();
      if (later && postReadAvail.indexOf(later.value) === -1) postReadAvail.push(later.value);
      if (postReadAvail.indexOf(orig[l]) !== -1) origRecoverablePostRead++;

      // Count votes among distinct attributed witnesses (line1 is tie-break only).
      const counts = new Map();
      const sKeys = Object.keys(sources);
      for (let k = 0; k < sKeys.length; k++) {
        const val = sources[sKeys[k]];
        counts.set(val, (counts.get(val) || 0) + 1);
      }

      let maxCount = 0;
      counts.forEach(function (cnt) {
        if (cnt > maxCount) maxCount = cnt;
      });
      const winners = [];
      counts.forEach(function (cnt, val) {
        if (cnt === maxCount) winners.push(val);
      });

      let bestVal = line1[l];
      if (winners.length === 1) {
        bestVal = winners[0];
      } else if (winners.length > 1) {
        if (winners.indexOf(line1[l]) !== -1) bestVal = line1[l];
        else if (recA0 !== null && winners.indexOf(recA0) !== -1) bestVal = recA0;
        else bestVal = winners[0];
      }

      const missingDissent = rec.flag === 'differs' && rec.b === null && !hasOwn(sources, 'B');
      const isCorroborated = maxCount >= 2;
      const hasDissent = counts.size > 1 || missingDissent;

      let posChosen = line1[l];
      let posSettled = false;
      let posAbstained = false;

      if (isCorroborated) {
        corroborated++;
        if (mode === 'abstain' && hasDissent) {
          posChosen = line1[l];
          posSettled = false;
          posAbstained = true;
          abstained++;
        } else {
          posChosen = bestVal;
          posSettled = true;
          settled++;
          if (posChosen !== orig[l]) wrongSettled++;
        }
      }

      const posRight = posChosen === orig[l];
      if (posRight) chosenRight++;

      if (keepTrace) {
        positions[l] = {
          index: l,
          orig: orig[l],
          a0: a0[l],
          b: b[l],
          d: later ? later.value : null,
          line1: line1[l],
          edited: line1[l] !== a0[l],
          flag: rec.flag,
          storedB: rec.b,
          oldA: rec.oldA,
          priorIsB: rec.priorIsB,
          recA0: recA0,
          recB: recB,
          falseAgree: posFalseAgree,
          staleDiffer: posStaleDiffer,
          degraded: posDegraded,
          replayConflict: posReplayConflict,
          chosen: posChosen,
          right: posRight,
          settled: posSettled,
          abstained: posAbstained,
          corroborated: isCorroborated
        };
      }
    }

    return {
      mode: mode,
      config: p,
      length: L,
      baseVersion: baseVersion,
      agreesAtCollate: agreesAtCollate,
      differsAtCollate: differsAtCollate,
      editCount: editCount,
      agreesEdited: agreesEdited,
      differsEdited: differsEdited,
      lineMoved: lineMoved,
      usedAtCollate: usedAtCollate,
      usedAfterEdit: usedAfterEdit,
      storedLettersActual: mode === 'shelf' ? L : storedLettersActual,
      bDroppedAtCollate: bDroppedAtCollate,
      bLostToCap: bLostToCap,
      a0Lost: a0Lost,
      degradedUnknown: degradedUnknown,
      falseAgrees: falseAgrees,
      staleDiffers: staleDiffers,
      bKnown: bKnown,
      bReconstructErr: bReconstructErr,
      a0ReconstructErr: a0ReconstructErr,
      replayConflicts: replayConflicts,
      origRecoverablePostEdit: origRecoverablePostEdit,
      origRecoverablePostRead: origRecoverablePostRead,
      chosenRight: chosenRight,
      settled: settled,
      wrongSettled: wrongSettled,
      abstained: abstained,
      corroborated: corroborated,
      phase1Letters: phase1Letters,
      phase2Letters: phase2Letters,
      extraLetterTicks: extraLetterTicks,
      statusFlags: statusFlags,
      positions: positions
    };
  }

  function runAll(raw, trace, custom) {
    const p = normalizeConfig(raw);
    const out = { config: p };
    MODES.forEach(function (m) {
      out[m] = runField(m, p, trace === true, custom);
    });
    return out;
  }

  function runBatch(raw, count) {
    const p = normalizeConfig(raw);
    const n = Math.max(1, Math.floor(num(count, 24)));
    const agg = {};
    MODES.forEach(function (m) {
      agg[m] = {
        mode: m,
        count: n,
        fieldsWithFalseAgree: 0,
        fieldsWithStaleDiffer: 0,
        fieldsWithConflict: 0,
        editCount: 0,
        falseAgrees: 0,
        staleDiffers: 0,
        bReconstructErr: 0,
        a0ReconstructErr: 0,
        a0Lost: 0,
        bLostToCap: 0,
        bDroppedAtCollate: 0,
        degradedUnknown: 0,
        replayConflicts: 0,
        origRecoverablePostEdit: 0,
        origRecoverablePostRead: 0,
        chosenRight: 0,
        settled: 0,
        wrongSettled: 0,
        abstained: 0,
        extraLetterTicks: 0
      };
    });

    for (let i = 0; i < n; i++) {
      const c = Object.assign({}, p, { seed: p.seed + i });
      const ps = buildPassages(c, null);
      MODES.forEach(function (m) {
        const r = runField(m, c, false, ps);
        const a = agg[m];
        if (r.falseAgrees > 0) a.fieldsWithFalseAgree++;
        if (r.staleDiffers > 0) a.fieldsWithStaleDiffer++;
        if (r.replayConflicts > 0) a.fieldsWithConflict++;
        a.editCount += r.editCount;
        a.falseAgrees += r.falseAgrees;
        a.staleDiffers += r.staleDiffers;
        a.bReconstructErr += r.bReconstructErr;
        a.a0ReconstructErr += r.a0ReconstructErr;
        a.a0Lost += r.a0Lost;
        a.bLostToCap += r.bLostToCap;
        a.bDroppedAtCollate += r.bDroppedAtCollate;
        a.degradedUnknown += r.degradedUnknown;
        a.replayConflicts += r.replayConflicts;
        a.origRecoverablePostEdit += r.origRecoverablePostEdit;
        a.origRecoverablePostRead += r.origRecoverablePostRead;
        a.chosenRight += r.chosenRight;
        a.settled += r.settled;
        a.wrongSettled += r.wrongSettled;
        a.abstained += r.abstained;
        a.extraLetterTicks += r.extraLetterTicks;
      });
    }

    MODES.forEach(function (m) {
      const a = agg[m];
      a.avgEditCount = a.editCount / n;
      a.avgFalseAgrees = a.falseAgrees / n;
      a.avgStaleDiffers = a.staleDiffers / n;
      a.avgBErr = a.bReconstructErr / n;
      a.avgA0Err = a.a0ReconstructErr / n;
      a.avgA0Lost = a.a0Lost / n;
      a.avgBLostToCap = a.bLostToCap / n;
      a.avgBDropped = a.bDroppedAtCollate / n;
      a.avgDegraded = a.degradedUnknown / n;
      a.avgConflicts = a.replayConflicts / n;
      a.avgOrigEdit = a.origRecoverablePostEdit / n;
      a.avgOrigRead = a.origRecoverablePostRead / n;
      a.avgChosenRight = a.chosenRight / n;
      a.avgSettled = a.settled / n;
      a.avgWrongSettled = a.wrongSettled / n;
      a.avgAbstained = a.abstained / n;
      a.avgLetterTicks = a.extraLetterTicks / n;
    });

    return { config: p, count: n, modes: agg };
  }

  const api = {
    ALPHABET: ALPHABET,
    ALPHA_SIZE: ALPHA_SIZE,
    DEFAULT_LENGTH: DEFAULT_LENGTH,
    MODES: MODES,
    EDIT_RULES: EDIT_RULES,
    LATER_KINDS: LATER_KINDS,
    DEFAULT_CONFIG: DEFAULT_CONFIG,
    PRESETS: PRESETS,
    keyed: keyed,
    normalizeConfig: normalizeConfig,
    slipSymbol: slipSymbol,
    buildPassages: buildPassages,
    runField: runField,
    runAll: runAll,
    runBatch: runBatch
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    globalScope.RebaseModel = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);

