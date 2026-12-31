/* The restitution bench. A restored name is not a repaired interval.
   Quiet supplies the roll. A separate stipulated register defines entitlement
   to one credit per call, not an inference from presence or silence. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('../quiet/model.js'));
  else root.RestitutionModel = make(root.QuietModel);
}(typeof self !== 'undefined' ? self : this, function (Q) {
  'use strict';
  const MODES = ['restore', 'hold', 'replay', 'dated'];
  const DEFAULTS = Object.assign({}, Q.DEFAULTS, { seed: 1, join: 0, proof: 1, fields: 4000 });
  const JOIN_CALL = 4; // zero-based: a new enrollment starts at call five.
  const METRICS = ['off','wrongOff','returned','wrongReturned','newReturned','withheld',
    'owed','repaired','overpaid','outstanding','held','heldOwed','discarded','discardedOwed',
    'excludedByProof','resumed','proofs'];
  function normalize(raw) {
    const p = Object.assign({}, DEFAULTS, raw || {}, Q.normalize(raw));
    function num(k, lo, hi, whole) {
      const v = p[k] === null || p[k] === '' ? NaN : Number(p[k]);
      const x = Math.max(lo, Math.min(hi, Number.isFinite(v) ? v : DEFAULTS[k]));
      p[k] = whole ? Math.round(x) : x;
    }
    num('join', 0, 1, false); num('proof', 0, 1, false); num('fields', 1, 10000, true);
    return p;
  }
  function history(raw) {
    const p = normalize(raw), base = Q.run(p);
    // In a paired world some initially absent names acquire new standing at
    // call five. Their ability to answer then uses Quiet's same keyed road.
    const start = base.there.map((x,i) => x ? 0 :
      Q.keyed(p.seed,i,820) < p.join ? JOIN_CALL : null);
    function finish(heard, off, first, sky) {
      // The synthetic register issues an authenticated date bound to a name.
      // Supply it only on the first heard reply after write-off, if available.
      const certificates = start.map((date,i) =>
        off[i]!==null && first[i]!==null && first[i]>off[i] &&
        Q.keyed(p.seed,i,821)<p.proof ? date : null);
      return {params:p,start,heard,off,first,sky,certificates};
    }
    if (!p.join) return finish(base.heard,base.off,base.first,base.sky);
    const road = Q.run(Object.assign({},p,{there:1}));
    const heard = road.heard.map((h,i) => h.map((x,c) => x && start[i] !== null && c >= start[i]));
    const first = [], off = [];
    for (let i=0; i<Q.PEOPLE; i++) {
      const f = heard[i].indexOf(true);
      first.push(f < 0 ? null : f);
      let n=0, o=null;
      for (let c=0; c<Q.CALLS && (f<0 || c<f); c++) {
        const eligible = p.rule === 'count' || heard.some((h,j) => j!==i && h[c] &&
          (p.rule==='heard' || Q.roadOf(p,j)===Q.roadOf(p,i)));
        if (eligible && ++n===p.needed) { o=c; break; }
      }
      off.push(o);
    }
    return finish(heard,off,first,road.sky);
  }
  function totals() { return Object.fromEntries(METRICS.map(k=>[k,0])); }
  function owedAt(start,c) { return start !== null && c >= start; }

  // Each candidate credit carries its person and call. The policy receives
  // only off/first and, if furnished, a valid dated certificate at first
  // contact. Ground truth is used to construct the synthetic certificate and
  // to score outcomes, never to pay unverified past credits.
  function apply(mode, h, trace) {
    if (!MODES.includes(mode)) throw Error('unknown mode: '+mode);
    const out = totals(), people = [];
    for (let i=0; i<Q.PEOPLE; i++) {
      const o=h.off[i], f=h.first[i], start=h.start[i], slots=[];
      const returned=o!==null && f!==null && f>o;
      // This is an external issuer's statement, carried with the first
      // successful answer; absence of a certificate does not deny standing.
      const certificate=h.certificates[i];
      if (o!==null) {
        out.off++;
        if (owedAt(start,o)) out.wrongOff++;
        if (returned) {
          out.returned++;
          if (owedAt(start,o)) out.wrongReturned++;
          else out.newReturned++;
          out.resumed += Q.CALLS-f;
          if (certificate!==null) out.proofs++;
        }
        const end=returned ? f : Q.CALLS;
        for (let c=o;c<end;c++) {
          let status;
          if (mode==='restore') status='discarded';
          else if (mode==='hold' || !returned) status='held';
          else if (mode==='replay') status='paid';
          else if (certificate===null) status='held';
          else status=c>=certificate ? 'paid' : 'excluded';
          const owed=owedAt(start,c);
          out.withheld++; out.owed+=+owed;
          if (status==='paid') {
            if (owed) out.repaired++; else out.overpaid++;
          } else if (status==='discarded') {
            out.discarded++; out.discardedOwed+=+owed;
          } else if (status==='held') {
            out.held++; out.heldOwed+=+owed;
          } else out.excludedByProof++;
          slots.push({call:c,owed,status,paidAt:status==='paid'?f:null});
        }
      }
      if (trace) people.push({person:i,start,off:o,first:f,certificate,slots});
    }
    out.outstanding=out.owed-out.repaired;
    if (trace) out.people=people;
    return out;
  }
  function run(mode,raw,trace) {
    const h=history(raw), out=apply(mode,h,trace);
    if(trace) out.history=h;
    return out;
  }
  function ensemble(raw) {
    const p=normalize(raw), rows=Object.fromEntries(MODES.map(m=>[m,totals()]));
    for (let s=0;s<p.fields;s++) {
      const h=history(Object.assign({},p,{seed:(p.seed+s)&0x7fffffff}));
      for (const mode of MODES) {
        const a=apply(mode,h,false);
        for (const k of METRICS) rows[mode][k]+=a[k];
      }
    }
    return {params:p,rows};
  }
  return {MODES,DEFAULTS,JOIN_CALL,METRICS,normalize,history,apply,run,ensemble,Quiet:Q};
}));
