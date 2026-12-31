'use strict';
const assert=require('assert'), M=require('./model');
let passed=0;
function check(name, f){f();passed++;console.log('  ok '+name);}
function near(a,b,e=1e-9){assert.ok(Math.abs(a-b)<=e,a+' != '+b);}
function sum(a){return a.reduce((x,y)=>x+y,0);}
function complete(a,n){assert.strictEqual(a.complete,n);near(a.missed,0);}

check('canonical thresholds and shared initial field',()=>{
  near(M.FLOOR,11/26);near(M.DEFAULTS.fallowRate,.012);near(M.DEFAULTS.transfer,.024);
  const c=M.normalize({seed:41}), a=M.starts(c);
  assert.notStrictEqual(a[0],a[1]);assert.deepStrictEqual(a,M.starts(c));
  assert.notDeepStrictEqual(a,M.starts(M.normalize({seed:42})));
  for(const m of M.MODES)assert.deepStrictEqual(M.run(m,c,false).initial,a);
});

check('one charge, one care occasion per tick, fully funded store ledger',()=>{
  for(const preset of Object.values(M.PRESETS)) for(const m of M.MODES) for(let seed=41;seed<61;seed++){
    const r=M.run(m,{...preset,seed},true), p=r.config;
    assert.strictEqual(r.served+r.missed,p.ticks);
    assert.strictEqual(sum(r.serviceBy),r.served);
    near(sum(r.carePaid),r.serviceCost,1e-8);near(r.served*p.cost,r.serviceCost,1e-8);
    near(sum(r.movePaid),r.travelCost,1e-8);near(r.moves*p.transfer,r.travelCost,1e-8);
    near(r.budgetError,0,1e-8);
    let offered=0, missed=0, travel=0, gap=0, maxGap=0;
    for(const z of r.series){
      assert.ok(z.accountable>=0&&z.accountable<p.shores);
      if(z.transit){
        assert.strictEqual(z.location,-1);assert.strictEqual(z.accountable,z.transit.from);
        assert.ok(z.transit.due>z.tick);travel++;
      }else{assert.strictEqual(z.location,z.accountable);}
      assert.ok(z.stores.every(q=>q>=0&&q<=M.MAX));
      if(z.payer<0){missed++;gap++;maxGap=Math.max(maxGap,gap);}
      else{assert.ok(z.payer<p.shores);offered++;gap=0;}
      assert.strictEqual(z.served,offered);assert.strictEqual(z.missed,missed);
      if(m==='keeper'||m==='relay')assert.ok(z.payer===-1||z.payer===z.accountable);
      if(m==='guarded')assert.ok(z.payer===-1||z.payer<p.willing);
    }
    assert.strictEqual(travel,r.travelTicks);assert.strictEqual(maxGap,r.maxGap);
    assert.strictEqual(r.series.at(-1).location,r.location);
    if(m!=='relay'){assert.strictEqual(r.moves,0);assert.ok(r.series.every(z=>z.location===0));}
  }
});

check('handover changes care only after arrival; failure does not vanish',()=>{
  const r=M.run('relay',{ticks:8,lease:3,lag:2,cost:.001,transfer:.024},true);
  assert.strictEqual(r.series[2].location,0);
  assert.strictEqual(r.series[3].location,-1);assert.strictEqual(r.series[3].payer,0);
  assert.strictEqual(r.series[4].location,-1);assert.strictEqual(r.series[4].payer,0);
  assert.strictEqual(r.series[5].location,1);assert.strictEqual(r.series[5].payer,1);
  const poor=M.run('relay',{ticks:8,lease:3,lag:2,start:0,spread:0,fallow:0,cost:.008},true);
  assert.strictEqual(poor.moves,0);assert.strictEqual(poor.failedMoves,2);
  assert.strictEqual(poor.location,0);assert.strictEqual(poor.missed,8);
});

check('guarded is local reserve and static opt-in; missed service is not settled later',()=>{
  const p={ticks:60,start:.34,spread:0,seed:41,cost:.008};
  const r=M.run('guarded',p,true);
  assert.ok(r.series[0].payer===-1);assert.ok(r.served>0&&r.missed>0);
  assert.ok(r.series.slice(1).every((z,i)=>z.missed>=r.series[i].missed));
  const zero=M.run('guarded',{...p,willing:0},true);
  assert.strictEqual(zero.missed,60);assert.strictEqual(zero.location,0);assert.strictEqual(zero.maxGap,60);
  const s=M.run('guarded',{start:.55,seed:41},true);
  assert.ok(s.series.every(z=>z.stores.every(q=>q>=s.config.reserve-1e-10)));
  const low=M.run('guarded',{...p,fallow:0,lastFallow:0},true);
  assert.strictEqual(low.served,0);assert.strictEqual(low.location,0);
});

check('free relay and rota share nominal payer and trajectory across presets',()=>{
  for(const preset of Object.values(M.PRESETS))for(let seed=41;seed<51;seed++){
    const a=M.run('relay',{...preset,seed,transfer:0},true), b=M.run('rota',{...preset,seed,transfer:0},true);
    assert.deepStrictEqual(a.final,b.final);
    for(let i=0;i<a.series.length;i++){
      const z=a.series[i], y=b.series[i];assert.deepStrictEqual(z.stores,y.stores);
      assert.strictEqual(z.payer,y.payer);assert.strictEqual(z.missed,y.missed);
    }
  }
});

check('bound uses stationary reserve funding, not initial stock',()=>{
  const p=M.normalize({});
  near(p.shores*p.fallowRate*(p.fallow-p.reserve),.00945,.000003);
  assert.ok(p.cost<p.shores*p.fallowRate*(p.fallow-p.reserve));
  assert.ok(M.PRESETS.heavy.cost>p.shores*p.fallowRate*(p.fallow-p.reserve));
});

check('stocked headline, 1000 fields',()=>{
  const a=M.batch({},1000).modes;
  near(a.keeper.missed,30.094);assert.strictEqual(a.keeper.near50,1000);
  complete(a.relay,1000);complete(a.rota,1000);complete(a.guarded,1000);
  assert.strictEqual(a.relay.allReady50,0);assert.strictEqual(a.rota.allReady50,0);
  assert.strictEqual(a.guarded.allReady50,1000);
  near(a.relay.minTail,.3963,.00005);near(a.rota.minTail,.4221,.00005);
  near(a.relay.travelCost,.576);near(a.rota.travelCost,0);
  near(a.guarded.alternate,365.017);near(a.guarded.belowReserveTicks,0);
});

check('finer rota competes with guarded, 1000 fields',()=>{
  const a=M.batch(M.PRESETS.fine,1000).modes;
  complete(a.rota,1000);complete(a.guarded,1000);
  assert.strictEqual(a.rota.allReady50,1000);assert.strictEqual(a.guarded.allReady50,1000);
  near(a.rota.minTail,a.guarded.minTail);near(a.guarded.alternate,0);
});

check('thin, heavier need and absent supporters: intact ring does not imply care',()=>{
  const a=M.batch(M.PRESETS.thin,1000).modes, b=M.batch(M.PRESETS.heavy,1000).modes,
        c=M.batch(M.PRESETS.none,1000).modes;
  complete(a.rota,1000);near(a.guarded.missed,29.887);
  near(b.guarded.missed,188.192);assert.strictEqual(b.guarded.allReady50,1000);
  complete(b.rota,1000);assert.strictEqual(b.rota.drained50,1000);
  near(c.guarded.missed,600,1e-8);assert.strictEqual(c.guarded.allReady50,1000);assert.strictEqual(c.guarded.complete,0);
});

check('weak last shore: a guard does not manufacture capacity',()=>{
  const a=M.batch(M.PRESETS.weak,1000).modes;
  near(a.rota.missed,25.559);near(a.guarded.missed,63.153);
  assert.strictEqual(a.rota.near50,1000);assert.strictEqual(a.guarded.near50,0);
  assert.strictEqual(a.rota.drained50,1000);assert.strictEqual(a.guarded.drained50,1000);
});

if(process.env.CUSTODY_ROBUST==='1'){
  for(const seed of [41,1041,2041,3041,4041,5041,10001,50001])check('fresh stocked and heavy blocks '+seed,()=>{
    const a=M.batch({seed},1000).modes, b=M.batch({...M.PRESETS.heavy,seed},1000).modes;
    assert.strictEqual(a.keeper.near50,1000);complete(a.relay,1000);complete(a.rota,1000);complete(a.guarded,1000);
    assert.strictEqual(a.rota.allReady50,0);assert.strictEqual(a.guarded.allReady50,1000);
    assert.ok(b.guarded.missed>=187.7&&b.guarded.missed<=188.2);assert.strictEqual(b.guarded.allReady50,1000);
    complete(b.rota,1000);assert.strictEqual(b.rota.drained50,1000);
  });
  check('10,000 stocked fields',()=>{
    const a=M.batch({},10000).modes;
    assert.strictEqual(a.keeper.near50,10000);near(a.keeper.missed,30.0942,1e-6);
    complete(a.relay,10000);complete(a.rota,10000);complete(a.guarded,10000);
    assert.strictEqual(a.rota.allReady50,0);assert.strictEqual(a.guarded.allReady50,10000);
  });
  check('10,000 thin fields',()=>{
    const a=M.batch(M.PRESETS.thin,10000).modes;
    complete(a.rota,10000);near(a.guarded.missed,29.2885,1e-6);assert.strictEqual(a.guarded.allReady50,10000);
  });
  check('10,000 heavy fields',()=>{
    const a=M.batch(M.PRESETS.heavy,10000).modes;
    complete(a.rota,10000);near(a.guarded.missed,187.9519,1e-6);
    assert.strictEqual(a.rota.drained50,10000);assert.strictEqual(a.guarded.allReady50,10000);
  });
  check('10,000 fine rota fields',()=>{
    const a=M.batch(M.PRESETS.fine,10000).modes;
    complete(a.rota,10000);complete(a.guarded,10000);
    assert.strictEqual(a.rota.allReady50,10000);assert.strictEqual(a.guarded.allReady50,10000);
  });
  check('10,000 weak-last-shore fields',()=>{
    const a=M.batch(M.PRESETS.weak,10000).modes;
    near(a.rota.missed,25.5448,1e-6);near(a.guarded.missed,63.0719,1e-6);
    assert.strictEqual(a.rota.near50,10000);assert.strictEqual(a.guarded.near50,0);
    assert.strictEqual(a.guarded.drained50,10000);
  });
}
console.log('bench/custody: '+passed+' checks passed'+(process.env.CUSTODY_ROBUST==='1'?' (robust)':'')+'.');
