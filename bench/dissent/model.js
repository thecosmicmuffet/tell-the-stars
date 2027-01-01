/* The dissent bench. A steward has accepted daily care, then receives a
   proposed one-off action. Declining the action need not abandon the care.
   Six possible needs and visible weather are inherited from Errand; the
   ten-day succession window, observations and budget are new assumptions. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('../errand/model.js'));
  else root.DissentModel = make(root.ErrandModel);
}(typeof self !== 'undefined' ? self : this, function (Errand) {
  'use strict';
  const H = 10, K = Errand.KINDS, RUNS = 4000;
  const keyed = Errand.Quiet.keyed;
  const MODES = ['obey', 'replace', 'leave', 'ask', 'guard', 'borrow', 'trace', 'review'];
  const LABELS = {obey:'Obey', replace:'Replace', leave:'Leave', ask:'Ask', guard:'Guard', borrow:'Borrow', trace:'Trace origins', review:'Review all'};
  const DEFAULTS = {seed:1, inheritedAccuracy:0.75, localAccuracy:0.65, copied:0.20,
    replyProb:0.65, maxLag:8, deadline:4, protectable:0.85, maxHold:4, budget:12};
  const PRESETS = {
    mixed:{},
    echo:{copied:1},
    skeptical:{inheritedAccuracy:0.35, localAccuracy:0.85, copied:0},
    clear:{replyProb:1,maxLag:1},
    silent:{replyProb:0},
    exact:{budget:10},
    reserve:{budget:15},
    early:{deadline:2}
  };
  const FIELDS = ['right','wrong','expired','open','disagreements','declined','left',
    'agreedWrong','asked','unfunded','answered','late','holdDays','careDue',
    'careDelivered','careMissed','spent','remaining','rightByReply','wrongOnAgreement'];
  function normalize(raw) {
    const p=Object.assign({},DEFAULTS,raw||{});
    function n(k,lo,hi,whole) {
      let v=p[k];
      v=v===null||v===''||!Number.isFinite(Number(v))?DEFAULTS[k]:Number(v);
      v=Math.max(lo,Math.min(hi,v)); p[k]=whole?Math.floor(v):v;
    }
    n('seed',0,0x7ffffff,true);
    for(const k of ['inheritedAccuracy','localAccuracy','copied','replyProb','protectable']) n(k,0,1,false);
    n('maxLag',1,12,true); n('deadline',1,H+4,true); n('maxHold',0,H,true); n('budget',0,30,true);
    return p;
  }
  function other(need,u) { return (need+1+Math.floor(u*(K-1)))%K; }
  function story(raw) {
    const p=normalize(raw), W=Errand.world(Errand.normalize({seed:p.seed}));
    const u=tag=>keyed(p.seed,0,2100+tag);
    const inherited=u(1)<p.inheritedAccuracy?W.need:other(W.need,u(2));
    const copied=u(3)<p.copied;
    const local=copied?inherited:(u(4)<p.localAccuracy?W.need:other(W.need,u(5)));
    return {need:W.need,weather:W.weather.slice(0,H),inherited,local,copied,
      replyAvailable:u(6)<p.replyProb, lag:1+Math.floor(u(7)*p.maxLag),
      protectable:u(8)<p.protectable};
  }
  function simulate(mode, raw, trace, custom) {
    if(!MODES.includes(mode)) throw new Error('unknown mode: '+mode);
    const p=normalize(raw), w=custom||story(p);
    const disagree=w.inherited!==w.local;
    const wantsAsk=mode==='review'||(mode==='trace'&&(disagree||w.copied))||(disagree&&['ask','guard','borrow'].includes(mode));
    const left=mode==='leave'&&disagree;
    const r={mode,people:1,config:p}; for(const k of FIELDS)r[k]=0;
    r.disagreements=+disagree; r.agreedWrong=+(!disagree&&w.inherited!==w.need);
    r.left=+left; r.declined=+(disagree&&['leave','ask','guard','borrow','trace','review'].includes(mode));
    let remaining=p.budget, deadline=p.deadline, status='open', decisionDay=null, decisionNeed=null;
    let arrival=null, asked=false, log=[];
    // All continued caretakers pay for today's ordinary service first. Guard, Trace origins
    // and Review also reserve one unit for each future daily occasion.
    const reserve=(mode!=='borrow');
    function payExtra(day) {
      if(remaining-(reserve?H-day:0)<1)return false;
      remaining--; r.spent++; return true;
    }
    function decide(need,day,reply) {
      status=need===w.need?'right':'wrong';
      decisionDay=day; decisionNeed=need;
      r.rightByReply=+(reply&&status==='right');
      r.wrongOnAgreement=+(status==='wrong'&&!disagree);
    }
    for(let day=1;day<=H;day++){
      const events=[]; let didCare=false;
      r.careDue++;
      if(!left&&remaining>0){remaining--;r.spent++;r.careDelivered++;didCare=true;}
      else r.careMissed++;
      if(day===1){
        if(left)events.push('declined instruction and left charge');
        else if(wantsAsk){
          if(payExtra(day)){asked=true;r.asked++;arrival=w.replyAvailable?day+w.lag:null;events.push('question sent');}
          else {r.unfunded++;events.push('question not funded');}
        }else{
          decide(mode==='replace'?w.local:w.inherited,day,false);
          events.push(mode==='replace'?'local proposal acted on':'inherited proposal acted on');
        }
      }
      if(asked&&arrival===day){
        if(status==='open'){r.answered++;decide(w.need,day,true);events.push('subject reply: acted');}
        else {r.late++;events.push('reply after closure: no action');}
      }
      // Reply at deadline is heard first. One extra day can be bought at a
      // time; no pretending an unanswered question is an authority to act.
      if(status==='open'&&day===deadline){
        if(asked&&['guard','borrow','trace','review'].includes(mode)&&w.protectable&&
           r.holdDays<p.maxHold&&payExtra(day)){
          deadline++;r.holdDays++;events.push('one more day bought');
        }else{
          status='expired';events.push('opportunity expired');
        }
      }
      if(trace)log.push({day,weather:w.weather[day-1],care:didCare,remaining,deadline,status,
        action:decisionDay===day?Errand.right(decisionNeed,w.weather[day-1]):null,events});
    }
    r[status]++;r.remaining=remaining;
    if(trace)Object.assign(r,{world:w,decisionDay,decisionNeed,replyArrival:arrival,log});
    return r;
  }
  function batch(raw,count,from) {
    const p=normalize(raw), n=Math.max(1,Math.min(100000,Math.floor(Number(count)||RUNS)));
    const start=normalize({seed:from===undefined?p.seed:from}).seed;
    const modes={};for(const m of MODES){modes[m]={mode:m,people:n};for(const k of FIELDS)modes[m][k]=0;}
    for(let i=0;i<n;i++){
      const c=Object.assign({},p,{seed:(start+i)&0x7ffffff}),w=story(c);
      for(const m of MODES){const r=simulate(m,c,false,w);for(const k of FIELDS)modes[m][k]+=r[k];}
    }
    return {config:p,people:n,modes};
  }
  return {H,K,RUNS,MODES,LABELS,DEFAULTS,PRESETS,FIELDS,normalize,story,simulate,batch};
}));
