/**
 * The membrane bench — the model.
 *
 * One engine, shared by index.html in the browser and test.js in Node, so the
 * page and the tests cannot disagree about what the model says. A port of
 * sim.c; test.js checks it against that file's published output.
 *
 * A muscle fibre's sarcolemma with nineteen gates, fifteen solutes, and the
 * water that follows them. Concentrations in mmol/L, volumes in picolitres,
 * potentials in volts, time in seconds. Chloride is not integrated: it is
 * projected onto bulk electroneutrality each step, which is what makes the
 * system well-posed. See README.md for why that took so long to find.
 */
'use strict';

const F=96485, RG=8.314, TK=310.15, RTF=RG*TK/F, VM0=-0.088;
const SP=['Na','K','Cl','HCO3','Glc','Lac','AAn','AAb','Tau','Cr','Urea','Pi','Mg','Ca','X'];
const NS=15, [NA,K,CL,HCO3,GLC,LAC,AAN,AAB,TAU,CR,UREA,PI,MG,CA,X]=[...Array(15).keys()];
const Z=[1,1,-1,-1,0,-1,0,0,0,0,0,-1.8,2,2,0];
const ci0=[15,140,3.887,10,.20,1.5,4.0,.90,15,20,5,8,2.5,1e-4,0];
const ce0=[140,4.2,105,24,5.0,1.0,2.0,.45,.06,.05,5,1.1,.55,1.2,0];
const G=['NKA','NaL','KL','KATP','CLC','NKCC','KCC','NHE','NBC','AE','GLUT','SNAT','LAT','TAUT','CRT','MCT','PIT','UT','PMCA'];
const GN=['Na⁺/K⁺-ATPase','Na⁺ leak','K⁺ leak','K-ATP','ClC-1','NKCC1','KCC','NHE1','NBCe1','AE1/2','GLUT4','SNAT2','LAT1','TauT','CreaT','MCT1','PiT','UT-B','PMCA'];
const SEC=[5,6,7,8,9,11,12,13,14,15,16,3];
const P={aPerL:80,Lp:1.4e-13,ins:.12,Vi0:20,gNa:.0098,gK:.33,gKatp:.058,gCl:3,vNKA:6.3e-5,
  lNKCC:2.2e-6,lKCC:4e-7,lNHE:1e-6,lNBC:4e-8,lAE:7e-7,pGLUT:4.5e-5,lSNAT:3e-7,pLAT:3e-4,
  lTAUT:1.4e-8,lCRT:1.6e-8,lMCT:1.2e-6,lPIT:7e-8,pUT:2e-5,vPMCA:1.2e-8,
  on:Object.fromEntries(G.map(g=>[g,1])),sink:new Array(NS).fill(0)};
const TAU_NA=2*3600,TAU_K=.8*3600,INSP=.6,SNINS=3,GSYS=1800,KOTH=6e-3,NAOTH=1e-4;
const TAU_R=[0,0,0,600,420,600,14400,14400,28800,28800,1800,900,14400,60,0];
const TAU_E=[TAU_NA,TAU_K,TAU_NA,21600,9000,7200,9000,9000,3600,3600,1800,1800,3600,600,0];
let zX=-2.05;

function fresh(){
  const s={ni:new Array(NS),ne:new Array(NS),Vi:20,Ve:14,pHi:7,pHe:7.4,atp:0,vm:VM0};
  for(let i=0;i<NS;i++){s.ni[i]=ci0[i]*s.Vi;s.ne[i]=ce0[i]*s.Ve;}
  let oE=.8,oI=0; for(let i=0;i<NS;i++){oE+=ce0[i];oI+=ci0[i];}
  const cX=Math.max(1,oE-oI); s.ni[X]=cX*s.Vi;
  let q=0; for(let i=0;i<NS;i++) if(i!==X) q+=Z[i]*ci0[i];
  zX=-q/cX; Z[X]=zX; return s;
}
function flux(s,p,Vm,out){
  const ci=new Array(NS),ce=new Array(NS);
  for(let i=0;i<NS;i++){ci[i]=Math.max(1e-9,s.ni[i]/s.Vi);ce[i]=Math.max(1e-9,s.ne[i]/s.Ve);}
  const A=p.aPerL*s.Vi, J=out.J; J.fill(0);
  const Hi=Math.pow(10,-s.pHi)*1e3, He=Math.pow(10,-s.pHe)*1e3;
  let sh=Math.min(6,Math.max(.05,1+18*(p.Vi0/s.Vi-1))), sw=Math.min(6,Math.max(.05,1+18*(s.Vi/p.Vi0-1)));
  let I=0,at=0,hx=0;
  if(p.on.NKA){const a=ci[NA]/(ci[NA]+11*(1-.10*p.ins)),b=ce[K]/(ce[K]+1.5);
    const v=p.vNKA*A*a*a*a*b*(1+INSP*p.ins); J[NA]-=3*v;J[K]+=2*v;I+=v*F*1e-3;at+=v;}
  const ohm=(g,idx)=>{if(g<=0)return;const E=RTF/Z[idx]*Math.log(ce[idx]/ci[idx]);
    const Ii=g*A*(Vm-E);I+=Ii;J[idx]+=-Ii/(Z[idx]*F)*1e3;};
  if(p.on.NaL) ohm(p.gNa,NA);
  if(p.on.KL)  ohm(p.gK,K);
  if(p.on.KATP)ohm(p.gKatp*(1-.85*p.ins),K);
  if(p.on.CLC){const E=RTF/Z[CL]*Math.log(ce[CL]/ci[CL]); I+=p.gCl*A*(Vm-E);}
  if(p.on.NKCC){const v=p.lNKCC*A*Math.log((ce[NA]*ce[K]*ce[CL]*ce[CL])/(ci[NA]*ci[K]*ci[CL]*ci[CL]))*sh*(1+.6*p.ins);
    J[NA]+=v;J[K]+=v;J[CL]+=2*v;}
  if(p.on.KCC){const v=p.lKCC*A*Math.log((ci[K]*ci[CL])/(ce[K]*ce[CL]))*sw;J[K]-=v;J[CL]-=v;}
  if(p.on.NHE){const gt=1/(1+Math.pow(Math.pow(10,s.pHi-7),3));
    const v=p.lNHE*A*Math.log((ce[NA]*Hi)/(ci[NA]*He))*gt*2;J[NA]+=v;hx+=v;}
  if(p.on.NBC){const v=p.lNBC*A*(Math.log((ce[NA]*ce[HCO3]*ce[HCO3])/(ci[NA]*ci[HCO3]*ci[HCO3]))+Vm/RTF);
    J[NA]+=v;J[HCO3]+=2*v;I+=-v*F*1e-3;}
  if(p.on.AE){const v=p.lAE*A*Math.log((ce[CL]*ci[HCO3])/(ci[CL]*ce[HCO3]));J[CL]+=v;J[HCO3]-=v;}
  if(p.on.GLUT) J[GLC]+=p.pGLUT*A*(.07+p.ins)*(ce[GLC]/(ce[GLC]+4)-ci[GLC]/(ci[GLC]+4));
  if(p.on.SNAT){const v=p.lSNAT*A*(Math.log((ce[NA]*ce[AAN])/(ci[NA]*ci[AAN]))-Vm/RTF)*(1+SNINS*p.ins);
    J[NA]+=v;J[AAN]+=v;I+=v*F*1e-3;}
  if(p.on.LAT){const v=p.pLAT*A*(ce[AAB]*ci[AAN]-ci[AAB]*ce[AAN])/((ce[AAB]+ci[AAB]+2)*(ce[AAN]+ci[AAN]+8));
    J[AAB]+=v;J[AAN]-=v;}
  if(p.on.TAUT){const v=p.lTAUT*A*(Math.log((ce[NA]*ce[NA]*ce[CL]*ce[TAU])/(ci[NA]*ci[NA]*ci[CL]*ci[TAU]))-Vm/RTF);
    J[NA]+=2*v;J[CL]+=v;J[TAU]+=v;I+=v*F*1e-3;}
  if(p.on.CRT){const v=p.lCRT*A*(Math.log((ce[NA]*ce[NA]*ce[CL]*ce[CR])/(ci[NA]*ci[NA]*ci[CL]*ci[CR]))-Vm/RTF);
    J[NA]+=2*v;J[CL]+=v;J[CR]+=v;I+=v*F*1e-3;}
  if(p.on.MCT){const v=p.lMCT*A*Math.log((ce[LAC]*He)/(ci[LAC]*Hi));J[LAC]+=v;hx-=v;}
  if(p.on.PIT){const v=p.lPIT*A*(Math.log((ce[NA]*ce[NA]*ce[PI])/(ci[NA]*ci[NA]*ci[PI]))-Vm/RTF);
    J[NA]+=2*v;J[PI]+=v;I+=v*F*1e-3;}
  if(p.on.UT) J[UREA]+=p.pUT*A*(ce[UREA]-ci[UREA]);
  if(p.on.PMCA){const v=p.vPMCA*A*ci[CA]/(ci[CA]+1.5e-4);J[CA]+=p.vPMCA*A*.4-v;at+=v/2;}
  out.I=I;out.at=at;out.hx=hx;
}
const BUF={J:new Array(NS),I:0,at:0,hx:0};
const netI=(s,p,v)=>{flux(s,p,v,BUF);return BUF.I;};
function solveVm(s,p){
  let v=s.vm;
  for(let k=0;k<14;k++){const d=2e-4,f=netI(s,p,v),fp=(netI(s,p,v+d)-f)/d;
    if(Math.abs(fp)<1e-12)break; let nv=v-f/fp;
    if(!(nv>-.30&&nv<.12)) nv=.5*(v+(nv>0?.05:-.20));
    if(Math.abs(nv-v)<1e-9){v=nv;break} v=nv;}
  if(!(v>-.30&&v<.12)){let lo=-.3,hi=.12,fl=netI(s,p,lo);
    for(let i=0;i<60;i++){const m=.5*(lo+hi),fm=netI(s,p,m);if(fl*fm<=0)hi=m;else{lo=m;fl=fm}}v=.5*(lo+hi);}
  s.vm=v;return v;
}
function calibrate(p){
  const s0=fresh(); const A=p.aPerL*20, naTot=2.5e-3*20; let Vc=VM0;
  p.lNKCC=2.2e-6;
  for(let k=0;k<900;k++){
    const s=fresh();
    if(k>60){let v=solveVm(s,p); v=Math.min(VM0+.004,Math.max(VM0-.004,v)); Vc=.9*Vc+.1*v;}
    const ENa=RTF*Math.log(ce0[NA]/ci0[NA]),EK=RTF*Math.log(ce0[K]/ci0[K]),ECl=-RTF*Math.log(ce0[CL]/ci0[CL]);
    flux(s,p,Vc,BUF); const J=BUF.J, pf=BUF.at;
    const lNa=-p.gNa*A*(Vc-ENa)/F*1e3;
    const gKe=p.gK+p.gKatp*(1-.85*p.ins);
    const lK=-gKe*A*(Vc-EK)/F*1e3;
    const u=A*Math.log((ci0[K]*ci0[CL])/(ce0[K]*ce0[CL]));
    const vk=p.lKCC*u;
    const cNa=J[NA]+3*pf-lNa, cK=J[K]-2*pf-lK+vk, cCl=J[CL]+vk;
    const need=Math.max(.02*naTot,naTot-cNa);
    p.gNa=need*F*1e-3/(A*(ENa-Vc));
    p.vNKA*=naTot/(3*pf);
    if(u>0){const nl=cCl/u; p.lKCC=.7*p.lKCC+.3*Math.max(0,nl);}
    const needK=2*(naTot/3)+cK-p.lKCC*u, gT=needK*F*1e-3/(A*(Vc-EK));
    if(gT>0){p.gK=.85*gT;p.gKatp=.15*gT/(1-.85*p.ins);}
    if(p.gNa<1e-9)p.gNa=1e-9;
  }
  const s=fresh(); flux(s,p,VM0,BUF);
  for(let i=0;i<NS;i++) p.sink[i]=(i===NA||i===K||i===CL||i===X)?0:-BUF.J[i];
  p.vmSet=Vc; return p;
}
function run(p,meal,hours=5,dt=1,samples=160){
  const s=fresh(), n=Math.round(hours*3600/dt), every=Math.max(1,Math.floor(n/samples));
  const Jr=new Array(NS), out=[]; let peakPa=0,peakdV=0,pkK=0,pkNa=0,pkG=0,loV=0,hiV=-1;
  /* largest charge residual seen, as a fraction of cytosolic cation charge: the
     electroneutrality projection below is what keeps the system well-posed, so
     the residual it leaves is reported rather than assumed. See test.js. */
  let maxq=0;
  for(let it=0;it<n;it++){
    const tp=it*dt/3600, ab=(tp/1.2)*Math.exp(1-tp/1.2)/1.2, d=ab*dt/3600;
    s.ne[K]+=meal.k*d; s.ne[NA]+=meal.na*d; s.ne[CL]+=meal.na*d;
    s.ne[GLC]+=meal.g*d; s.ne[AAN]+=.7*meal.a*d; s.ne[AAB]+=.3*meal.a*d; s.ne[HCO3]-=meal.h*d;
    s.Ve+=meal.w*d; s.Ve-=(s.Ve-14)/(4*3600)*dt;
    s.ne[K]-=KOTH*p.ins*(s.ne[K]/s.Ve-ce0[K])*s.Ve*dt;
    s.ne[NA]-=NAOTH*(s.ne[NA]/s.Ve-ce0[NA])*s.Ve*dt;
    p.ins=Math.min(1,.12+.88*ab*((meal.g>0||meal.a>0)?1:.12));
    for(let i=0;i<NS;i++) if(TAU_E[i]>0) s.ne[i]-=(s.ne[i]-ce0[i]*s.Ve)/TAU_E[i]*dt;
    if(meal.g>0) s.ne[GLC]-=(s.ne[GLC]-ce0[GLC]*s.Ve)/(GSYS/(.2+2*p.ins))*dt;
    const Vm=solveVm(s,p); flux(s,p,Vm,BUF); const J=BUF.J;
    for(let i=0;i<NS;i++){const nn=s.ni[i],n0=ci0[i]*p.Vi0,sk=p.sink[i];
      Jr[i]=TAU_R[i]<=0?0:((sk<0?sk*nn/n0:sk*2*n0/(nn+n0))-(nn-n0)/TAU_R[i]);}
    for(let i=0;i<NS;i++) if(i!==X){s.ni[i]+=(J[i]+Jr[i])*dt;s.ne[i]-=J[i]*dt;if(s.ni[i]<1e-9)s.ni[i]=1e-9;}
    s.atp+=BUF.at*dt;
    s.pHi=Math.min(7.6,Math.max(6.6,s.pHi+(BUF.hx/(40*s.Vi)-(s.pHi-7)/900)*dt));
    let q=0, cat=0; for(let i=0;i<NS;i++){ q+=Z[i]*s.ni[i]; if(Z[i]>0) cat+=Z[i]*s.ni[i]; }
    s.ni[CL]+=q; s.ne[CL]-=q;
    { let r=0; for(let i=0;i<NS;i++) r+=Z[i]*s.ni[i]; r=Math.abs(r)/cat; if(r>maxq)maxq=r; }
    let oE=.8,nT=0; for(let i=0;i<NS;i++){oE+=s.ne[i]/s.Ve;nT+=s.ni[i];}
    const Vn=nT/oE, Jv=(Vn-s.Vi)/dt; s.Vi=Vn;
    const Pa=Math.abs(Jv*1e-3/(p.aPerL*s.Vi))/p.Lp, dV=(s.Vi-p.Vi0)/p.Vi0;
    if(Pa>peakPa)peakPa=Pa; if(Math.abs(dV)>Math.abs(peakdV))peakdV=dV;
    const ke=s.ne[K]/s.Ve, na=s.ne[NA]/s.Ve, gl=s.ne[GLC]/s.Ve;
    if(ke>pkK)pkK=ke; if(na>pkNa)pkNa=na; if(gl>pkG)pkG=gl;
    if(Vm<loV)loV=Vm; if(Vm>hiV)hiV=Vm;
    if(it%every===0){let oe=.8;for(let i=0;i<NS;i++)oe+=s.ne[i]/s.Ve;
      out.push({t:tp,ke,na,gl,osm:oe,nai:s.ni[NA]/s.Vi,ki:s.ni[K]/s.Vi,vm:Vm*1e3,
        dV:dV*100,dosm:Pa/(RG*TK),ten:Pa*25e-6/2*1e3});}
  }
  return {atp:s.atp,peakPa,peakdV,pkK,pkNa,pkG,maxq,loV:loV*1e3,hiV:hiV*1e3,tr:out};
}

/* ---- one engine, two callers ---- */
var MembraneModel = {
  F: F, RG: RG, TK: TK, RTF: RTF, VM0: VM0,
  SP: SP, NS: NS, Z: Z, ci0: ci0, ce0: ce0,
  G: G, GN: GN, SEC: SEC, P: P,
  TAU_NA: TAU_NA, TAU_K: TAU_K, INSP: INSP, SNINS: SNINS,
  GSYS: GSYS, KOTH: KOTH, NAOTH: NAOTH, TAU_R: TAU_R, TAU_E: TAU_E,
  IDX: { NA: NA, K: K, CL: CL, HCO3: HCO3, GLC: GLC, LAC: LAC, AAN: AAN, AAB: AAB,
         TAU: TAU, CR: CR, UREA: UREA, PI: PI, MG: MG, CA: CA, X: X },
  fresh: fresh, flux: flux, netI: netI, solveVm: solveVm, calibrate: calibrate, run: run,
  /* a calibrated parameter set, which every caller wants first */
  tuned: function () {
    return calibrate(Object.assign({}, P, { on: Object.assign({}, P.on), sink: new Array(NS).fill(0) }));
  }
};
if (typeof self !== 'undefined') self.MembraneModel = MembraneModel;
if (typeof module !== 'undefined' && module.exports) module.exports = MembraneModel;
