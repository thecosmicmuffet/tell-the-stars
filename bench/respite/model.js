/* The respite bench. Return the day, not merely the promise.
   A small roster, urgent same-day care, and actual days free of work.
   All policies see the same exogenous calls, willingness, illness and weather. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('../quiet/model.js'));
  else root.RespiteModel = make(root.QuietModel);
}(typeof self !== 'undefined' ? self : this, function (Quiet) {
  'use strict';
  const keyed = Quiet.keyed, MAX_SEED = 0x7fffffff, PEOPLE = 3;
  const WAYS = [
    {id:'uninterrupted', name:'Keep the common day'},
    {id:'fixed', name:'Fixed cover'},
    {id:'rotate', name:'Rotating cover'},
    {id:'return', name:'Return the day'},
    {id:'stagger', name:'Stagger and return'}
  ];
  const DEFAULTS = {seed:1, weeks:20, callRate:0.28, unavailable:0.05, willing:0.8,
    yield:1.75, leanRate:0.2, leanYield:0.6, cap:12, opening:6, rot:0.01};
  function normalize(input) {
    const p = Object.assign({}, DEFAULTS, input || {});
    function num(k,lo,hi,whole=false) {
      const v = p[k] == null || (typeof p[k] === 'string' && p[k].trim() === '') || !Number.isFinite(Number(p[k])) ? DEFAULTS[k] : Number(p[k]);
      p[k] = Math.max(lo,Math.min(hi,whole ? Math.round(v) : v));
    }
    num('seed',0,MAX_SEED,true); num('weeks',1,104,true);
    ['callRate','unavailable','willing','leanRate','leanYield','rot'].forEach(k=>num(k,0,1));
    num('yield',0,5); num('cap',0,100); num('opening',0,p.cap);
    return p;
  }
  const FIELDS = ['asked','served','missed','ordinary','care','rest','unable','scheduled','scheduledRest',
    'scheduledInterrupted','scheduledUnable','makeupAttempt','makeupInterrupted','returned','open','together',
    'interruptionSpread','short','grown','eaten','rotted','spilt','left'];
  function events(p,d) {
    return {
      calls:Number(keyed(p.seed,d,8100)<p.callRate)+Number(keyed(p.seed,d,8101)<p.callRate),
      able:Array.from({length:PEOPLE},(_,i)=>keyed(p.seed,d,8110+i)>=p.unavailable),
      willing:Array.from({length:PEOPLE},(_,i)=>keyed(p.seed,d,8120+i)<p.willing),
      yield:p.yield*(keyed(p.seed,d,8130)<p.leanRate?p.leanYield:1)
    };
  }
  function run(input, id, trace=false) {
    const p=normalize(input);
    if (!WAYS.some(w=>w.id===id)) throw new Error('unknown way: '+id);
    const r=Object.fromEntries(FIELDS.map(k=>[k,0]));
    r.people=Array.from({length:PEOPLE},()=>({interrupted:0,returned:0,rest:0,open:0,care:0}));
    r.log=[];
    const due=Array.from({length:PEOPLE},()=>[]);
    let barn=p.opening;
    for(let d=0;d<p.weeks*7;d++){
      const e=events(p,d), week=Math.floor(d/7), day=d%7;
      const rank=Array.from({length:PEOPLE},(_,i)=>(i+week)%PEOPLE);
      const scheduled=rank.filter(i=>day===(id==='stagger'?4+i:6));
      // Choose one compensatory day before observing today's urgent calls.
      // The oldest available claim goes first; a scheduled day cannot repay it.
      const pending=rank.filter(i=>e.able[i]&&!scheduled.includes(i)&&due[i].length)
        .sort((a,b)=>due[a][0]-due[b][0]);
      const makeup=(id==='return'||id==='stagger')&&pending.length?pending[0]:-1;
      const planned=scheduled.concat(makeup===-1?[]:[makeup]);
      const order=id==='fixed'&&day===6?[0,1,2]:rank;
      const ordinary=order.filter(i=>e.able[i]&&!planned.includes(i));
      const standby=order.filter(i=>e.able[i]&&planned.includes(i));
      const candidates=ordinary.concat(id==='uninterrupted'?[]:standby).filter(i=>e.willing[i]);
      const carers=candidates.slice(0,e.calls);
      const acts=Array.from({length:PEOPLE},(_,i)=>!e.able[i]?'unable':carers.includes(i)?'care':planned.includes(i)?'rest':'ordinary');
      r.asked+=e.calls; r.served+=carers.length; r.missed+=e.calls-carers.length;
      r.scheduled+=scheduled.length;
      if(makeup!==-1) r.makeupAttempt++;
      for(let i=0;i<PEOPLE;i++){
        const a=acts[i]; r[a]++;
        if(a==='rest')r.people[i].rest++;
        if(a==='care')r.people[i].care++;
        if(scheduled.includes(i)){
          if(a==='rest')r.scheduledRest++;
          else if(a==='unable')r.scheduledUnable++;
          else {r.scheduledInterrupted++;r.people[i].interrupted++;due[i].push(d);}
        }
        if(i===makeup){
          if(a==='rest'){due[i].shift();r.returned++;r.people[i].returned++;}
          else r.makeupInterrupted++;
        }
      }
      if(acts.every(a=>a==='rest'))r.together++;
      const rotted=barn*p.rot; barn-=rotted;
      const grown=acts.filter(a=>a==='ordinary').length*e.yield;
      barn+=grown;const eaten=Math.min(PEOPLE,barn);barn-=eaten;
      const spilt=Math.max(0,barn-p.cap);barn-=spilt;
      r.rotted+=rotted;r.grown+=grown;r.eaten+=eaten;r.short+=PEOPLE-eaten;r.spilt+=spilt;
      if(trace)r.log.push({day:d+1,calls:e.calls,able:e.able,willing:e.willing,scheduled,makeup,acts,
        missed:e.calls-carers.length,open:due.map(x=>x.length),grown,eaten,rotted,spilt,barn});
    }
    r.left=barn;
    r.people.forEach((x,i)=>x.open=due[i].length);
    r.open=r.people.reduce((s,x)=>s+x.open,0);
    r.interruptionSpread=Math.max(...r.people.map(x=>x.interrupted))-Math.min(...r.people.map(x=>x.interrupted));
    return r;
  }
  function batch(input={},count=1000,offset=0){
    const p=normalize(input);
    if(!Number.isSafeInteger(count)||count<1||count>10000||!Number.isSafeInteger(offset)||offset<0||p.seed+offset+count-1>MAX_SEED)
      throw new RangeError('invalid ensemble or seed range');
    return WAYS.map(w=>{
      const mean=Object.fromEntries(FIELDS.map(k=>[k,0]));
      for(let n=0;n<count;n++){const r=run({...p,seed:p.seed+offset+n},w.id); for(const k of FIELDS)mean[k]+=r[k];}
      for(const k of FIELDS)mean[k]/=count;return {id:w.id,...mean};
    });
  }
  return {WAYS,DEFAULTS,FIELDS,MAX_SEED,normalize,events,run,batch};
}));
