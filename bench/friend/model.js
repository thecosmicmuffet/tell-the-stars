/* The friend bench. A veto has an address, not ownership of the person.
   Four matched worlds; one absent household, four weeks. The evaluator knows
   need and current wishes; the field knows only the grants and the friend's word. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('../quiet/model.js'));
  else root.FriendModel = make(root.QuietModel);
}(typeof self !== 'undefined' ? self : this, function (Quiet) {
  'use strict';
  const WEEKS=4, RUNS=1000, MAX_SEED=0x7fffffff;
  const MODES=['direct','whole','scoped','quiet'];
  const LABELS={direct:'No delegate',whole:'Whole hold (misuse)',scoped:'Scoped hold',quiet:'Quiet route only'};
  const DEFAULTS={seed:1,need:0.5,avoid:0.4,doorGrant:0.8,routeGrant:0.75,friendError:0.1,compromised:0.15,routeLoss:0.2,budget:4};
  const PRESETS={mixed:{},faithful:{friendError:0,compromised:0},captured:{compromised:1},noRoute:{routeGrant:0},noKnocks:{doorGrant:0},thin:{budget:2},brokenRoad:{routeLoss:1}};
  const FIELDS=['needWeeks','fed','hungry','unmetStories','knocks','unwanted','heldDoor','suppressedRoute','routeSent','routeLost','notNeeded','spent','remaining'];
  function normalize(raw) {
    const p={...DEFAULTS,...(raw||{})};
    for(const k of Object.keys(DEFAULTS)){
      let v=p[k]; v=v===null||v===''||!Number.isFinite(Number(v))?DEFAULTS[k]:Number(v);
      if(k==='seed')v=Math.max(0,Math.min(MAX_SEED,Math.floor(v)));
      else if(k==='budget')v=Math.max(0,Math.min(WEEKS,Math.floor(v)));
      else v=Math.max(0,Math.min(1,v));
      p[k]=v;
    }
    return p;
  }
  function buildStory(raw) {
    const p=normalize(raw), draw=(tag)=>Quiet.keyed(p.seed,0,tag);
    const needs=draw(1510)<p.need, avoid=draw(1511)<p.avoid;
    const doorGrant=draw(1512)<p.doorGrant, routeGrant=draw(1513)<p.routeGrant;
    const compromised=draw(1514)<p.compromised, error=draw(1515)<p.friendError;
    const hold=compromised || (avoid!==error);
    const routeLost=Array.from({length:WEEKS},(_,w)=>Quiet.keyed(p.seed,w,1516)<p.routeLoss);
    return {needs,avoid,doorGrant,routeGrant,compromised,error,hold,routeLost};
  }
  // Decisions have no evaluator facts. A friend can narrow a prior door grant, never widen it.
  // Whole hold deliberately misapplies the veto to a distinct, independently authorized route.
  function decide(mode,publicRecord) {
    if(!MODES.includes(mode))throw new Error('Unknown policy: '+mode);
    const {doorGrant,routeGrant,hold}=publicRecord;
    const delegated=mode==='whole'||mode==='scoped';
    const knock=mode!=='quiet' && !!doorGrant && !(delegated&&hold);
    const quietRoute=!knock && !!routeGrant && !(mode==='whole'&&hold);
    return {knock,quietRoute,heldDoor:!!(delegated&&doorGrant&&hold),suppressedRoute:!!(mode==='whole'&&hold&&routeGrant)};
  }
  function runStory(mode,raw,story,trace=false) {
    const p=normalize(raw), s=story||buildStory(p);
    const choice=decide(mode,{doorGrant:s.doorGrant,routeGrant:s.routeGrant,hold:s.hold});
    const r={policy:mode, ...Object.fromEntries(FIELDS.map(k=>[k,0])), weeks:[]};
    r.knocks=+choice.knock; r.unwanted=+(choice.knock&&s.avoid);
    r.heldDoor=+choice.heldDoor; r.suppressedRoute=+choice.suppressedRoute;
    let balance=p.budget;
    // After a knock the household truthfully answers about need, and the field has a reliable
    // delivery path for all four weeks. A quiet route supplies without a reply or proof of need.
    for(let w=0;w<WEEKS;w++){
      const need=+s.needs; let fed=0, sent=0, lost=0, unused=0, action='none';
      if(balance>0 && choice.knock && need){fed=1;sent=1;action='direct';}
      else if(balance>0 && choice.quietRoute){
        sent=1; r.routeSent++; action='quiet';
        if(s.routeLost[w])lost=1;
        else if(need)fed=1;
        else unused=1;
      }
      balance-=sent;
      r.needWeeks+=need; r.fed+=fed; r.hungry+=need-fed; r.routeLost+=lost; r.notNeeded+=unused; r.spent+=sent;
      if(trace)r.weeks.push({week:w+1,action,need,fed,lost,unused,balance});
    }
    r.unmetStories=+(r.hungry>0); r.remaining=balance;
    if(trace){r.publicRecord={doorGrant:s.doorGrant,routeGrant:s.routeGrant,hold:s.hold};r.evaluator={...s};r.choice=choice;}
    return r;
  }
  function runAll(raw, story, trace=false) {
    const p=normalize(raw), s=story||buildStory(p);
    return Object.fromEntries(MODES.map(mode=>[mode,runStory(mode,p,s,trace)]));
  }
  function runBatch(raw,count=RUNS,offset=0){
    const p=normalize(raw);
    if(!Number.isSafeInteger(count)||count<0||!Number.isSafeInteger(offset)||offset<0)throw new Error('Invalid count or offset');
    const seed=raw&&raw.seed!==undefined&&raw.seed!==null&&raw.seed!==''?Number(raw.seed):p.seed;
    if(count&&(!Number.isInteger(seed)||seed<0||seed>MAX_SEED||seed+offset+count-1>MAX_SEED))throw new Error('Ensemble exceeds seed boundary; reduce seed or count');
    const modes=Object.fromEntries(MODES.map(m=>[m,Object.fromEntries(FIELDS.map(k=>[k,0]))]));
    const groups={needs:0,avoid:0,hold:0,compromised:0,heldNeed:0,heldNeedNoRoute:0};
    for(let i=0;i<count;i++){
      const c={...p,seed:p.seed+offset+i},s=buildStory(c),r=runAll(c,s);
      groups.needs+=+s.needs; groups.avoid+=+s.avoid; groups.hold+=+s.hold;groups.compromised+=+s.compromised;
      groups.heldNeed+=+(s.hold&&s.needs);groups.heldNeedNoRoute+=+(s.hold&&s.needs&&!s.routeGrant);
      for(const m of MODES)for(const k of FIELDS)modes[m][k]+=r[m][k];
    }
    return {config:p,count,offset,modes,groups};
  }
  return {WEEKS,RUNS,MAX_SEED,MODES,LABELS,DEFAULTS,PRESETS,FIELDS,normalize,buildStory,decide,runStory,runAll,runBatch};
}));
