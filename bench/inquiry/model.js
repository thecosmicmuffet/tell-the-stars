/**
 * Inquiry: a query reads an authored refusal record, not the receiver's will.
 * The two-way crossing and landing keys follow Heard. Every debit is funded.
 * This is an abstract model; a received snapshot is neither consent nor a forecast.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Inquiry = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const WORLDS = ['push', 'ask', 'wait', 'posted'];
  const DEFAULTS = Object.freeze({
    ticks: 600, seed: 41, startA: .35, startB: .35,
    fallowA: .62, fallowB: .62, biasA: 0, biasB: 0,
    everyA: 6, everyB: 6, fallowRate: .012, gain: .030, loss: .022,
    draw: .004, mass: 6, max: .95, latency: 12, lag: 5, lost: .5, outage: 0,
    noPrice: .002, requestPrice: .006, answerPrice: .004, queryEvery: 12, freshness: 24,
    answerA: true, answerB: true, queryA: true, queryB: true, speak: true, world: 'push'
  });
  const ranges = {
    ticks:[1,5000,1], seed:[0,4294967295,1], startA:[0,1], startB:[0,1],
    fallowA:[0,1], fallowB:[0,1], biasA:[-.6,.6], biasB:[-.6,.6],
    everyA:[0,60,1], everyB:[0,60,1], fallowRate:[.0001,.5], gain:[0,.1], loss:[0,.1],
    draw:[0,.02], mass:[.25,12], max:[.2,1], latency:[1,60,1],
    lag:[0,120,1], lost:[0,1], outage:[0,600,1], noPrice:[0,.1],
    requestPrice:[0,.1], answerPrice:[0,.1], queryEvery:[1,120,1],
    freshness:[1,600,1], timeout:[1,600,1]
  };
  const clamp = (x, max) => Math.min(max, Math.max(0,x));
  function normalize(input = {}) {
    const p = {...DEFAULTS};
    for (const [k,[lo,hi,integer]] of Object.entries(ranges)) {
      let x = input[k] == null ? p[k] : Number(input[k]);
      if (k === 'timeout' && !Number.isFinite(x)) x = 2*p.lag+2;
      if (!Number.isFinite(x)) x = DEFAULTS[k];
      p[k] = Math.min(hi,Math.max(lo,integer ? Math.round(x) : x));
    }
    for (const k of ['startA','startB','fallowA','fallowB']) p[k] = clamp(p[k],p.max);
    for (const k of ['answerA','answerB','queryA','queryB','speak']) if (input[k] != null) p[k] = Boolean(input[k]);
    p.world = input.world ?? p.world;
    if (!WORLDS.includes(p.world)) throw new Error('unknown world');
    if (!(p.gain+p.loss>0)) throw new Error('gain + loss must be positive');
    return p;
  }
  // Heard's keyed hash: common landing events and common wire weather.
  function keyed(seed,tick,event) {
    let h = (seed ^ Math.imul(tick+1,0x9e3779b1) ^ Math.imul(event+1,0x85ebca6b)) >>> 0;
    h ^= h >>> 16; h = Math.imul(h,0x7feb352d);
    h ^= h >>> 15; h = Math.imul(h,0x846ca68b);
    h ^= h >>> 16; return (h>>>0)/4294967296;
  }
  function forecast(reading,floor,fallow,p) {
    if (reading >= floor) return 0;
    if (fallow <= floor) return Infinity;
    return Math.max(1,Math.ceil(Math.log((fallow-floor)/(fallow-reading))/Math.log(1-p.fallowRate)));
  }
  function run(input,trace=false) {
    const p=normalize(input), floor=p.loss/(p.gain+p.loss), cargo=[], wire=new Map();
    function shore(id,side,phase) {
      return {id,side,phase,q:p['start'+id],fallow:p['fallow'+id],bias:p['bias'+id],
        every:p['every'+id],answers:p['answer'+id],asks:p['query'+id],ownV:0,ownUntil:0,
        knownV:0,heardUntil:0,freshUntil:0,freshKind:null,pending:null,nextQuery:1+phase,
        gave:0,rooted:0,rotted:0,onClosed:0,heldNo:0,heldUnknown:0,unfundedGift:0,
        gaveAfterEmpty:0,gaveAfterExpired:0,gaveAfterLive:0,
        noes:0,pushSent:0,pushLost:0,pushArrived:0,unfundedNo:0,
        requestSent:0,unfundedRequest:0,replySent:0,replyArrived:0,
        declined:0,unfundedReply:0,timeouts:0,late:0,stale:0,
        requestPaid:0,answerPaid:0,noPaid:0,cargoPaid:0,lostReplyPaid:0,unusedPostPaid:0,
        tail:0};
    }
    const A=shore('A',0,0), B=shore('B',1,3), pairs=[[A,B],[B,A]];
    const r={p,floor,A,B,queries:[],events:[],seriesA:[],seriesB:[],cargoInFlight:0,wordsInFlight:0};
    const read=s=>clamp(s.q+s.bias,p.max);
    function note(t,s,kind,extra={}) { if(trace) r.events.push({tick:t,who:s.id,kind,...extra}); }
    function pay(s,amount,field) {
      if (s.q+1e-12<amount) return false;
      s.q=Math.max(0,s.q-amount); s[field]+=amount; return true;
    }
    function dispatch(type,from,to,t,data) {
      const tag=({push:2,request:30,reply:40})[type]+from.side;
      const lost=(p.outage
        ? keyed(p.seed,Math.floor((t-1)/p.outage),100)
        : keyed(p.seed,t,tag))<p.lost;
      note(t,from,type+(lost?' lost':' sent'),{id:data.id,version:data.version});
      if (lost) return false;
      const m={type,from,to,data};
      if (!p.lag) deliver(m,t);
      else {
        const due=t+p.lag;
        if(!wire.has(due)) wire.set(due,[]);
        wire.get(due).push(m);
      }
      return true;
    }
    function applyRecord(s,data,t,isReply) {
      if(data.version<s.knownV) {s.stale++;return;}
      if(data.version>s.knownV) {s.knownV=data.version;s.freshUntil=0;s.freshKind=null;}
      s.heardUntil=Math.max(s.heardUntil,data.until);
      // Evidence of a recent read, not evidence of willingness. An empty or
      // expired record can refresh this clock. It cannot cancel a known no.
      if(isReply && data.asOf+p.freshness>=s.freshUntil) {
        s.freshUntil=data.asOf+p.freshness;
        s.freshKind=data.version===0?'Empty':data.until<=data.asOf?'Expired':'Live';
      }
      note(t,s,'record',{version:s.knownV,until:s.heardUntil,freshUntil:s.freshUntil,freshKind:s.freshKind});
    }
    function deliver(m,t) {
      const {type,from,to,data}=m;
      if(type==='push') {from.pushArrived++;applyRecord(to,data,t,false);return;}
      const q=data.query;
      if(type==='request') {
        q.request='arrived';
        if(!to.answers) {
          q.reply='declined';to.declined++;
          if(q.posted) from.unusedPostPaid+=p.answerPrice;
          return;
        }
        if(!q.posted && !pay(to,p.answerPrice,'answerPaid')) {
          q.reply='unfunded';to.unfundedReply++;return;
        }
        to.replySent++;q.reply='inflight';q.snapshot={version:to.ownV,until:to.ownUntil,asOf:t};
        if(!dispatch('reply',to,from,t,{query:q,...q.snapshot,id:q.id})) {
          q.reply='lost';(q.posted?from:to).lostReplyPaid+=p.answerPrice;
        }
        return;
      }
      q.reply='arrived';q.arrived=t;from.replyArrived++;
      if(to.pending===q) to.pending=null;
      else if(q.timedOut) to.late++;
      applyRecord(to,data,t,true);
    }
    function ask(s,peer,t) {
      const posted=p.world==='posted';s.nextQuery=t+p.queryEvery;
      if(s.q+1e-12<p.requestPrice+(posted?p.answerPrice:0)) {s.unfundedRequest++;return;}
      pay(s,p.requestPrice,'requestPaid');
      if(posted) pay(s,p.answerPrice,'answerPaid');
      const q={id:r.queries.length+1,from:s.id,at:t,deadline:t+p.timeout,
        posted,request:'inflight',reply:'none',timedOut:false};
      r.queries.push(q);s.requestSent++;s.pending=q;
      if(!dispatch('request',s,peer,t,{query:q,id:q.id})) {
        q.request='lost';
        if(posted) s.unusedPostPaid+=p.answerPrice;
      }
    }
    function author(s,peer,t,reading) {
      s.ownV++;s.ownUntil=t+forecast(reading,floor,s.fallow,p);s.noes++;
      note(t,s,'authored',{version:s.ownV,until:s.ownUntil});
      if(!pay(s,p.noPrice,'noPaid')) {s.unfundedNo++;return;}
      s.pushSent++;
      if(!dispatch('push',s,peer,t,{version:s.ownV,until:s.ownUntil})) s.pushLost++;
    }
    for(let t=1;t<=p.ticks;t++) {
      for(const [s] of pairs) s.q=clamp(s.q+(s.fallow-s.q)*p.fallowRate,p.max);
      for(let i=cargo.length-1;i>=0;i--) {
        const g=cargo[i];if(g.due!==t) continue;
        cargo.splice(i,1);
        const y=g.to,reading=read(y),closed=reading<floor;
        if(closed)y.onClosed++;
        if(keyed(p.seed,t,y===B?0:1)<y.q) {y.q=clamp(y.q+p.gain*p.mass,p.max);y.rooted++;}
        else {y.q=clamp(y.q-p.loss*p.mass,p.max);y.rotted++;}
        if(closed&&p.speak&&t>=y.ownUntil) author(y,g.from,t,reading);
      }
      if(wire.has(t)) {const batch=wire.get(t);wire.delete(t);for(const m of batch)deliver(m,t);}
      for(const [s,peer] of pairs) {
        if(s.pending && t>=s.pending.deadline) {
          s.pending.timedOut=true;s.pending=null;s.timeouts++;note(t,s,'timeout');
        }
        if(p.world!=='push' && s.asks && !s.pending && t>=s.nextQuery &&
           t>=s.heardUntil && t>=s.freshUntil) ask(s,peer,t);
      }
      for(const [s,peer] of pairs) {
        if(!s.every||(t+s.phase)%s.every!==0)continue;
        if(t<s.heardUntil) {s.heldNo++;continue;}
        // Wait/Posted voluntarily suspend giving until a recent read, even
        // an empty/expired one. This is the giver's own pacing policy, not
        // a grant of consent. A known live no always takes precedence.
        const waits=p.world==='wait'||p.world==='posted';
        if(waits&&t>=s.freshUntil) {s.heldUnknown++;continue;}
        if(!pay(s,p.draw*p.mass,'cargoPaid')) {s.unfundedGift++;continue;}
        s.gave++;if(waits)s['gaveAfter'+s.freshKind]++;
        note(t,s,'gift',{heardUntil:s.heardUntil,freshUntil:s.freshUntil,freshKind:s.freshKind});
        cargo.push({to:peer,from:s,due:t+p.latency});
      }
      for(const [s] of pairs) if(t>p.ticks-50)s.tail+=s.q;
      if(trace) {r.seriesA.push(A.q);r.seriesB.push(B.q);}
    }
    for(const [s] of pairs) {s.tail/=Math.min(50,p.ticks);delete s.pending;}
    r.cargoInFlight=cargo.length;r.wordsInFlight=[...wire.values()].reduce((n,a)=>n+a.length,0);
    return r;
  }
  function ensemble(input,n=1000,first=1) {
    const out={n,dead:0,drained:0,split:0,bothReady:0,tailDead:0,tailDrained:0,tailSplit:0,tailBothReady:0,
      rooted:0,gave:0,closedLandings:0,gaveAfterEmpty:0,gaveAfterExpired:0,gaveAfterLive:0,
      requests:0,replies:0,arrived:0,timeouts:0,late:0,heldUnknown:0,tailPoor:0,
      tailA:0,tailB:0,noPaid:0,requestPaid:0,answerPaid:0,lostReplyPaid:0,unusedPostPaid:0,
      queryCostA:0,queryCostB:0,unfundedReply:0,declined:0};
    for(let i=0;i<n;i++) {
      const {A,B}=run({...input,seed:first+i});
      const min=Math.min(A.q,B.q);
      out.dead+=+(min<.05);out.drained+=+(min<.35);
      out.split+=+(Math.abs(A.q-B.q)>.4);out.bothReady+=+(min>=.5);
      const tailMin=Math.min(A.tail,B.tail);
      out.tailDead+=+(tailMin<.05);out.tailDrained+=+(tailMin<.35);
      out.tailSplit+=+(Math.abs(A.tail-B.tail)>.4);out.tailBothReady+=+(tailMin>=.5);
      out.tailPoor+=tailMin;out.tailA+=A.tail;out.tailB+=B.tail;
      for(const s of [A,B]) {
        out.rooted+=s.rooted;out.gave+=s.gave;out.closedLandings+=s.onClosed;
        out.requests+=s.requestSent;out.replies+=s.replySent;out.arrived+=s.replyArrived;
        out.timeouts+=s.timeouts;out.late+=s.late;out.heldUnknown+=s.heldUnknown;
        for(const k of ['noPaid','requestPaid','answerPaid','lostReplyPaid','unusedPostPaid','unfundedReply','declined','gaveAfterEmpty','gaveAfterExpired','gaveAfterLive'])out[k]+=s[k];
        out['queryCost'+s.id]+=s.requestPaid+s.answerPaid;
      }
    }
    return out;
  }
  return {DEFAULTS,WORLDS,normalize,keyed,forecast,run,ensemble};
}));
