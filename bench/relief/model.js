/* Relief: a name is an invitation, not a summons.
   Well's household generator; one appointment per household, two visitors,
   relievable capacity, and an independently granted finite provision purse. */
(function(root,make){
  if(typeof module==='object'&&module.exports) module.exports=make(require('../well/model.js'));
  else root.ReliefModel=make(root.WellModel);
}(typeof self!=='undefined'?self:this,function(Well){
  'use strict';
  const SIZE=12, WEEKS=Well.WEEKS, RUNS=1000, MAX_SEED=Math.floor((Well.MAX_SEED-SIZE+1)/SIZE);
  const keyed=Well.Quiet.keyed;
  const DEFAULTS={seed:1,slots:2,preferredA:0.85,rest:0.25,alternate:0.5,portion:0.75,reserve:3};
  const MODES=['unbounded','named','assigned','alternate','bridge'];
  const LABELS={unbounded:'Unbounded reference',named:'Named only',assigned:'Assigned (misuse)',alternate:'Named alternate',bridge:'Alternate + bread'};
  const PRESETS={mixed:{},crowded:{preferredA:1,slots:1,rest:0.4},noAlternate:{alternate:0},noVisitors:{slots:0},thin:{reserve:1},noPortion:{portion:0},free:{slots:12,rest:0}};
  const FIELDS=['potential','unfed','unsaidUnfed','waitingUnfed','otherUnfed','householdsUnfed','visits','preferredVisits','alternateVisits','ungrantedVisits','unservedAppointments','visitWait','reported','regularBread','reserveStart','reserveSent','reserveFed','reserveUnneeded','reserveLeft','reserveDenied','availableSlots','visitorA','visitorB'];
  function normalize(raw={}){
    const r={...DEFAULTS,...raw}, bounded=(k,lo,hi,integer=false)=>{
      const v=r[k]===null||r[k]===''||!Number.isFinite(Number(r[k]))?DEFAULTS[k]:Number(r[k]);
      return Math.max(lo,Math.min(hi,integer?Math.floor(v):v));
    };
    return {seed:bounded('seed',0,MAX_SEED,true),slots:bounded('slots',0,SIZE,true),
      preferredA:bounded('preferredA',0,1),rest:bounded('rest',0,1),alternate:bounded('alternate',0,1),
      portion:bounded('portion',0,1),reserve:bounded('reserve',0,480,true)};
  }
  function buildVillage(raw){
    const p=normalize(raw), k=(t,e)=>keyed(p.seed,t,e);
    const houses=Array.from({length:SIZE},(_,i)=>{
      const s=Well.story({seed:p.seed*SIZE+i});
      return {id:i,due:s.names[0],until:s.until,from:s.from,kind:s.kind,opens:s.opens,
        preferred:k(i,7400)<p.preferredA?0:1,alternate:k(i,7401)<p.alternate,
        portion:k(i,7402)<p.portion,tie:k(i,7403)};
    });
    const capacity=Array.from({length:WEEKS},(_,w)=>[0,1].map(v=>k(w,7410+v)<p.rest?0:p.slots));
    return {houses,capacity};
  }
  // The scheduler receives a filtered queue, published visitor capacity, and
  // remaining bread. No need, kind, reply disposition, or future return crosses.
  function schedule(mode,queue,capacity,reserve){
    if(!MODES.includes(mode))throw new Error('unknown relief mode: '+mode);
    const q=queue.slice().sort((a,b)=>a.due-b.due||a.tie-b.tie||a.id-b.id);
    const free=capacity.slice(), visits=[], served=new Set();
    function assign(h,v){
      if(mode!=='unbounded'&&free[v]<=0)return false;
      if(mode!=='unbounded')free[v]--;
      visits.push({id:h.id,visitor:v,granted:v===h.preferred||h.alternate});
      served.add(h.id);return true;
    }
    for(const h of q)assign(h,h.preferred);
    if(mode==='assigned'||mode==='alternate'||mode==='bridge')
      for(const h of q)if(!served.has(h.id)&&(mode==='assigned'||h.alternate))assign(h,1-h.preferred);
    const pending=q.filter(h=>!served.has(h.id));
    const portions=mode==='bridge'?pending.filter(h=>h.portion).slice(0,reserve).map(h=>h.id):[];
    return {visits,portions,pending:pending.map(h=>h.id),
      reserveDenied:mode==='bridge'?pending.filter(h=>h.portion).length-portions.length:0};
  }
  function blank(){return Object.fromEntries(FIELDS.map(k=>[k,0]));}
  function runVillage(mode,raw={},village,trace=false){
    if(!MODES.includes(mode))throw new Error('unknown relief mode: '+mode);
    const p=normalize(raw), v=village||buildVillage(p), r=blank();
    const states=new Map(v.houses.map(h=>[h.id,{visited:false,reported:false,unfed:false,eligible:false}]));
    let stock=p.reserve; r.reserveStart=stock;
    const log=[];
    for(let w=1;w<WEEKS;w++){
      // Returning to the field is observable; all other absence reasons are private.
      const away=v.houses.filter(h=>w<h.until);
      const queue=away.filter(h=>w>=h.due&&!states.get(h.id).visited).map(h=>{
        states.get(h.id).eligible=true;
        return {id:h.id,due:h.due,tie:h.tie,preferred:h.preferred,alternate:h.alternate,portion:h.portion};
      });
      const cap=v.capacity[w], d=schedule(mode,queue,cap,stock);
      r.availableSlots+=cap[0]+cap[1];r.reserveDenied+=d.reserveDenied;
      const visits=new Map(d.visits.map(a=>[a.id,a])), portions=new Set(d.portions);
      const rows=[];
      for(const h of away){
        const s=states.get(h.id), need=w>=h.from, a=visits.get(h.id);
        let fed=false, action='none';
        if(a){
          s.visited=true;r.visits++;r.visitWait+=w-h.due;
          r[a.visitor===h.preferred?'preferredVisits':'alternateVisits']++;
          r[a.visitor===0?'visitorA':'visitorB']++;
          if(!a.granted)r.ungrantedVisits++;
          // As in Well, changed-need households disclose; initially unspoken
          // need opens only with a trusted guest (both named guests stipulated).
          if(need&&(h.kind==='turned'||(h.kind==='unsaid'&&h.opens&&a.granted))){s.reported=true;r.reported++;}
          action='visit '+(a.visitor===0?'A':'B')+(a.granted?'':' (ungranted)');
        }
        if(s.reported){r.regularBread++;fed=true;action=(action==='none'?'':action+' + ')+'portion from regular supply';}
        if(portions.has(h.id)){stock--;r.reserveSent++;if(need){fed=true;r.reserveFed++;}else r.reserveUnneeded++;action='reserve portion';}
        if(need){
          r.potential++;
          if(!fed){r.unfed++;s.unfed=true;if(h.kind==='unsaid')r.unsaidUnfed++;
            if(w>=h.due&&!s.visited)r.waitingUnfed++;else r.otherUnfed++;}
        }
        if(trace)rows.push({id:h.id,need,fed,action,reported:s.reported,pending:w>=h.due&&!s.visited});
      }
      if(trace)log.push({week:w,capacity:cap.slice(),queue,visits:d.visits,portions:d.portions,stock,rows});
    }
    r.reserveLeft=stock;
    for(const s of states.values()){if(s.unfed)r.householdsUnfed++;if(s.eligible&&!s.visited)r.unservedAppointments++;}
    return trace?{...r,log}:r;
  }
  function runBatch(raw={},count=RUNS,from){
    const p=normalize(raw), first=from===undefined?p.seed:from;
    if(!Number.isInteger(count)||count<0||count>10000||!Number.isInteger(first)||first<0||first>MAX_SEED||(count>0&&first+count-1>MAX_SEED))throw new Error('invalid village seed range or count');
    const out=Object.fromEntries(MODES.map(m=>[m,blank()]));
    for(let i=0;i<count;i++){const q={...p,seed:first+i},v=buildVillage(q);
      for(const m of MODES){const r=runVillage(m,q,v);for(const f of FIELDS)out[m][f]+=r[f];}}
    return {count,first,config:p,modes:out};
  }
  return {SIZE,WEEKS,RUNS,MAX_SEED,DEFAULTS,MODES,LABELS,PRESETS,FIELDS,keyed,normalize,buildVillage,schedule,runVillage,runBatch};
}));
