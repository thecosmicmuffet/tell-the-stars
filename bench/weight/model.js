(function (globalScope) {
  'use strict';

  const MODES = [
    'per_call',
    'episode',
    'tombstone',
    'register',
    'expire_discharge',
    'unilateral_sub'
  ];

  const DEFAULT_CONFIG = {
    seed: 1,
    names: 7,
    calls: 20,
    writeOffAfter: 3,
    window: 4,
    enrolledProb: 0.30,
    lateEnrollProb: 0.0,
    lateEnrollCall: 5,
    stormRate: 0.35,
    stormLen: 3,
    dropProb: 0.10,
    certProb: 1.0,
    registerLoss: 0.15,
    nonFungibleProb: 0.40,
    subAcceptProb: 0.40,
    variableObligation: false,
    allowDelegate: true,
    evidenceNoReturn: false,
    rowBytes: 24,
    episodeBytes: 48,
    markerBytes: 16,
    registerRowBytes: 24,
    handoffBytes: 24,
    queryRequestBytes: 32,
    queryResponseBytes: 48,
    doorCapBytes: 512,
    registerCapBytes: 1024,
    queryLag: 0,
    queryFailProb: 0.0
  };

  const PRESETS = {
    default: {
      label: 'Mixed (default)',
      window: 4,
      enrolledProb: 0.30,
      lateEnrollProb: 0.0,
      stormRate: 0.35,
      stormLen: 3,
      dropProb: 0.10,
      certProb: 1.0,
      registerLoss: 0.15,
      nonFungibleProb: 0.40,
      subAcceptProb: 0.40,
      variableObligation: false,
      allowDelegate: true,
      evidenceNoReturn: false
    },
    credits: {
      label: 'Pure credits',
      window: 4,
      enrolledProb: 0.30,
      lateEnrollProb: 0.0,
      stormRate: 0.35,
      stormLen: 3,
      dropProb: 0.10,
      certProb: 1.0,
      registerLoss: 0.15,
      nonFungibleProb: 0.0,
      subAcceptProb: 0.40,
      variableObligation: false,
      allowDelegate: true,
      evidenceNoReturn: false
    },
    days: {
      label: 'Pure days (non-fungible)',
      window: 4,
      enrolledProb: 0.30,
      lateEnrollProb: 0.0,
      stormRate: 0.35,
      stormLen: 3,
      dropProb: 0.10,
      certProb: 1.0,
      registerLoss: 0.15,
      nonFungibleProb: 1.0,
      subAcceptProb: 0.40,
      variableObligation: false,
      allowDelegate: true,
      evidenceNoReturn: false
    },
    variable: {
      label: 'Variable credits (1-3)',
      window: 4,
      enrolledProb: 0.30,
      lateEnrollProb: 0.0,
      stormRate: 0.35,
      stormLen: 3,
      dropProb: 0.10,
      certProb: 1.0,
      registerLoss: 0.15,
      nonFungibleProb: 0.0,
      subAcceptProb: 0.40,
      variableObligation: true,
      allowDelegate: true,
      evidenceNoReturn: false
    },
    late: {
      label: 'Later enrollment',
      window: 4,
      enrolledProb: 0.30,
      lateEnrollProb: 0.50,
      lateEnrollCall: 5,
      stormRate: 0.35,
      stormLen: 3,
      dropProb: 0.10,
      certProb: 1.0,
      registerLoss: 0.15,
      nonFungibleProb: 0.0,
      subAcceptProb: 0.40,
      variableObligation: false,
      allowDelegate: true,
      evidenceNoReturn: false
    },
    halfproof: {
      label: 'Half proof (50%)',
      window: 4,
      enrolledProb: 0.30,
      lateEnrollProb: 0.0,
      stormRate: 0.35,
      stormLen: 3,
      dropProb: 0.10,
      certProb: 0.50,
      registerLoss: 0.15,
      nonFungibleProb: 0.40,
      subAcceptProb: 0.40,
      variableObligation: false,
      allowDelegate: true,
      evidenceNoReturn: false
    },
    reliable_reg: {
      label: 'Reliable register (0% loss)',
      window: 4,
      enrolledProb: 0.30,
      lateEnrollProb: 0.0,
      stormRate: 0.35,
      stormLen: 3,
      dropProb: 0.10,
      certProb: 1.0,
      registerLoss: 0.0,
      nonFungibleProb: 0.0,
      subAcceptProb: 0.40,
      variableObligation: true,
      allowDelegate: true,
      evidenceNoReturn: false
    },
    noreturn: {
      label: 'Evidence without return',
      window: 4,
      enrolledProb: 0.30,
      lateEnrollProb: 0.0,
      stormRate: 0.35,
      stormLen: 3,
      dropProb: 0.10,
      certProb: 1.0,
      registerLoss: 0.15,
      nonFungibleProb: 0.50,
      subAcceptProb: 0.40,
      variableObligation: false,
      allowDelegate: true,
      evidenceNoReturn: true
    },
    finite: {
      label: 'Finite caps (diagnostic)',
      doorCapBytes: 256,
      registerCapBytes: 512,
      queryLag: 0,
      queryFailProb: 0.0
    },
    lossy_queries: {
      label: 'Delayed, lossy queries',
      queryLag: 2,
      queryFailProb: 0.25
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

  // Shared keyed hash (Heard / Rest / Ricochet / Resignation / Rebase / Standing / Docket), uniform on [0, 1).
  function keyed(seed, tick, event) {
    let h = (seed | 0) ^ Math.imul((tick + 1) | 0, 0x9e3779b1) ^ Math.imul((event + 1) | 0, 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    h = (h ^ (h >>> 16)) >>> 0;
    return h / 4294967296;
  }

  function normalizeConfig(raw) {
    const c = Object.assign({}, DEFAULT_CONFIG, raw || {});
    const names = clamp(Math.floor(num(c.names, DEFAULT_CONFIG.names)), 1, 24);
    const calls = clamp(Math.floor(num(c.calls, DEFAULT_CONFIG.calls)), 3, 60);
    const writeOffAfter = clamp(Math.floor(num(c.writeOffAfter, DEFAULT_CONFIG.writeOffAfter)), 1, calls);
    return {
      seed: Math.floor(num(c.seed, DEFAULT_CONFIG.seed)),
      names: names,
      calls: calls,
      writeOffAfter: writeOffAfter,
      window: clamp(Math.floor(num(c.window, DEFAULT_CONFIG.window)), 0, calls),
      enrolledProb: clamp(num(c.enrolledProb, DEFAULT_CONFIG.enrolledProb), 0, 1),
      lateEnrollProb: clamp(num(c.lateEnrollProb, DEFAULT_CONFIG.lateEnrollProb), 0, 1),
      lateEnrollCall: clamp(Math.floor(num(c.lateEnrollCall, DEFAULT_CONFIG.lateEnrollCall)), 2, calls),
      stormRate: clamp(num(c.stormRate, DEFAULT_CONFIG.stormRate), 0, 1),
      stormLen: clamp(num(c.stormLen, DEFAULT_CONFIG.stormLen), 1, 30),
      dropProb: clamp(num(c.dropProb, DEFAULT_CONFIG.dropProb), 0, 1),
      certProb: clamp(num(c.certProb, DEFAULT_CONFIG.certProb), 0, 1),
      registerLoss: clamp(num(c.registerLoss, DEFAULT_CONFIG.registerLoss), 0, 1),
      nonFungibleProb: clamp(num(c.nonFungibleProb, DEFAULT_CONFIG.nonFungibleProb), 0, 1),
      subAcceptProb: clamp(num(c.subAcceptProb, DEFAULT_CONFIG.subAcceptProb), 0, 1),
      variableObligation: bool(c.variableObligation, DEFAULT_CONFIG.variableObligation),
      allowDelegate: bool(c.allowDelegate, DEFAULT_CONFIG.allowDelegate),
      evidenceNoReturn: bool(c.evidenceNoReturn, DEFAULT_CONFIG.evidenceNoReturn),
      rowBytes: clamp(Math.floor(num(c.rowBytes, DEFAULT_CONFIG.rowBytes)), 0, 1000000),
      episodeBytes: clamp(Math.floor(num(c.episodeBytes, DEFAULT_CONFIG.episodeBytes)), 0, 1000000),
      markerBytes: clamp(Math.floor(num(c.markerBytes, DEFAULT_CONFIG.markerBytes)), 0, 1000000),
      registerRowBytes: clamp(Math.floor(num(c.registerRowBytes, DEFAULT_CONFIG.registerRowBytes)), 0, 1000000),
      handoffBytes: clamp(Math.floor(num(c.handoffBytes, DEFAULT_CONFIG.handoffBytes)), 0, 1000000),
      queryRequestBytes: clamp(Math.floor(num(c.queryRequestBytes, DEFAULT_CONFIG.queryRequestBytes)), 0, 1000000),
      queryResponseBytes: clamp(Math.floor(num(c.queryResponseBytes, DEFAULT_CONFIG.queryResponseBytes)), 0, 1000000),
      doorCapBytes: clamp(Math.floor(num(c.doorCapBytes, DEFAULT_CONFIG.doorCapBytes)), 0, 1000000000),
      registerCapBytes: clamp(Math.floor(num(c.registerCapBytes, DEFAULT_CONFIG.registerCapBytes)), 0, 1000000000),
      queryLag: clamp(Math.floor(num(c.queryLag, DEFAULT_CONFIG.queryLag)), 0, calls),
      queryFailProb: clamp(num(c.queryFailProb, DEFAULT_CONFIG.queryFailProb), 0, 1)
    };
  }

  function rollProb(p, seed, idx, tag) {
    if (p <= 0) return false;
    if (p >= 1) return true;
    return keyed(seed, idx, tag) < p;
  }

  function buildStory(p, custom) {
    const N = custom && Array.isArray(custom.names) ? custom.names.length : p.names;
    const C = p.calls;

    // Shared-road storm schedule (1-indexed).
    const storm = new Array(C + 1).fill(false);
    if (custom && Array.isArray(custom.stormCalls)) {
      for (let k = 0; k < custom.stormCalls.length; k++) {
        const sc = Math.floor(Number(custom.stormCalls[k]));
        if (sc >= 1 && sc <= C) storm[sc] = true;
      }
    } else if (p.stormRate >= 1) {
      for (let c = 1; c <= C; c++) storm[c] = true;
    } else if (p.stormRate > 0) {
      if (p.stormLen <= 1) {
        for (let c = 1; c <= C; c++) storm[c] = keyed(p.seed, c, 101) < p.stormRate;
      } else {
        const exitP = 1 / p.stormLen;
        const enterP = clamp((p.stormRate / (1 - p.stormRate)) * exitP, 0, 1);
        let inStorm = keyed(p.seed, 0, 101) < p.stormRate;
        for (let c = 1; c <= C; c++) {
          if (c > 1) {
            const u = keyed(p.seed, c, 101);
            inStorm = inStorm ? (u >= exitP) : (u < enterP);
          }
          storm[c] = inStorm;
        }
      }
    }

    const roster = new Array(N);
    for (let i = 0; i < N; i++) {
      const cn = custom && custom.names && custom.names[i] ? custom.names[i] : null;
      let enrolled = false;
      let enrollCall = Infinity;

      if (cn && hasOwn(cn, 'enrolled')) {
        enrolled = Boolean(cn.enrolled);
        enrollCall = enrolled ? clamp(Math.floor(num(cn.enrollCall, 1)), 1, C) : Infinity;
      } else {
        if (rollProb(p.enrolledProb, p.seed, i, 11)) {
          enrolled = true;
          enrollCall = 1;
        } else if (rollProb(p.lateEnrollProb, p.seed, i, 12)) {
          enrolled = true;
          enrollCall = p.lateEnrollCall;
        }
      }

      const heard = new Array(C + 1).fill(false);
      if (cn && Array.isArray(cn.heardCalls)) {
        for (let k = 0; k < cn.heardCalls.length; k++) {
          const hc = Math.floor(Number(cn.heardCalls[k]));
          if (hc >= 1 && hc <= C) heard[hc] = true;
        }
      } else if (enrolled) {
        for (let c = 1; c <= C; c++) {
          if (c < enrollCall) heard[c] = false;
          else if (storm[c]) heard[c] = false;
          else heard[c] = !rollProb(p.dropProb, p.seed, i * 100 + c, 31);
        }
      }

      const vals = new Array(C + 1).fill(1);
      const handoffDrops = new Array(C + 1).fill(false);
      for (let c = 1; c <= C; c++) {
        if (cn && cn.vals && hasOwn(cn.vals, c)) {
          vals[c] = Math.max(1, Math.floor(Number(cn.vals[c])));
        } else {
          vals[c] = 1 + Math.floor(keyed(p.seed, i * 100 + c, 21) * 3);
        }
        if (cn && cn.handoffDrops && hasOwn(cn.handoffDrops, c)) {
          handoffDrops[c] = Boolean(cn.handoffDrops[c]);
        } else {
          handoffDrops[c] = rollProb(p.registerLoss, p.seed, i * 100 + c, 51);
        }
      }

      // Pre-compute episode metadata (shared identically across all six policies).
      const epMeta = [];
      let silentRun = 0;
      let writtenOff = false;
      for (let c = 1; c <= C; c++) {
        if (!heard[c]) {
          silentRun++;
          if (!writtenOff && silentRun >= p.writeOffAfter) {
            writtenOff = true;
            const epIdx = epMeta.length;
            const ce = cn && Array.isArray(cn.episodes) && cn.episodes[epIdx] ? cn.episodes[epIdx] : null;
            const epKey = i * 100 + epIdx;

            const nonFungible = ce && hasOwn(ce, 'nonFungible')
              ? Boolean(ce.nonFungible)
              : rollProb(p.nonFungibleProb, p.seed, epKey, 41);
            const certOnReturn = ce && hasOwn(ce, 'certOnReturn')
              ? Boolean(ce.certOnReturn)
              : rollProb(p.certProb, p.seed, epKey, 42);
            const certWithoutReturn = ce && hasOwn(ce, 'certWithoutReturn')
              ? Boolean(ce.certWithoutReturn)
              : rollProb(p.certProb, p.seed, epKey, 43);

            let subResponse = 'none';
            if (ce && hasOwn(ce, 'subResponse')) {
              subResponse = String(ce.subResponse);
            } else {
              const u = keyed(p.seed, epKey, 44);
              const rem = 1 - p.subAcceptProb;
              if (u < p.subAcceptProb) subResponse = 'wronged';
              else if (u < p.subAcceptProb + rem * 0.40) subResponse = 'prior_delegate';
              else if (u < p.subAcceptProb + rem * 0.75) subResponse = 'declined';
              else subResponse = 'none';
            }

            const queryDrops = ce && Array.isArray(ce.queryDrops)
              ? ce.queryDrops.map(function (v) { return Boolean(v); })
              : null;

            epMeta.push({
              epIdx: epIdx,
              nonFungible: nonFungible,
              certOnReturn: certOnReturn,
              certWithoutReturn: certWithoutReturn,
              subResponse: subResponse,
              queryDrops: queryDrops
            });
          }
        } else {
          silentRun = 0;
          writtenOff = false;
        }
      }

      roster[i] = {
        id: i,
        enrolled: enrolled,
        enrollCall: enrollCall,
        heard: heard,
        vals: vals,
        handoffDrops: handoffDrops,
        epMeta: epMeta
      };
    }

    return { names: N, calls: C, storm: storm, roster: roster, isStory: true };
  }

  function runStory(mode, raw, trace, customOrStory) {
    if (MODES.indexOf(mode) === -1) {
      throw new Error('Unknown weight mode: ' + mode);
    }
    const p = normalizeConfig(raw);
    const keepTrace = trace === true;
    const story = (customOrStory && customOrStory.isStory)
      ? customOrStory
      : buildStory(p, customOrStory);

    const N = story.names;
    const C = story.calls;
    const tracks = new Array(N);
    for (let i = 0; i < N; i++) {
      tracks[i] = { silentRun: 0, writtenOff: false, activeEp: null, epCount: 0, episodes: [] };
    }
    const allEpisodes = [];

    let rowsPruned = 0;
    let rowsHandedOff = 0;
    let handoffsFailed = 0;
    let repairedFromRegisterUnits = 0;
    let resolvedWithoutReturnEp = 0;

    let doorRecordCalls = 0;
    let registerRecordCalls = 0;
    let peakDoorRecords = 0;
    let peakRegisterRecords = 0;

    let doorByteTicks = 0;
    let registerByteTicks = 0;
    let peakDoorBytes = 0;
    let peakRegisterBytes = 0;
    let doorOverCapByteTicks = 0;
    let registerOverCapByteTicks = 0;
    let peakDoorOverCapBytes = 0;
    let peakRegisterOverCapBytes = 0;
    let doorCapExceededCalls = 0;
    let registerCapExceededCalls = 0;

    let handoffAttempts = 0;
    let handoffTransportBytes = 0;
    let queryTransportBytes = 0;
    let queriesScheduled = 0;
    let queryAttempts = 0;
    let queryFailures = 0;
    let querySuccesses = 0;

    const queryControlled = p.queryLag > 0 || p.queryFailProb > 0;
    const doorSeries = keepTrace ? new Array(C) : null;
    const regSeries = keepTrace ? new Array(C) : null;
    const doorByteSeries = keepTrace ? new Array(C) : null;
    const regByteSeries = keepTrace ? new Array(C) : null;
    const doorOverCapSeries = keepTrace ? new Array(C) : null;
    const regOverCapSeries = keepTrace ? new Array(C) : null;

    function resolveEpisode(ep, viaReturn, certEnrollCall) {
      if (ep.certified) return;
      ep.certified = true;
      ep.queryPending = null;
      ep.certEnrollCall = certEnrollCall;
      if (!viaReturn) resolvedWithoutReturnEp++;

      const effResp = (!viaReturn && ep.nonFungible && ep.subResponse === 'wronged')
        ? 'none'
        : ep.subResponse;
      const auth = effResp === 'wronged' || (effResp === 'prior_delegate' && p.allowDelegate);

      let anyUndecided = false;

      for (let k = 0; k < ep.trueRows.length; k++) {
        const row = ep.trueRows[k];
        if (row.call < certEnrollCall) continue; // Certified as pre-enrollment.

        if (row.status === 'held' || row.status === 'register') {
          const fromReg = row.status === 'register';
          if (!ep.nonFungible) {
            if (mode === 'episode' && p.variableObligation) {
              row.status = 'undecided_variable';
              anyUndecided = true;
            } else {
              row.status = 'repaired';
              if (fromReg) repairedFromRegisterUnits += row.weight;
            }
          } else {
            if (auth) {
              row.status = 'sub_authorized';
            } else if (mode === 'unilateral_sub') {
              row.status = 'sub_unilateral';
            } else {
              row.status = 'undecided_declined';
              anyUndecided = true;
            }
          }
        } else if (row.status === 'pruned_tombstone') {
          anyUndecided = true;
        }
      }

      ep.doorRows = [];
      ep.registerRows = [];
      if (mode === 'episode') {
        ep.headerActive = anyUndecided;
      } else if (mode === 'tombstone' || mode === 'register') {
        ep.hasTombstone = anyUndecided;
      } else {
        ep.unresolvedMarker = anyUndecided;
      }
    }

    function certifyEpisode(ep, viaReturn, certEnrollCall, t) {
      if (ep.certified || ep.queryPending) return;
      if (mode === 'register' && queryControlled && ep.registerRows.length > 0) {
        ep.queryPending = {
          dueCall: t + p.queryLag,
          viaReturn: viaReturn,
          certEnrollCall: certEnrollCall,
          attempts: 0
        };
        queriesScheduled++;
      } else {
        resolveEpisode(ep, viaReturn, certEnrollCall);
      }
    }

    for (let t = 1; t <= C; t++) {
      // 1. Roll call & returns.
      for (let i = 0; i < N; i++) {
        const person = story.roster[i];
        const tr = tracks[i];
        if (!person.heard[t]) {
          tr.silentRun++;
          if (!tr.writtenOff && tr.silentRun >= p.writeOffAfter) {
            tr.writtenOff = true;
            const meta = person.epMeta[tr.epCount++];
            const ep = {
              name: i,
              epIdx: meta.epIdx,
              writeOffCall: t,
              returnCall: null,
              returned: false,
              certified: false,
              certEnrollCall: null,
              nonFungible: meta.nonFungible,
              certOnReturn: meta.certOnReturn,
              certWithoutReturn: meta.certWithoutReturn,
              subResponse: meta.subResponse,
              queryDrops: meta.queryDrops,
              queryPending: null,
              trueRows: [],
              doorRows: [],
              registerRows: [],
              headerActive: mode === 'episode',
              hasTombstone: false,
              unresolvedMarker: false
            };
            tr.activeEp = ep;
            tr.episodes.push(ep);
            allEpisodes.push(ep);
          }
          if (tr.writtenOff) {
            const ep = tr.activeEp;
            const owed = person.enrolled && t >= person.enrollCall;
            const weight = (!ep.nonFungible && p.variableObligation) ? person.vals[t] : 1;
            const row = {
              call: t,
              owed: owed,
              weight: weight,
              handoffDropped: person.handoffDrops[t],
              status: 'held'
            };
            ep.trueRows.push(row);
            if (mode !== 'episode') {
              ep.doorRows.push(row);
            }
          }
        } else {
          tr.silentRun = 0;
          if (tr.writtenOff) {
            const ep = tr.activeEp;
            tr.writtenOff = false;
            tr.activeEp = null;
            ep.returnCall = t;
            ep.returned = true;
            if (ep.certOnReturn && person.enrolled) {
              certifyEpisode(ep, true, person.enrollCall, t);
            }
          }
        }
      }

      // 2. Optional evidence without return at the final call.
      if (t === C && p.evidenceNoReturn) {
        for (let e = 0; e < allEpisodes.length; e++) {
          const ep = allEpisodes[e];
          const person = story.roster[ep.name];
          if (!ep.returned && !ep.certified && !ep.queryPending && person.enrolled && ep.certWithoutReturn) {
            certifyEpisode(ep, false, person.enrollCall, t);
          }
        }
      }

      // 3. Register queries. Failure retains every row and retries no earlier than the next call.
      if (mode === 'register' && queryControlled) {
        for (let e = 0; e < allEpisodes.length; e++) {
          const ep = allEpisodes[e];
          const q = ep.queryPending;
          if (!q || q.dueCall > t) continue;
          q.attempts++;
          queryAttempts++;
          queryTransportBytes += p.queryRequestBytes;
          const attemptIndex = q.attempts - 1;
          const dropped = ep.queryDrops && hasOwn(ep.queryDrops, attemptIndex)
            ? Boolean(ep.queryDrops[attemptIndex])
            : rollProb(p.queryFailProb, p.seed, ep.name * 1000 + ep.epIdx * 100 + q.attempts, 61);
          if (dropped) {
            queryFailures++;
            q.dueCall = t + Math.max(1, p.queryLag);
          } else {
            querySuccesses++;
            queryTransportBytes += p.queryResponseBytes;
            const viaReturn = q.viaReturn;
            const certEnrollCall = q.certEnrollCall;
            ep.queryPending = null;
            resolveEpisode(ep, viaReturn, certEnrollCall);
          }
        }
      }

      // 4. End-of-call pruning for sliding-window policies.
      if (mode === 'tombstone' || mode === 'register' || mode === 'expire_discharge') {
        for (let e = 0; e < allEpisodes.length; e++) {
          const ep = allEpisodes[e];
          if (ep.queryPending) continue;
          if (ep.doorRows.length === 0) continue;
          const keep = [];
          for (let k = 0; k < ep.doorRows.length; k++) {
            const row = ep.doorRows[k];
            if (t - row.call >= p.window) {
              rowsPruned++;
              if (mode === 'expire_discharge') {
                row.status = 'discharged';
              } else if (mode === 'tombstone') {
                row.status = 'pruned_tombstone';
                ep.hasTombstone = true;
              } else {
                handoffAttempts++;
                handoffTransportBytes += p.handoffBytes;
                if (!row.handoffDropped) {
                  row.status = 'register';
                  ep.registerRows.push(row);
                  rowsHandedOff++;
                } else {
                  row.status = 'pruned_tombstone';
                  ep.hasTombstone = true;
                  handoffsFailed++;
                }
              }
            } else {
              keep.push(row);
            }
          }
          ep.doorRows = keep;
        }
      }

      // 5. End-of-call storage occupancy and diagnostic capacity shortfall.
      let activeDoor = 0;
      let activeReg = 0;
      let activeDoorBytes = 0;
      let activeRegBytes = 0;
      for (let e = 0; e < allEpisodes.length; e++) {
        const ep = allEpisodes[e];
        if (mode === 'episode') {
          if (ep.headerActive) {
            activeDoor++;
            activeDoorBytes += p.episodeBytes;
          }
        } else if (mode === 'tombstone' || mode === 'register') {
          activeDoor += ep.doorRows.length + (ep.hasTombstone ? 1 : 0) + (ep.queryPending ? 1 : 0);
          activeDoorBytes += ep.doorRows.length * p.rowBytes;
          if (ep.hasTombstone) activeDoorBytes += p.markerBytes;
          if (ep.queryPending) activeDoorBytes += p.markerBytes;
          activeReg += ep.registerRows.length;
          activeRegBytes += ep.registerRows.length * p.registerRowBytes;
        } else {
          activeDoor += ep.doorRows.length + (ep.unresolvedMarker ? 1 : 0);
          activeDoorBytes += ep.doorRows.length * p.rowBytes;
          if (ep.unresolvedMarker) activeDoorBytes += p.markerBytes;
        }
      }
      const doorOverCap = Math.max(0, activeDoorBytes - p.doorCapBytes);
      const regOverCap = Math.max(0, activeRegBytes - p.registerCapBytes);
      doorRecordCalls += activeDoor;
      registerRecordCalls += activeReg;
      doorByteTicks += activeDoorBytes;
      registerByteTicks += activeRegBytes;
      doorOverCapByteTicks += doorOverCap;
      registerOverCapByteTicks += regOverCap;
      if (activeDoor > peakDoorRecords) peakDoorRecords = activeDoor;
      if (activeReg > peakRegisterRecords) peakRegisterRecords = activeReg;
      if (activeDoorBytes > peakDoorBytes) peakDoorBytes = activeDoorBytes;
      if (activeRegBytes > peakRegisterBytes) peakRegisterBytes = activeRegBytes;
      if (doorOverCap > peakDoorOverCapBytes) peakDoorOverCapBytes = doorOverCap;
      if (regOverCap > peakRegisterOverCapBytes) peakRegisterOverCapBytes = regOverCap;
      if (doorOverCap > 0) doorCapExceededCalls++;
      if (regOverCap > 0) registerCapExceededCalls++;
      if (keepTrace) {
        doorSeries[t - 1] = activeDoor;
        regSeries[t - 1] = activeReg;
        doorByteSeries[t - 1] = activeDoorBytes;
        regByteSeries[t - 1] = activeRegBytes;
        doorOverCapSeries[t - 1] = doorOverCap;
        regOverCapSeries[t - 1] = regOverCap;
      }
    }

    // Final tally of candidate rows and owed units.
    let totalCandidateRows = 0;
    let neverEnrolledRows = 0;
    let totalOwedRows = 0;
    let totalOwedUnits = 0;

    let repairedCredits = 0;
    let subAuthorizedUnits = 0;
    let subUnilateralUnits = 0;
    let falseDischargedUnits = 0;
    let undecidedPrunedUnits = 0;
    let undecidedVariableUnits = 0;
    let undecidedDeclinedUnits = 0;
    let stillHeldUnits = 0;

    let episodesOpened = allEpisodes.length;
    let episodesWithOwed = 0;
    let subAuthorizedEp = 0;
    let subUnilateralEp = 0;
    let subDeclinedEp = 0;
    let falseDischargedEp = 0;

    const unreturnedSet = new Array(N).fill(false);

    for (let e = 0; e < allEpisodes.length; e++) {
      const ep = allEpisodes[e];
      const person = story.roster[ep.name];
      let epOwed = 0;
      let hasSubAuth = false;
      let hasSubUni = false;
      let hasSubDec = false;
      let hasFalseDisch = false;

      for (let k = 0; k < ep.trueRows.length; k++) {
        const row = ep.trueRows[k];
        totalCandidateRows++;
        if (!person.enrolled) neverEnrolledRows++;
        if (!row.owed) continue;
        totalOwedRows++;
        totalOwedUnits += row.weight;
        epOwed += row.weight;

        if (row.status === 'repaired') {
          repairedCredits += row.weight;
        } else if (row.status === 'sub_authorized') {
          subAuthorizedUnits += row.weight;
          hasSubAuth = true;
        } else if (row.status === 'sub_unilateral') {
          subUnilateralUnits += row.weight;
          hasSubUni = true;
        } else if (row.status === 'discharged') {
          falseDischargedUnits += row.weight;
          hasFalseDisch = true;
        } else if (row.status === 'pruned_tombstone') {
          undecidedPrunedUnits += row.weight;
        } else if (row.status === 'undecided_variable') {
          undecidedVariableUnits += row.weight;
        } else if (row.status === 'undecided_declined') {
          undecidedDeclinedUnits += row.weight;
          hasSubDec = true;
        } else {
          // 'held' or 'register' still awaiting return/cert
          stillHeldUnits += row.weight;
        }
      }

      if (epOwed > 0) {
        episodesWithOwed++;
        if (!ep.returned) unreturnedSet[ep.name] = true;
      }
      if (hasSubAuth) subAuthorizedEp++;
      if (hasSubUni) subUnilateralEp++;
      if (hasSubDec) subDeclinedEp++;
      if (hasFalseDisch) falseDischargedEp++;
    }

    let unreturnedOwedNames = 0;
    for (let i = 0; i < N; i++) if (unreturnedSet[i]) unreturnedOwedNames++;

    const totalUndecidedUnits =
      undecidedPrunedUnits + undecidedVariableUnits + undecidedDeclinedUnits + stillHeldUnits;

    let grid = null;
    if (keepTrace) {
      grid = new Array(N);
      for (let i = 0; i < N; i++) {
        const person = story.roster[i];
        const rowByCall = {};
        for (let e = 0; e < tracks[i].episodes.length; e++) {
          const ep = tracks[i].episodes[e];
          for (let k = 0; k < ep.trueRows.length; k++) {
            rowByCall[ep.trueRows[k].call] = ep.trueRows[k];
          }
        }
        const cells = new Array(C);
        for (let c = 1; c <= C; c++) {
          if (person.heard[c]) {
            cells[c - 1] = 'heard';
          } else if (hasOwn(rowByCall, c)) {
            const r = rowByCall[c];
            if (!r.owed) cells[c - 1] = 'unowed';
            else if (r.status === 'repaired') cells[c - 1] = 'repaired';
            else if (r.status === 'sub_authorized') cells[c - 1] = 'sub_auth';
            else if (r.status === 'sub_unilateral') cells[c - 1] = 'sub_uni';
            else if (r.status === 'discharged') cells[c - 1] = 'false_disch';
            else if (r.status === 'pruned_tombstone') cells[c - 1] = 'undec_pruned';
            else if (r.status === 'undecided_variable' || r.status === 'undecided_declined') cells[c - 1] = 'undec_other';
            else cells[c - 1] = 'still_held';
          } else {
            cells[c - 1] = person.enrolled && c >= person.enrollCall ? 'silent_pre' : 'absent_pre';
          }
        }
        grid[i] = { enrolled: person.enrolled, enrollCall: person.enrollCall, cells: cells };
      }
    }

    let queriesPending = 0;
    for (let e = 0; e < allEpisodes.length; e++) {
      if (allEpisodes[e].queryPending) queriesPending++;
    }

    return {
      mode: mode,
      config: p,
      names: N,
      calls: C,
      episodesOpened: episodesOpened,
      episodesWithOwed: episodesWithOwed,
      episodesNeverEnrolled: episodesOpened - episodesWithOwed,
      unreturnedOwedNames: unreturnedOwedNames,
      resolvedWithoutReturnEp: resolvedWithoutReturnEp,
      totalCandidateRows: totalCandidateRows,
      neverEnrolledRows: neverEnrolledRows,
      totalOwedRows: totalOwedRows,
      totalOwedUnits: totalOwedUnits,
      repairedCredits: repairedCredits,
      repairedFromRegisterUnits: repairedFromRegisterUnits,
      subAuthorizedUnits: subAuthorizedUnits,
      subUnilateralUnits: subUnilateralUnits,
      falseDischargedUnits: falseDischargedUnits,
      undecidedPrunedUnits: undecidedPrunedUnits,
      undecidedVariableUnits: undecidedVariableUnits,
      undecidedDeclinedUnits: undecidedDeclinedUnits,
      stillHeldUnits: stillHeldUnits,
      totalUndecidedUnits: totalUndecidedUnits,
      subAuthorizedEp: subAuthorizedEp,
      subUnilateralEp: subUnilateralEp,
      subDeclinedEp: subDeclinedEp,
      falseDischargedEp: falseDischargedEp,
      rowsPruned: rowsPruned,
      rowsHandedOff: rowsHandedOff,
      handoffsFailed: handoffsFailed,
      doorRecordCalls: doorRecordCalls,
      registerRecordCalls: registerRecordCalls,
      peakDoorRecords: peakDoorRecords,
      peakRegisterRecords: peakRegisterRecords,
      doorByteTicks: doorByteTicks,
      registerByteTicks: registerByteTicks,
      peakDoorBytes: peakDoorBytes,
      peakRegisterBytes: peakRegisterBytes,
      doorOverCapByteTicks: doorOverCapByteTicks,
      registerOverCapByteTicks: registerOverCapByteTicks,
      peakDoorOverCapBytes: peakDoorOverCapBytes,
      peakRegisterOverCapBytes: peakRegisterOverCapBytes,
      doorCapExceededCalls: doorCapExceededCalls,
      registerCapExceededCalls: registerCapExceededCalls,
      handoffAttempts: handoffAttempts,
      handoffTransportBytes: handoffTransportBytes,
      queryTransportBytes: queryTransportBytes,
      transportBytes: handoffTransportBytes + queryTransportBytes,
      queriesScheduled: queriesScheduled,
      queryAttempts: queryAttempts,
      queryFailures: queryFailures,
      querySuccesses: querySuccesses,
      queriesPending: queriesPending,
      doorSeries: doorSeries,
      regSeries: regSeries,
      doorByteSeries: doorByteSeries,
      regByteSeries: regByteSeries,
      doorOverCapSeries: doorOverCapSeries,
      regOverCapSeries: regOverCapSeries,
      grid: grid
    };
  }

  function runAll(raw, trace, custom) {
    const p = normalizeConfig(raw);
    const story = buildStory(p, custom);
    const out = { config: p, story: story };
    MODES.forEach(function (m) {
      out[m] = runStory(m, p, trace === true, story);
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
        episodesOpened: 0,
        episodesWithOwed: 0,
        unreturnedOwedNames: 0,
        resolvedWithoutReturnEp: 0,
        totalCandidateRows: 0,
        neverEnrolledRows: 0,
        totalOwedUnits: 0,
        repairedCredits: 0,
        repairedFromRegisterUnits: 0,
        subAuthorizedUnits: 0,
        subUnilateralUnits: 0,
        falseDischargedUnits: 0,
        undecidedPrunedUnits: 0,
        undecidedVariableUnits: 0,
        undecidedDeclinedUnits: 0,
        stillHeldUnits: 0,
        subAuthorizedEp: 0,
        subUnilateralEp: 0,
        rowsPruned: 0,
        rowsHandedOff: 0,
        handoffsFailed: 0,
        doorRecordCalls: 0,
        registerRecordCalls: 0,
        peakDoorRecords: 0,
        peakRegisterRecords: 0,
        doorByteTicks: 0,
        registerByteTicks: 0,
        peakDoorBytes: 0,
        peakRegisterBytes: 0,
        doorOverCapByteTicks: 0,
        registerOverCapByteTicks: 0,
        peakDoorOverCapBytes: 0,
        peakRegisterOverCapBytes: 0,
        doorCapExceededCalls: 0,
        registerCapExceededCalls: 0,
        handoffAttempts: 0,
        handoffTransportBytes: 0,
        queryTransportBytes: 0,
        transportBytes: 0,
        queriesScheduled: 0,
        queryAttempts: 0,
        queryFailures: 0,
        querySuccesses: 0,
        queriesPending: 0
      };
    });

    for (let i = 0; i < n; i++) {
      const c = Object.assign({}, p, { seed: p.seed + i });
      const story = buildStory(c, null);
      MODES.forEach(function (m) {
        const r = runStory(m, c, false, story);
        const a = agg[m];
        a.episodesOpened += r.episodesOpened;
        a.episodesWithOwed += r.episodesWithOwed;
        a.unreturnedOwedNames += r.unreturnedOwedNames;
        a.resolvedWithoutReturnEp += r.resolvedWithoutReturnEp;
        a.totalCandidateRows += r.totalCandidateRows;
        a.neverEnrolledRows += r.neverEnrolledRows;
        a.totalOwedUnits += r.totalOwedUnits;
        a.repairedCredits += r.repairedCredits;
        a.repairedFromRegisterUnits += r.repairedFromRegisterUnits;
        a.subAuthorizedUnits += r.subAuthorizedUnits;
        a.subUnilateralUnits += r.subUnilateralUnits;
        a.falseDischargedUnits += r.falseDischargedUnits;
        a.undecidedPrunedUnits += r.undecidedPrunedUnits;
        a.undecidedVariableUnits += r.undecidedVariableUnits;
        a.undecidedDeclinedUnits += r.undecidedDeclinedUnits;
        a.stillHeldUnits += r.stillHeldUnits;
        a.subAuthorizedEp += r.subAuthorizedEp;
        a.subUnilateralEp += r.subUnilateralEp;
        a.rowsPruned += r.rowsPruned;
        a.rowsHandedOff += r.rowsHandedOff;
        a.handoffsFailed += r.handoffsFailed;
        a.doorRecordCalls += r.doorRecordCalls;
        a.registerRecordCalls += r.registerRecordCalls;
        a.doorByteTicks += r.doorByteTicks;
        a.registerByteTicks += r.registerByteTicks;
        a.doorOverCapByteTicks += r.doorOverCapByteTicks;
        a.registerOverCapByteTicks += r.registerOverCapByteTicks;
        a.doorCapExceededCalls += r.doorCapExceededCalls;
        a.registerCapExceededCalls += r.registerCapExceededCalls;
        a.handoffAttempts += r.handoffAttempts;
        a.handoffTransportBytes += r.handoffTransportBytes;
        a.queryTransportBytes += r.queryTransportBytes;
        a.transportBytes += r.transportBytes;
        a.queriesScheduled += r.queriesScheduled;
        a.queryAttempts += r.queryAttempts;
        a.queryFailures += r.queryFailures;
        a.querySuccesses += r.querySuccesses;
        a.queriesPending += r.queriesPending;
        if (r.peakDoorRecords > a.peakDoorRecords) a.peakDoorRecords = r.peakDoorRecords;
        if (r.peakRegisterRecords > a.peakRegisterRecords) a.peakRegisterRecords = r.peakRegisterRecords;
        if (r.peakDoorBytes > a.peakDoorBytes) a.peakDoorBytes = r.peakDoorBytes;
        if (r.peakRegisterBytes > a.peakRegisterBytes) a.peakRegisterBytes = r.peakRegisterBytes;
        if (r.peakDoorOverCapBytes > a.peakDoorOverCapBytes) a.peakDoorOverCapBytes = r.peakDoorOverCapBytes;
        if (r.peakRegisterOverCapBytes > a.peakRegisterOverCapBytes) a.peakRegisterOverCapBytes = r.peakRegisterOverCapBytes;
      });
    }

    return { config: p, count: n, modes: agg };
  }

  const api = {
    MODES: MODES,
    DEFAULT_CONFIG: DEFAULT_CONFIG,
    PRESETS: PRESETS,
    keyed: keyed,
    normalizeConfig: normalizeConfig,
    buildStory: buildStory,
    runStory: runStory,
    runAll: runAll,
    runBatch: runBatch
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    globalScope.WeightModel = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
