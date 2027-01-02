/* The mark bench — a mark may identify a thing; it need not identify its owner. */
(function(root,make){
  if(typeof module==='object' && module.exports) module.exports=make(require('../quiet/model.js'));
  else root.MarkModel=make(root.QuietModel);
}(typeof self!=='undefined'?self:this,function(Quiet){
  'use strict';
  const keyed=Quiet.keyed, MAX_SEED=0x7fffffff;
  const WAYS=[['first','First claim'],['public','Published mark'],['private','Private mark, immediate'],
    ['window','Private mark, wait'],['either','Either evidence, wait'],['both','Both kinds, wait']];
  const DEFAULTS={seed:1,days:10,ownerAppears:.85,rivalAppears:.65,memory:.8,
    rivalMark:.2,ownerRecord:.6,rivalRecord:.03};
  const FIELDS=['correct','wrong','held','ownerArrived','rivalArrived','ownerNoMark',
    'ownerNoMarkCorrect','heldWithOwner','conflict','checks','custodyDays','ownerWait'];
  function normalize(raw={}){
    const p={...DEFAULTS,...raw};
    for(const k of Object.keys(DEFAULTS)){
      const v=p[k]==null||String(p[k]).trim()===''||!Number.isFinite(Number(p[k]))?DEFAULTS[k]:Number(p[k]);
      p[k]=k==='seed'?Math.round(Math.max(0,Math.min(MAX_SEED,v))):
        k==='days'?Math.round(Math.max(1,Math.min(60,v))):Math.max(0,Math.min(1,v));
    }
    return p;
  }
  // Only the evaluator sees owner. The deciding rule receives anonymous arrivals,
  // their submitted mark and prior-record match, not an owner flag.
  function story(raw={}){
    const p=normalize(raw), k=e=>keyed(p.seed,0,e), owner=Number(k(11000)<.5), claims=[];
    if(k(11001)<p.ownerAppears) claims.push({id:owner,day:1+Math.floor(k(11002)*p.days),
      mark:k(11003)<p.memory,record:k(11004)<p.ownerRecord});
    if(k(11005)<p.rivalAppears) claims.push({id:1-owner,day:1+Math.floor(k(11006)*Math.ceil(p.days/2)),
      mark:k(11007)<p.rivalMark,record:k(11008)<p.rivalRecord});
    claims.sort((a,b)=>a.day-b.day||a.id-b.id);
    return {owner,claims};
  }
  // Each candidate can submit exactly one claim. A false match does not imply intent.
  function decide(claims,days,way){
    if(!WAYS.some(x=>x[0]===way))throw Error('unknown way: '+way);
    if(!Number.isInteger(days)||days<1||days>60||!Array.isArray(claims)||claims.length>2||
      claims.some(c=>!c||![0,1].includes(c.id)||!Number.isInteger(c.day)||c.day<1||c.day>days||
        typeof c.mark!=='boolean'||typeof c.record!=='boolean')||
      new Set(claims.map(c=>c.id)).size!==claims.length)throw Error('invalid claims');
    let recipient=null,releaseDay=days,checks=0,qualified=[];
    const log=[];
    for(const c of [...claims].sort((a,b)=>a.day-b.day||a.id-b.id)){
      if(recipient!==null)break;
      let qualifies;
      if(way==='first')qualifies=true;
      else if(way==='public'){checks++;qualifies=true;} // the answer was disclosed
      else if(way==='either'||way==='both'){checks+=2;qualifies=way==='either'?c.mark||c.record:c.mark&&c.record;}
      else {checks++;qualifies=c.mark;}
      log.push({id:c.id,day:c.day,qualifies});
      if(qualifies){
        qualified.push(c.id);
        if(way==='first'||way==='public'||way==='private'){recipient=c.id;releaseDay=c.day;}
      }
    }
    if(['window','either','both'].includes(way)&&qualified.length===1)recipient=qualified[0];
    return {recipient,releaseDay,checks,qualified,log};
  }
  function run(raw={},way='window',given){
    const p=normalize(raw),s=given||story(p),d=decide(s.claims,p.days,way);
    const o=s.claims.find(c=>c.id===s.owner),r=s.claims.find(c=>c.id!==s.owner);
    const correct=Number(d.recipient===s.owner),held=Number(d.recipient===null),wrong=1-correct-held;
    return {correct,wrong,held,ownerArrived:Number(!!o),rivalArrived:Number(!!r),
      ownerNoMark:Number(!!o&&!o.mark),ownerNoMarkCorrect:Number(!!o&&!o.mark&&correct),
      heldWithOwner:Number(held&&!!o),conflict:Number(d.qualified.length>1),checks:d.checks,
      custodyDays:d.releaseDay,ownerWait:o?(correct?d.releaseDay:p.days)-o.day:0,decision:d,story:s};
  }
  function batch(raw={},count=1000,offset=0){
    const p=normalize(raw);
    if(!Number.isSafeInteger(count)||count<1||count>10000||!Number.isSafeInteger(offset)||offset<0||
      p.seed+offset+count-1>MAX_SEED)throw RangeError('invalid ensemble or seed range');
    const out=WAYS.map(([id])=>({id,...Object.fromEntries(FIELDS.map(k=>[k,0]))}));
    for(let n=0;n<count;n++){
      const q={...p,seed:p.seed+offset+n},s=story(q);
      for(const row of out){const r=run(q,row.id,s);for(const k of FIELDS)row[k]+=r[k];}
    }
    return out;
  }
  return {WAYS,DEFAULTS,FIELDS,MAX_SEED,normalize,story,decide,run,batch};
}));
