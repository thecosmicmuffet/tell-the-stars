'use strict';
const assert=require('node:assert/strict');
const M=require('./model.js');
const H=require('../heard/model.js');
let checks=0;
function check(name,fn) {try {fn();checks++;console.log('ok - '+name);}catch(e){console.error('FAIL - '+name);throw e;}}
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);
const sum=(r,k)=>r.A[k]+r.B[k];
const picked=(r,ks)=>ks.map(k=>r[k]);

check('receiver floor, default timeout follows lag, infinite forecast is not an invented date',()=>{
  const {p,floor}=M.run({});
  near(floor,11/26);assert.equal(p.timeout,12);
  assert.equal(M.normalize({lag:9}).timeout,20);
  assert.equal(M.forecast(.2,floor,.4,p),Infinity);
  assert.throws(()=>M.run({world:'other'}));
});
check('free funded push shares Heard once trajectories on 48 seeds and both loss regimes',()=>{
  for(let seed=1;seed<=48;seed++)for(const outage of [0,24]){
    const p={seed,outage,draw:0,noPrice:0,world:'push'};
    const a=M.run(p,true), b=H.run({...p,say:'once',rest:'open'},true);
    assert.deepEqual(a.seriesA,b.seriesA);assert.deepEqual(a.seriesB,b.seriesB);
  }
});
check('gifts, requests, replies and fees reconcile across varied fields',()=>{
  for(const world of M.WORLDS)for(const lost of [0,.5,1])for(const outage of [0,24])
    for(let seed=1;seed<=32;seed++){
      const r=M.run({world,lost,outage,seed,answerB:seed%3!==0,timeout:seed%2?12:6},true);
      const {A,B,p}=r;
      assert.equal(sum(r,'gave'),sum(r,'rooted')+sum(r,'rotted')+r.cargoInFlight);
      assert.equal(sum(r,'requestSent'),r.queries.length);
      assert.equal(sum(r,'replySent'),r.queries.filter(q=>['arrived','lost','inflight'].includes(q.reply)).length);
      assert.equal(sum(r,'replyArrived'),r.queries.filter(q=>q.reply==='arrived').length);
      assert.equal(sum(r,'timeouts'),r.queries.filter(q=>q.timedOut).length);
      near(sum(r,'requestPaid'),r.queries.length*p.requestPrice);
      near(sum(r,'answerPaid'),(world==='posted'?r.queries.length:sum(r,'replySent'))*p.answerPrice);
      near(sum(r,'lostReplyPaid'),r.queries.filter(q=>q.reply==='lost').length*p.answerPrice);
      near(sum(r,'unusedPostPaid'),world==='posted'?r.queries.filter(q=>q.request==='lost'||q.reply==='declined').length*p.answerPrice:0);
      near(sum(r,'cargoPaid'),sum(r,'gave')*p.mass*p.draw);
      near(sum(r,'noPaid'),sum(r,'pushSent')*p.noPrice);
      const remainingPush=sum(r,'pushSent')-sum(r,'pushArrived')-sum(r,'pushLost');
      assert.equal(r.wordsInFlight,remainingPush+r.queries.filter(q=>q.request==='inflight'||q.reply==='inflight').length);
      for(const q of r.queries) {
        if(q.request!=='arrived')assert.equal(q.reply,'none');
        if(q.reply==='arrived')assert.equal(q.arrived,q.snapshot.asOf+p.lag);
        if(q.snapshot)assert.equal(q.snapshot.asOf,q.at+p.lag);
      }
      for(const s of [A,B]) {
        assert.ok(s.q>=0&&s.q<=p.max);
        assert.equal(s.gaveAfterEmpty+s.gaveAfterExpired+s.gaveAfterLive,
          world==='wait'||world==='posted'?s.gave:0);
        const tail=r['series'+s.id].slice(-50);
        near(s.tail,tail.reduce((a,b)=>a+b,0)/tail.length);
        assert.equal(s.noes,s.pushSent+s.unfundedNo);
        assert.ok(s.lostReplyPaid+s.unusedPostPaid<=s.answerPaid+1e-8);
        const own=r.events.filter(e=>e.who===s.id&&e.kind==='authored');
        assert.equal(s.noes,own.length);
        for(let j=1;j<own.length;j++)assert.ok(own[j].tick>=own[j-1].until);
        const records=r.events.filter(e=>e.who===s.id&&e.kind==='record');
        for(let j=1;j<records.length;j++) {
          assert.ok(records[j].version>=records[j-1].version);
          assert.ok(records[j].until>=records[j-1].until);
        }
      }
      for(const e of r.events) if(e.kind==='gift') {
        assert.ok(e.tick>=e.heardUntil);
        if(world==='wait'||world==='posted') {
          assert.ok(e.tick<e.freshUntil);
          assert.ok(['Empty','Expired','Live'].includes(e.freshKind));
          const records=r.events.filter(x=>x.who===e.who&&x.kind==='record'&&x.tick<=e.tick);
          const last=records[records.length-1];
          assert.equal(e.freshKind,last.freshKind);assert.equal(e.freshUntil,last.freshUntil);
        }
      }
    }
});
const one={world:'wait',everyB:0,queryB:false,lost:0,startA:.7,startB:.7,ticks:12,lag:5,freshness:24};
check('request at 1, snapshot at 6, receipt at 11, deadline equality wins over timeout',()=>{
  const r=M.run({...one,timeout:10},true), q=r.queries[0];
  assert.equal(q.at,1);assert.equal(q.snapshot.asOf,6);assert.equal(q.arrived,11);
  assert.equal(q.timedOut,false);assert.equal(r.A.freshUntil,30);
  assert.equal(q.snapshot.version,0);assert.equal(r.A.gaveAfterEmpty,1);assert.equal(r.A.heardUntil,0);
  assert.deepEqual(r.events.filter(e=>e.kind==='gift').map(e=>e.tick),[12]);
  near(r.A.requestPaid,.006);near(r.B.answerPaid,.004);near(r.A.answerPaid,0);
});
check('expiry is measured from snapshot, not delivery; no fresh window at all',()=>{
  const r=M.run({...one,ticks:60,freshness:5});
  assert.ok(r.A.requestSent>0);assert.ok(r.B.replyArrived>0);assert.equal(r.A.gave,0);
});
check('late response may inform but does not undo a timeout or settle another question',()=>{
  const r=M.run({...one,timeout:2,queryEvery:3,ticks:16});
  assert.equal(r.queries[0].timedOut,true);assert.equal(r.queries[0].arrived,11);
  assert.ok(r.A.late>0);assert.ok(r.A.timeouts>0);
  assert.equal(r.queries[1].at,4);assert.equal(r.queries[1].timedOut,true);
});
check('a zero-lag answer is received before the first gift; posted payer changes, not jurisdiction',()=>{
  const a=M.run({...one,ticks:6,lag:0}),b=M.run({...one,ticks:6,lag:0,world:'posted'});
  assert.equal(a.queries[0].arrived,1);assert.equal(a.A.gave,1);assert.equal(b.A.gave,1);
  near(a.B.answerPaid,.004);near(b.B.answerPaid,0);near(b.A.answerPaid,.004);
  assert.deepEqual(a.queries[0].snapshot,b.queries[0].snapshot);
});
check('a recipient may not answer even a prepaid query',()=>{
  const r=M.run({...one,world:'posted',answerB:false,ticks:40});
  assert.ok(r.B.declined>0);assert.equal(r.B.replySent,0);assert.equal(r.A.gave,0);
  near(r.B.answerPaid,0);assert.ok(r.A.unusedPostPaid>0);
});
check('unfunded answer is distinct from refusal; posted answer can be funded without recipient debit',()=>{
  const p={...one,startB:0,fallowB:0,ticks:12};
  const a=M.run(p),b=M.run({...p,world:'posted'});
  assert.equal(a.B.unfundedReply,1);assert.equal(a.A.gave,0);
  assert.equal(b.B.replySent,1);assert.equal(b.A.gave,1);near(b.B.answerPaid,0);
});
check('a lost request incurs no answer at the recipient; no gift merely on timeout',()=>{
  const a=M.run({...one,lost:1,ticks:60}),b=M.run({...one,lost:1,ticks:60,world:'posted'});
  assert.equal(a.B.replySent,0);near(a.B.answerPaid,0);near(b.B.answerPaid,0);
  assert.equal(a.A.gave,0);assert.equal(b.A.gave,0);
  near(b.A.answerPaid,b.A.unusedPostPaid);assert.ok(b.A.answerPaid>0);
});
check('partial funding cannot send a prepaid request or a gift',()=>{
  const r=M.run({...one,startA:.008,fallowA:.008,world:'posted',ticks:60});
  assert.equal(r.A.requestSent,0);assert.equal(r.A.gave,0);assert.ok(r.A.unfundedRequest>0);
  near(r.A.requestPaid,0);near(r.A.answerPaid,0);near(r.A.unusedPostPaid,0);
});
check('a status answer copies an existing dated no without amendment',()=>{
  let found=false;
  for(let seed=1;seed<=50;seed++){
    const r=M.run({seed,world:'ask',lost:.5},true);
    for(const q of r.queries.filter(q=>q.snapshot&&q.snapshot.version>0)){
      const peer=q.from==='A'?'B':'A';
      const author=r.events.find(e=>e.who===peer&&e.kind==='authored'&&e.version===q.snapshot.version);
      assert.ok(author);assert.equal(q.snapshot.until,author.until);
      if(q.snapshot.until>q.snapshot.asOf&&q.reply==='arrived')found=true;
    }
  }
  assert.ok(found);
});
check('query and gift clocks are independent; answering remains a separate switch',()=>{
  const p={world:'wait',seed:41,lost:0,everyA:0};
  const a=M.run(p),b=M.run({...p,queryA:false});
  assert.deepEqual([a.A.gave,a.A.requestSent,a.B.gave,a.B.requestSent],[0,21,47,19]);
  assert.deepEqual([b.A.gave,b.A.requestSent,b.B.gave,b.B.requestSent],[0,0,45,18]);
  assert.ok(b.A.replySent>0);
  const noQuery=M.run({...one,world:'ask',queryA:false});
  assert.equal(noQuery.A.requestSent,0);assert.ok(noQuery.A.gave>0);
});
check('fresh reports do not amend a live no; after expiry they may release the giver’s pause',()=>{
  let expired=0,live=0;
  for(let seed=1;seed<=16;seed++) {
    const r=M.run({world:'wait',seed,lost:0},true);
    for(const e of r.events.filter(e=>e.kind==='gift')) {
      assert.ok(e.tick>=e.heardUntil);assert.ok(e.tick<e.freshUntil);
      const reads=r.queries.filter(q=>q.from===e.who&&q.reply==='arrived'&&q.arrived<=e.tick);
      assert.ok(reads.length);
      const q=reads[reads.length-1];
      if(e.freshKind==='Expired') {
        assert.ok(q.snapshot.version>0&&q.snapshot.until<=q.snapshot.asOf);
        expired++;
      }
      if(e.freshKind==='Live') {
        assert.ok(q.snapshot.until>q.snapshot.asOf&&e.tick>=q.snapshot.until);
        live++;
      }
    }
  }
  assert.ok(expired>0&&live>0);
});
// Headline counts are exact for seeds 1..1000, 600 ticks, two-way defaults.
const keys=['dead','rooted','requests','replies','arrived','timeouts'];
const expected=[
  [{lost:.5},[
    [739,31470,0,0,0,0],[530,41018,60132,25269,12495,46456],
    [27,27882,70198,34878,17254,51613],[31,26968,69719,34695,17183,51195]]],
  [{lost:.5,outage:24},[
    [752,30574,0,0,0,0],[504,39636,56425,17081,16272,39170],
    [64,30869,63919,21868,20963,41858],[63,29968,63343,21675,20813,41429]]],
  [{lost:0},[
    [423,50478,0,0,0,0],[194,62105,29187,28334,27995,681],
    [92,50625,33434,32982,32776,40],[102,50416,33179,32781,32569,0]]],
  [{lost:1},[
    [842,23036,0,0,0,0],[882,19039,100000,0,0,98000],
    [0,0,100000,0,0,98000],[0,0,100000,0,0,98000]]]
];
const results=[];
for(const [p,rows] of expected) check('ensemble '+JSON.stringify(p),()=>{
  const worlds=M.WORLDS.map(world=>M.ensemble({...p,world}));
  results.push(worlds);
  worlds.forEach((r,i)=>assert.deepEqual(picked(r,keys),rows[i]));
});
check('scattered-loss fees and total-loss isolation',()=>{
  const [, ,w,p]=results[0];
  near(w.lostReplyPaid,69.972);near(p.lostReplyPaid,69.444);
  near(p.unusedPostPaid,138.940);
  const a=results[1][2];
  near(a.lostReplyPaid,3.132);
  for(const r of results[3].slice(2)) {assert.equal(r.bothReady,1000);assert.equal(r.tailBothReady,1000);assert.equal(r.rooted,0);}
  near(results[3][3].unusedPostPaid,400);
});
check('nobody talks and a slower gift clock are controls, not query policies',()=>{
  const mute=M.ensemble({world:'push',speak:false});
  assert.equal(mute.dead,840);assert.equal(mute.tailDead,717);assert.equal(mute.requests,0);near(mute.noPaid,0);
  const slow=M.ensemble({world:'push',everyA:24,everyB:24});
  assert.deepEqual(picked(slow,['dead','tailDead','tailDrained','tailBothReady','gave','rooted']),[0,0,185,682,46268,28068]);
  const faster=M.ensemble({world:'push',everyA:18,everyB:18});
  assert.deepEqual(picked(faster,['dead','tailDead','tailDrained','tailBothReady','rooted']),[0,25,283,582,35555]);
  assert.equal(M.ensemble({world:'wait',everyA:24,everyB:24}).rooted,7535);
  const block=M.ensemble({world:'push',everyA:24,everyB:24,outage:24});
  assert.deepEqual(picked(block,['dead','tailDead','rooted']),[0,0,27845]);
  assert.equal(results[0][2].gave,48150);
});
check('final tick and 50-tick means are different, like-for-like with Heard',()=>{
  assert.deepEqual(results[0].map(r=>picked(r,['tailDead','tailDrained','tailBothReady','tailSplit'])),
    [[606,905,79,207],[360,894,91,438],[0,388,381,351],[0,402,349,332]]);
  assert.deepEqual(results[1].map(r=>r.tailDead),[624,330,3,2]);
  let end=0,tail=0;
  for(let seed=1;seed<=1000;seed++) {
    const r=H.run({seed,say:'once',rest:'open',lost:.5});
    end+=+(Math.min(r.A.q,r.B.q)<.05);tail+=+(Math.min(r.A.tail,r.B.tail)<.05);
  }
  assert.deepEqual([end,tail],[522,438]);
});
check('read-source counts expose empty and expired records, including no authorship',()=>{
  const [,,w,p]=results[0];
  assert.deepEqual(picked(w,['gave','gaveAfterEmpty','gaveAfterExpired','gaveAfterLive']),[48150,12707,33384,2059]);
  assert.deepEqual(picked(p,['gave','gaveAfterEmpty','gaveAfterExpired','gaveAfterLive']),[47716,10974,34728,2014]);
  const mute=M.ensemble({world:'wait',speak:false});
  assert.deepEqual(picked(mute,['dead','tailDead','rooted','gave','gaveAfterEmpty','gaveAfterExpired','gaveAfterLive']),
    [102,30,27305,54217,54217,0,0]);
});
check('silent-service preset changes only B answering, not either gift or query clock',()=>{
  const w=M.ensemble({world:'wait',answerB:false}),p=M.ensemble({world:'posted',answerB:false});
  assert.deepEqual(picked(w,['rooted','dead','tailDead']),[17177,4,0]);
  assert.deepEqual(picked(p,['rooted','dead','tailDead']),[16750,3,0]);
});
console.log(checks+' named checks passed');
