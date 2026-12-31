/* The custody bench. One durable charge; care and custody are separate.
 * A service occasion is funded once or explicitly missed. Payment stands
 * in for delivery; no separate delivery event is modeled. A missed
 * occasion cannot be paid retroactively, nor does it delete the charge.
 * The same engine runs in Node and in the published page.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CustodyModel = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const MODES = ['keeper', 'relay', 'rota', 'guarded'];
  const FLOOR = 11 / 26, MAX = 0.95, NEAR = 0.05, DRAINED = 0.35;
  const DEFAULTS = Object.freeze({
    seed: 41, ticks: 600, shores: 4, start: 0.55, spread: 0.08,
    fallow: 0.62, lastFallow: null, fallowRate: 0.012,
    cost: 0.008, transfer: 0.024, lease: 24, lag: 12,
    reserve: FLOOR, willing: null
  });
  const PRESETS = {
    stocked: { label: 'Stocked ring' },
    thin: { label: 'Thin ring', start: 0.34 },
    heavy: { label: 'Price beyond the reserve budget', cost: 0.014 },
    weak: { label: 'Last shore cannot sustain care', lastFallow: 0.18 },
    one: { label: 'One invited supporter', willing: 1 },
    none: { label: 'No invited supporters', willing: 0 },
    free: { label: 'Free transport', transfer: 0 },
    shortLag: { label: '1-tick lag, 24-tick turn', lag: 1 },
    fine: { label: '1-tick turn and lag', lease: 1, lag: 1 }
  };

  function clamp(x, lo, hi) { return Math.max(lo, Math.min(hi, x)); }
  function num(x, d, lo, hi, integer) {
    const y = x == null || x === '' ? d : Number(x);
    const v = Number.isFinite(y) ? y : d;
    return clamp(integer ? Math.round(v) : v, lo, hi);
  }
  function normalize(raw) {
    const p = Object.assign({}, DEFAULTS, raw || {});
    const n = num(p.shores, 4, 2, 6, true), lease = num(p.lease, 24, 1, 120, true);
    const f = num(p.fallow, .62, 0, MAX);
    return {
      seed: num(p.seed, 41, 0, 4294967295, true), ticks: num(p.ticks, 600, 1, 6000, true),
      shores: n, start: num(p.start, .55, 0, MAX), spread: num(p.spread, .08, 0, .3),
      fallow: f, lastFallow: num(p.lastFallow, f, 0, MAX),
      fallowRate: num(p.fallowRate, .012, 0, 1),
      cost: num(p.cost, .008, 0, .1), transfer: num(p.transfer, .024, 0, .1),
      lease: lease, lag: num(p.lag, Math.min(lease, 12), 1, lease, true),
      reserve: num(p.reserve, FLOOR, 0, MAX), willing: num(p.willing, n, 0, n, true)
    };
  }

  // Same keyed mixer and starting field convention as Set-down.
  function keyed(seed, tick, event) {
    let h = (seed ^ Math.imul(tick + 1, 0x9e3779b1) ^ Math.imul(event + 1, 0x85ebca6b)) >>> 0;
    h ^= h >>> 16; h = Math.imul(h, 0x7feb352d);
    h ^= h >>> 15; h = Math.imul(h, 0x846ca68b);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  function starts(p) {
    return Array.from({length:p.shores}, (_, i) =>
      clamp(p.start + (keyed(p.seed, 0, 900 + i) - .5) * 2 * p.spread, 0, MAX));
  }
  function nominal(t, p) {
    // Arrivals at 1 + k*lease + lag. Rota switches on precisely those dates.
    return Math.floor(Math.max(0, t - 1 - p.lag) / p.lease) % p.shores;
  }
  // The optional berthShare is a constant-total-bill diagnostic only. It
  // is not a canonical config parameter or a surcharge.
  function run(mode, raw, trace, berthShare = 0) {
    if (!MODES.includes(mode)) throw new Error('Unknown custody policy: ' + mode);
    const p = normalize(raw), n = p.shores, win = Math.min(50, p.ticks);
    if (!Number.isFinite(berthShare) || berthShare < 0 || berthShare > p.cost) throw new Error('Invalid berth share');
    const carePrice = p.cost - berthShare;
    const q = starts(p), initial = q.slice(), tail = Array(n).fill(0);
    const serviceBy = Array(n).fill(0), carePaid = Array(n).fill(0), movePaid = Array(n).fill(0);
    const hostedTicks = Array(n).fill(0), accountableTicks = Array(n).fill(0), berthPaid = Array(n).fill(0), mendingBy = Array(n).fill(0);
    let remoteFunded = 0, transitFunded = 0, berthCost = 0, berthMissed = 0;
    const fallow = Array(n).fill(p.fallow); fallow[n-1] = p.lastFallow;
    let keeper = 0, transit = null, served = 0, missed = 0, gap = 0, maxGap = 0;
    let moves = 0, failedMoves = 0, travelTicks = 0, alternate = 0, declinedSlots = 0;
    let belowReserveTicks = 0, belowNearTicks = 0, mending = 0, serviceCost = 0, travelCost = 0;
    const series = trace ? [] : null;

    function pay(i, amount) {
      // Full funding only. No negative store and no disappearing shortfall.
      if (q[i] + 1e-12 < amount) return false;
      q[i] = Math.max(0, q[i] - amount);
      return true;
    }
    for (let t = 1; t <= p.ticks; t++) {
      let event = '';
      // 1. Custody moves only on arrival; the former keeper stays accountable
      // during transit. The charge has exactly one location, held OR in flight.
      if (transit && transit.due === t) {
        keeper = transit.to; transit = null; event = 'arrive';
      }
      if (mode === 'relay' && t > 1 && (t-1) % p.lease === 0 && !transit) {
        if (pay(keeper, p.transfer)) {
          movePaid[keeper] += p.transfer; travelCost += p.transfer; moves++;
          transit = {from: keeper, to: (keeper+1)%n, due: t+p.lag};
          event = event ? event+'; depart' : 'depart';
        } else { failedMoves++; event = event ? event+'; unfunded' : 'unfunded'; }
      }

      // Count roles at their post-arrival/departure location, just as the trace does.
      accountableTicks[keeper]++;
      if (!transit) hostedTicks[keeper]++;
      // Constant-bill control: the accountable shore pays the place charge
      // first, even in transit. A failed berth debit is recorded separately;
      // it does not erase the charge or prevent separate funding of care.
      if (pay(keeper, berthShare)) { berthPaid[keeper] += berthShare; berthCost += berthShare; }
      else berthMissed++;

      // 2. One service occasion, independent of the charge's location.
      // Keeper/Relay/Rota assign a payer by rule, not by consent.
      // Guarded consults only the standing opt-in and reserve, for free.
      const preferred = mode === 'keeper' || mode === 'relay' ? keeper : nominal(t, p);
      let payer = preferred;
      if (mode === 'guarded') {
        payer = -1;
        for (let j = 0; j < n; j++) {
          const i = (preferred+j)%n;
          if (i < p.willing && q[i] + 1e-12 >= carePrice+p.reserve) {
            payer = i; break;
          }
          declinedSlots++; // either not opted in or insufficient reserve; not a received refusal
        }
        if (payer >= 0 && payer !== preferred) alternate++;
      }
      if (payer >= 0 && pay(payer, carePrice)) {
        // Legacy counter name: funded service, not observed delivery.
        served++; serviceBy[payer]++; carePaid[payer] += carePrice;
        serviceCost += carePrice; gap = 0;
        if (transit || payer !== keeper) remoteFunded++;
        if (transit) transitFunded++;
      } else {
        payer = -1; missed++; gap++; maxGap = Math.max(maxGap, gap);
      }

      // 3. Exogenous mending. Record its *signed* net contribution.
      for (let i = 0; i < n; i++) {
        const old = q[i];
        q[i] = clamp(old+p.fallowRate*(fallow[i]-old),0,MAX);
        mending += q[i]-old; mendingBy[i] += q[i]-old;
        if (t > p.ticks-win) tail[i] += q[i]/win;
      }
      if (q.some(v=>v<p.reserve)) belowReserveTicks++;
      if (q.some(v=>v<NEAR)) belowNearTicks++;
      if (transit) travelTicks++;
      if (trace) series.push({tick:t, stores:q.slice(), location:transit ? -1 : keeper,
        accountable:keeper, payer:payer, preferred:preferred, transit:transit ? Object.assign({},transit) : null,
        served:served, missed:missed, berthMissed:berthMissed, event:event});
    }
    const finalSum=q.reduce((a,b)=>a+b,0), initialSum=initial.reduce((a,b)=>a+b,0);
    const minTail=Math.min(...tail);
    return {mode, config:p, initial, final:q.slice(), initialSum, finalSum, tail, minTail, series, carePaid, movePaid, serviceBy,
      carePrice, berthShare, berthCost, berthMissed, berthPaid, hostedTicks, accountableTicks, mendingBy, remoteFunded, transitFunded,
      served, missed, maxGap, moves, failedMoves, travelTicks, alternate, declinedSlots,
      belowReserveTicks, belowNearTicks, mending, serviceCost, travelCost,
      budgetError:finalSum-initialSum-mending+serviceCost+travelCost+berthCost,
      // Transit is not a second charge. Former keeper is responsible but not its location.
      location:transit ? -1 : keeper, accountable:keeper, transit,
      nearFinal:q.some(v=>v<NEAR), near50:minTail<NEAR, drained50:minTail<DRAINED,
      allReady50:minTail>=FLOOR
    };
  }

  function runAll(raw) {
    const result={}; MODES.forEach(m=>result[m]=run(m,raw,true)); return result;
  }
  const MEANS = ['served','missed','maxGap','moves','failedMoves','travelTicks','alternate',
    'declinedSlots','belowReserveTicks','belowNearTicks','minTail','serviceCost','travelCost','mending',
    'initialSum','finalSum','remoteFunded','transitFunded','berthCost','berthMissed'];
  function batch(raw, count, berthShare = 0) {
    const p=normalize(raw), n=num(count,24,1,100000,true), out={};
    MODES.forEach(m=>{
      const a={fields:n, complete:0, nearFinal:0, near50:0, drained50:0, allReady50:0,
        tail:Array(p.shores).fill(0), carePaid:Array(p.shores).fill(0), movePaid:Array(p.shores).fill(0),
        berthPaid:Array(p.shores).fill(0), hostedTicks:Array(p.shores).fill(0), accountableTicks:Array(p.shores).fill(0),
        mendingBy:Array(p.shores).fill(0), minTailLow:Infinity, minTailHigh:-Infinity, firstShoreDrained50:0};
      MEANS.forEach(k=>a[k]=0); out[m]=a;
    });
    for(let s=0;s<n;s++) for(const m of MODES) {
      const r=run(m,Object.assign({},p,{seed:(p.seed+s)>>>0}),false,berthShare), a=out[m];
      a.minTailLow=Math.min(a.minTailLow,r.minTail); a.minTailHigh=Math.max(a.minTailHigh,r.minTail);
      a.firstShoreDrained50+=r.tail[0]<DRAINED?1:0;
      a.complete+=r.missed===0?1:0;
      ['nearFinal','near50','drained50','allReady50'].forEach(k=>a[k]+=r[k]?1:0);
      MEANS.forEach(k=>a[k]+=r[k]/n);
      for(let i=0;i<p.shores;i++) {
        for (const k of ['tail','carePaid','movePaid','berthPaid','hostedTicks','accountableTicks','mendingBy']) a[k][i]+=r[k][i]/n;
      }
    }
    return {config:p,count:n,berthShare,modes:out};
  }
  return {MODES, DEFAULTS, PRESETS, FLOOR, MAX, NEAR, DRAINED, keyed, starts, normalize, nominal, run, runAll, batch};
}));
