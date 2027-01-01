/* The key bench. A gift is not a vote over another's bread.
   Same harvests, need, spoilage and private barns as Storehouse.
   Consent and private reserve caps are stipulated, not inferred from gain.
   Common, Members and Keeper receive identical gifts; only the key differs. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('../storehouse/model.js'));
  else root.KeyModel = make(root.StorehouseModel);
}(typeof self !== 'undefined' ? self : this, function (S) {
  'use strict';
  const H=S.HOMES,Y=S.YEARS,N=S.NEED, RUNS=1000, MAX_SEED=0x7ffffff, EPS=1e-6;
  const MODES=['alone','required','open','common','members','keeper'];
  const LABELS={alone:'Alone',required:'Required store',open:'Voluntary',common:'Private reserve',members:'Members only',keeper:'Keeper first'};
  const DEFAULTS={...S.DEFAULTS,join:0.75,reserve:10,keeper:H-1};
  const PRESETS={
    mixed:{}, all:{join:1,reserve:0}, nobody:{join:0},
    local:{all:0}, famine:{own:0}, rots:{rots:0.5},
    keep:{reserve:20}, sparse:{join:0.25}
  };
  const FIELDS=['harvest','short','shortLean','halfYears','worst','homesWorse','worseBy','signed','laid','drawn','rotted','left',
    'outsiderShort','outsiders','outsiderDrawn','lockedWhileShort','priorityExtra','keeperDrawn','keeperShort'];
  const sum=a=>a.reduce((t,v)=>t+v,0);
  function normalize(raw={}) {
    const p=S.normalize({...raw,way:'store'});
    const n=(k,lo,hi,whole=false)=>{
      const v=raw[k], x=v===undefined||v===null||v===''||!Number.isFinite(Number(v))?DEFAULTS[k]:Number(v);
      const c=Math.min(hi,Math.max(lo,x));return whole?Math.round(c):c;
    };
    return {...p,join:n('join',0,1),reserve:n('reserve',0,30),keeper:n('keeper',0,H-1,true)};
  }
  function village(raw={},custom={}) {
    const p=normalize(raw);
    // A one-time standing opt-in, independent of future harvests, and a private
    // retained-barn target. Neither is a utility-optimizing consent oracle.
    if((custom.signed && custom.signed.length!==H)||(custom.reserves && custom.reserves.length!==H))throw new Error("invalid household arrays");
    const signed=Array.from({length:H},(_,h)=>custom.signed?!!custom.signed[h]:S.Quiet.keyed(p.seed,h,3100)<p.join);
    const reserves=Array.from({length:H},(_,h)=>custom.reserves?Math.max(0,Number(custom.reserves[h])):p.reserve*S.Quiet.keyed(p.seed,h,3101));
    const harvests=custom.harvests||S.harvests(p);
    if(signed.length!==H||reserves.some(v=>!Number.isFinite(v))||harvests.length!==Y||
       harvests.some(r=>!Array.isArray(r.got)||r.got.length!==H||r.got.some(v=>!Number.isFinite(v)||v<0)))throw new Error('invalid village');
    return {p,signed,reserves,harvests};
  }
  // The three key rules receive only verified outstanding need, public
  // membership and available stock; no private reason or reserve target.
  function allocate(mode,lack,stock,signed,keeper) {
    if(!MODES.includes(mode))throw new Error('unknown mode: '+mode);
    if(mode==='members')return S.level(lack.map((v,h)=>signed[h]?v:0),stock);
    if(mode==='keeper'){
      const give=lack.map(()=>0), first=Math.min(stock,lack[keeper]);
      give[keeper]=first;
      const remaining=lack.map((n,h)=>h===keeper?Math.max(0,n-first):n);
      const rest=S.level(remaining,Math.max(0,stock-first));
      return give.map((x,h)=>x+rest[h]);
    }
    return S.level(lack,stock);
  }
  function play(mode,v,trace=false) {
    if(!MODES.includes(mode))throw new Error('unknown mode: '+mode);
    const {p,signed,reserves,harvests}=v;
    const barn=Array(H).fill(0), homes=Array.from({length:H},()=>({short:0,gave:0,got:0,years:[]}));
    let store=0;
    const r={mode,homes,log:[]};
    for(const f of FIELDS)r[f]=0;
    r.signed=signed.filter(Boolean).length;r.outsiders=H-r.signed;
    for(let y=0;y<Y;y++){
      const row=harvests[y], over=row.got.map(g=>Math.max(0,g-N)), lack=row.got.map(g=>Math.max(0,N-g));
      const put=over.map((o,h)=>{
        if(mode==='alone'||(mode!=='required'&&!signed[h]))return 0;
        const reserve=mode==='required'||mode==='open'?0:reserves[h];
        return Math.min(o,p.part*row.got[h],Math.max(0,barn[h]+o-reserve));
      });
      for(let h=0;h<H;h++){
        over[h]-=put[h];homes[h].gave+=put[h];
        const own=Math.min(barn[h],lack[h]);barn[h]-=own;lack[h]-=own;
      }
      const laid=sum(put);store+=laid; const available=store;
      const fair=S.level(lack,store), give=allocate(mode,lack,store,signed,p.keeper);
      const drawn=sum(give);store=Math.max(0,store-drawn);
      if(mode==='keeper')r.priorityExtra+=Math.max(0,give[p.keeper]-fair[p.keeper]);
      r.lockedWhileShort+=Math.min(store,sum(lack.map((v,h)=>Math.max(0,v-give[h]))));
      let rot=store*p.rots;store-=rot;
      for(let h=0;h<H;h++){
        homes[h].got+=give[h];barn[h]+=over[h];const waste=barn[h]*p.rots;barn[h]-=waste;rot+=waste;
        const s=lack[h]-give[h]>EPS?lack[h]-give[h]:0;
        homes[h].years.push(s);homes[h].short+=s;r.short+=s;
        if(row.lean)r.shortLean+=s;if(s>N/2)r.halfYears++;
        if(!signed[h]){r.outsiderShort+=s;r.outsiderDrawn+=give[h];}
        if(h===p.keeper){r.keeperShort+=s;r.keeperDrawn+=give[h];}
      }
      r.harvest+=sum(row.got);r.laid+=laid;r.drawn+=drawn;r.rotted+=rot;
      if(trace)r.log.push({year:y+1,lean:row.lean,harvest:row.got.slice(),put,lack: lack.slice(),give,available,store,barn:barn.slice(),short:homes.map(h=>h.years[y])});
    }
    r.left=store+sum(barn);r.worst=Math.max(...homes.map(h=>h.short));
    return r;
  }
  function runAll(raw={},trace=false,custom={}) {
    const v=village(raw,custom),modes={};
    for(const m of MODES)modes[m]=play(m,v,trace);
    for(const m of MODES)for(let h=0;h<H;h++){
      const delta=modes[m].homes[h].short-modes.alone.homes[h].short;
      if(delta>EPS){modes[m].homesWorse++;modes[m].worseBy+=delta;}
    }
    return {village:v,modes};
  }
  function batch(raw={},count=RUNS,from) {
    const p=normalize(raw), n=Math.floor(Number(count)), start=from===undefined?p.seed:Number(from);
    if(!Number.isSafeInteger(n)||n<1||n>10000||!Number.isSafeInteger(start)||start<0||start+n-1>MAX_SEED)throw new Error('invalid seed range or count');
    const modes={};for(const m of MODES){modes[m]={mode:m};for(const f of FIELDS)modes[m][f]=0;}
    for(let i=0;i<n;i++){
      const a=runAll({...p,seed:start+i}).modes;
      for(const m of MODES)for(const f of FIELDS)modes[m][f]+=a[m][f];
    }
    return {count:n,from:start,config:p,modes};
  }
  return {H,Y,N,RUNS,MAX_SEED,MODES,LABELS,DEFAULTS,PRESETS,FIELDS,normalize,village,allocate,runAll,batch};
}));
