/* The seek bench: a short list is not the whole debt.
   Sheaf's betterCorner histories remain fixed. A separate bounded outreach
   queue uses only the address, season, and audible evidence at roll end.
   The scorer retains hidden enrollment and visits, not the outreach policy. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('../sheaf/model.js'));
  else root.SeekModel = make(root.SheafModel);
}(typeof self !== 'undefined' ? self : this, function (S) {
  'use strict';
  const Q = S.Quiet, K = Q.keyed;
  const POLICIES = ['none','fifo','witnessed','reserve'];
  const DEFAULTS = { seed:1, fields:2000, chance:.15, sheaves:3, strangers:2,
    capacity:8, searches:2, reach:.6, willing:.75, proof:.75 };
  const METRICS = ['wronged','back','fedBack','never','strangers','fedStrangers','sheavesLeft','off',
    'witnessedWrong','unwitnessedWrong','listed','dropped','droppedWrong','removedOnVisit','pending',
    'pendingWrong','recordSeasons','peak','attempts','attemptedWrong','attemptedNoWrong','invitations',
    'wrongInvitations','engaged','acknowledged','ackNever','ackUnwitnessed','unwitnessedNever','ackUnwitnessedNever','neverInvited',
    'neverNoAck','wrongNoAck','eitherFoodOrAck','neitherFoodNorAck'];

  function normalize(raw) {
    const p=Object.assign({},DEFAULTS,raw||{},S.normalize(Object.assign({},raw,{leaves:'betterCorner'})));
    delete p.leaves; delete p.fade;
    function num(k,lo,hi,whole) {
      const v=p[k]===null||p[k]===''?NaN:Number(p[k]);
      const x=Math.max(lo,Math.min(hi,Number.isFinite(v)?v:DEFAULTS[k]));
      p[k]=whole?Math.round(x):x;
    }
    num('fields',1,10000,true); num('capacity',0,140,true); num('searches',0,20,true);
    num('reach',0,1,false); num('willing',0,1,false); num('proof',0,1,false);
    return p;
  }

  // Generate Sheaf's betterCorner history independently. The outreach policy
  // cannot alter the roll, its learning trigger, or any chance visit or food.
  function history(raw) {
    const p=normalize(raw), episodes=[], seasons=[], waiting=[];
    let rule=S.FIRST, learned=null;
    for(let y=0;y<S.SEASONS;y++){
      const base=(p.seed*64+y)&0x7fffffff, comers=[], visits=[], off=[];
      for(const e of waiting){
        if(e.visit===null && K(e.key,y,910)<p.chance){
          e.visit=y; comers.push({key:e.key,order:K(e.key,y,911),episode:e});
        }
      }
      for(let s=0;s<S.POOL;s++)if(K(base,s,912)<p.strangers/S.POOL)
        comers.push({key:null,order:K(base,s,913)});
      comers.sort((a,b)=>a.order-b.order);
      let stock=p.sheaves, strangers=0,fedStrangers=0,fedBack=0,next=rule;
      for(const c of comers){
        const fed=stock>0; if(fed)stock--;
        if(c.key===null){strangers++;fedStrangers+=+fed;continue;}
        c.episode.fed=fed;visits.push(c.key);fedBack+=+fed;
        if(rule===S.FIRST){next=S.LATER;if(learned===null)learned=y;}
      }
      const q=Q.run(Object.assign({seed:base},rule));
      for(let i=0;i<Q.PEOPLE;i++)if(q.off[i]!==null){
        const e={key:(base*8+i)&0x7fffffff,season:y,person:i,
          witnessed:q.first[i]!==null&&q.first[i]>q.off[i],wrong:q.there[i],visit:null,fed:false};
        episodes.push(e);off.push(e);if(e.wrong)waiting.push(e);
      }
      seasons.push({visits,off,strangers,fedStrangers,fedBack,rule:rule.rule});rule=next;
    }
    return {params:p,episodes,seasons,learned};
  }
  function zero(){return Object.fromEntries(METRICS.map(k=>[k,0]));}

  // In an encounter the recipient can choose to engage. Only a witnessed
  // wrong or voluntarily supplied, stipulated valid proof warrants the
  // particular acknowledgment. No evidence is fabricated by the scheduler.
  function encounter(p,e,y){
    const delivered=K(e.key,y,920)<p.reach;
    const engaged=delivered&&K(e.key,y,921)<p.willing;
    const proof=engaged&&e.wrong&&K(e.key,y,922)<p.proof;
    const acknowledgment=engaged&&(e.witnessed||proof);
    return {delivered,engaged,proof,acknowledgment};
  }

  function apply(mode,h,trace){
    if(!POLICIES.includes(mode))throw Error('unknown policy '+mode);
    const p=h.params,r=zero(),queue=[],ack=new Set(),invited=new Set(),log=[];
    const byKey=new Map(h.episodes.map(e=>[e.key,e])); // evaluator + encounter environment
    const cap=p.capacity, quota=Math.ceil(cap/2);
    function admit(e){
      if(mode==='none')return false;
      if(mode==='witnessed'&&!e.witnessed)return false;
      if(mode==='reserve'){
        const lim=e.witnessed?cap-quota:quota;
        if(queue.filter(x=>x.witnessed===e.witnessed).length>=lim)return false;
      }
      if(queue.length>=cap)return false;
      queue.push({key:e.key,season:e.season,witnessed:e.witnessed});
      return true;
    }
    for(let y=0;y<S.SEASONS;y++){
      const s=h.seasons[y],events=[];
      // A chance visit is observable now, not the scorer's future visit date.
      const visits=new Set(s.visits);
      for(let i=queue.length-1;i>=0;i--)if(visits.has(queue[i].key)){queue.splice(i,1);r.removedOnVisit++;}
      let prefer=y%2===0; // reserve alternates classes; unused search slots can be borrowed
      for(let n=0;n<p.searches&&queue.length;n++){
        let i=0;
        if(mode==='reserve'){
          const j=queue.findIndex(e=>e.witnessed===prefer);
          if(j>=0)i=j;prefer=!prefer;
        }
        const q=queue.splice(i,1)[0], e=byKey.get(q.key);
        r.attempts++;
        if(e.wrong)r.attemptedWrong++;else r.attemptedNoWrong++;
        const a=encounter(p,e,y);
        if(a.delivered){r.invitations++;invited.add(q.key);if(e.wrong)r.wrongInvitations++;}
        if(a.engaged)r.engaged++;
        if(a.acknowledgment)ack.add(q.key);
        if(trace)events.push(Object.assign({key:q.key,season:q.season,witnessed:q.witnessed},a));
      }
      // Admit only after this season's roll completes. Full queues decline
      // new entries; a dropped address is not a canceled obligation.
      for(const e of s.off){
        if(admit(e))r.listed++;
        else{r.dropped++;if(e.wrong)r.droppedWrong++;}
      }
      r.recordSeasons+=queue.length;r.peak=Math.max(r.peak,queue.length);
      r.strangers+=s.strangers;r.fedStrangers+=s.fedStrangers;r.sheavesLeft+=p.sheaves;
      if(trace)log.push({season:y,rule:s.rule,visits:s.visits.length,food:s.fedBack,
        off:s.off.length,queue:queue.length,events});
    }
    r.pending=queue.length;r.pendingWrong=queue.filter(q=>byKey.get(q.key).wrong).length;
    for(const e of h.episodes){
      r.off++;
      if(!e.wrong)continue;
      r.wronged++;
      if(e.witnessed)r.witnessedWrong++;else r.unwitnessedWrong++;
      if(e.visit!==null){r.back++;r.fedBack+=+e.fed;}else{
        r.never++;if(!e.witnessed)r.unwitnessedNever++;if(invited.has(e.key))r.neverInvited++;
        if(ack.has(e.key)){r.ackNever++;if(!e.witnessed)r.ackUnwitnessedNever++;}else r.neverNoAck++;
      }
      if(ack.has(e.key)){r.acknowledged++;if(!e.witnessed)r.ackUnwitnessed++;}else r.wrongNoAck++;
      if(e.fed||ack.has(e.key))r.eitherFoodOrAck++;else r.neitherFoodNorAck++;
    }
    if(trace)r.seasons=log;
    return r;
  }
  function run(mode,p,trace){return apply(mode,history(p),trace);}
  function ensemble(raw){
    const p=normalize(raw),rows=Object.fromEntries(POLICIES.map(m=>[m,zero()]));
    for(let i=0;i<p.fields;i++){
      const h=history(Object.assign({},p,{seed:(p.seed+i)&0x3fffff}));
      for(const m of POLICIES){
        const r=apply(m,h);
        for(const k of METRICS)rows[m][k]=k==='peak'?Math.max(rows[m][k],r[k]):rows[m][k]+r[k];
      }
    }
    return {params:p,rows};
  }
  return {POLICIES,DEFAULTS,METRICS,normalize,history,apply,run,ensemble,Sheaf:S};
}));
