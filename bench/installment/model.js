/* The installment bench. Return what can be returned; name what remains.
   An admitted wrong has an identified payer; the owner accepts a divisible
   replacement. No new loan, wager, interest, forgiveness or discovery model. */
(function(root,make){
  if(typeof module==='object'&&module.exports)module.exports=make(require('../quiet/model.js'));
  else root.InstallmentModel=make(root.QuietModel);
}(typeof self!=='undefined'?self:this,function(Quiet){
  'use strict';
  const MAX_SEED=0x7fffffff, PRINCIPAL=100, EXTRA=20, keyed=Quiet.keyed;
  const WAYS=[['none','No transfer'],['lump','Whole amount at once'],
    ['principal','Principal at once, then extra'],['parts','Principal first, in parts'],
    ['buffer','Principal first, with buffer'],['extra','Extra first, in parts']];
  const DEFAULTS={seed:1,weeks:52,openingMax:20,incomeMax:12,needMax:6,buffer:10};
  const FIELDS=['opening','income','need','metNeed','needShort','needWeeks','cash',
    'paidPrincipal','paidExtra','pendingPrincipal','pendingExtra','principalWhole','full',
    'partial','unpaid','principalWeeks','paymentWeeks'];
  function normalize(raw={}){
    const p={};
    for(const [k,d] of Object.entries(DEFAULTS)){
      const v=raw[k]==null||String(raw[k]).trim()===''||!Number.isFinite(Number(raw[k]))?d:Number(raw[k]);
      const lo=k==='weeks'?1:k==='needMax'?2:0;
      const hi=k==='seed'?MAX_SEED:k==='weeks'?104:100;
      p[k]=Math.round(Math.min(hi,Math.max(lo,v)));
    }
    return p;
  }
  function story(raw={}){
    const p=normalize(raw);
    return {opening:Math.floor(keyed(p.seed,0,14000)*(p.openingMax+1)),
      weeks:Array.from({length:p.weeks},(_,i)=>({
        income:Math.floor(keyed(p.seed,i+1,14001)*(p.incomeMax+1)),
        need:2+Math.floor(keyed(p.seed,i+1,14002)*(p.needMax-1))
      }))};
  }
  function run(raw={},way='parts',given){
    if(!WAYS.some(x=>x[0]===way))throw Error('unknown way: '+way);
    const p=normalize(raw),s=given||story(p);
    const valid=v=>Number.isInteger(v)&&v>=0&&v<=100;
    if(!s||!valid(s.opening)||!Array.isArray(s.weeks)||s.weeks.length!==p.weeks||
       s.weeks.some(w=>!w||!valid(w.income)||!valid(w.need)))throw Error('invalid story');
    const r=Object.fromEntries(FIELDS.map(k=>[k,0]));
    let wallet=s.opening,principal=PRINCIPAL,extra=EXTRA;
    r.opening=wallet;
    const log=[];
    for(let i=0;i<p.weeks;i++){
      const w=s.weeks[i]; wallet+=w.income; r.income+=w.income; r.need+=w.need;
      const met=Math.min(wallet,w.need);wallet-=met;r.metNeed+=met;
      r.needShort+=w.need-met;if(met<w.need)r.needWeeks++;
      let available=wallet;
      if(way==='none'||(way==='lump'&&wallet<principal+extra)||
        (way==='principal'&&wallet<principal))available=0;
      if(way==='buffer')available=Math.max(0,wallet-p.buffer);
      let pp=0,pe=0;
      if(way==='extra'){
        pe=Math.min(extra,available);pp=Math.min(principal,available-pe);
      }else{
        pp=Math.min(principal,available);pe=Math.min(extra,available-pp);
      }
      wallet-=pp+pe;principal-=pp;extra-=pe;
      r.paidPrincipal+=pp;r.paidExtra+=pe;
      if(pp+pe)r.paymentWeeks++;
      r.principalWeeks+=principal;
      log.push({week:i+1,income:w.income,need:w.need,met,pp,pe,cash:wallet,principal,extra});
    }
    r.cash=wallet;r.pendingPrincipal=principal;r.pendingExtra=extra;
    r.principalWhole=Number(principal===0);r.full=Number(principal+extra===0);
    r.unpaid=Number(principal===PRINCIPAL);
    r.partial=Number(principal>0&&principal<PRINCIPAL);
    return {...r,log};
  }
  function batch(raw={},count=1000,offset=0){
    const p=normalize(raw);
    if(!Number.isSafeInteger(count)||count<1||count>10000||!Number.isSafeInteger(offset)||offset<0||
       p.seed+offset+count-1>MAX_SEED)throw RangeError('invalid ensemble or seed range');
    const out=WAYS.map(([id])=>({id,...Object.fromEntries(FIELDS.map(k=>[k,0]))}));
    for(let i=0;i<count;i++){
      const q={...p,seed:p.seed+offset+i},s=story(q);
      for(const row of out){
        const r=run(q,row.id,s);
        for(const k of FIELDS)row[k]+=r[k];
      }
    }
    return out;
  }
  return {MAX_SEED,PRINCIPAL,EXTRA,WAYS,DEFAULTS,FIELDS,normalize,story,run,batch};
}));
