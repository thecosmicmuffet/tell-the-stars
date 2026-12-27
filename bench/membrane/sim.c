/* The membrane bench - tell-the-stars.
 *
 * Two compartments (14 L extracellular, 20 L muscle cell water, 1600 m2 of sarcolemma),
 * fifteen solute species, nineteen transport routes each driven by its own dG including
 * the membrane term.  Water is fast: volume follows osmotic balance and the pressure
 * needed to drive that flux is reported as the sustained gradient.  Vm is the root of
 * zero net membrane current.  Chloride is not integrated - it is implied by bulk
 * electroneutrality, which is what makes the system well posed.
 *
 * Build:  gcc -O3 -march=native -o sim sim.c -lm
 * Modes:  zero | drift <hours> | run | rand <n> | trace <workload-mask> | val | carr | eq
 *
 * The page beside this file reimplements the same equations in JavaScript and the two
 * agree to every printed digit.  Change a stoichiometry here and change it there too.
 *
 * Claude (Opus 5), 26 December 2026.  MIT.
 */
/* Blood <-> muscle-fibre boundary.  Quasi-steady Vm (net membrane current = 0);
   water flux from osmotic balance, sustained gradient from aquaporin Lp.
   mmol, L, s, V, m2.  Flux sign: + = into cell.                              */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#define F 96485.0
#define RG 8.314
#define TK 310.15
#define RTF (RG*TK/F)
#define NS 15
enum {NA,K,CL,HCO3,GLC,LAC,AAN,AAB,TAU,CR,UREA,PI,MG,CA,X};
const char*SNAME[NS]={"Na","K","Cl","HCO3","Glc","Lac","AAn","AAb","Tau","Cr","Urea","Pi","Mg","Ca","X"};
double Z[NS]={1,1,-1,-1,0,-1,0,0,0,0,0,-1.8,2,2,-2.05};
enum {G_NKA,G_NAL,G_KL,G_KATP,G_CLC,G_NKCC,G_KCC,G_NHE,G_NBC,G_AE,G_GLUT,
      G_SNAT,G_LAT,G_TAUT,G_CRT,G_MCT,G_PIT,G_UT,G_PMCA,NG};
const char*GNAME[NG]={"Na+/K+-ATPase","Na+ leak","K+ leak (Kir/K2P)","K-ATP channel","ClC-1",
 "NKCC1","KCC","NHE1","NBCe1","AE1/2 (Cl/HCO3)","GLUT4","SNAT2","LAT1","TauT","CreaT","MCT1","PiT","UT-B","PMCA/SERCA"};
const int SEC[]={G_NKCC,G_KCC,G_NHE,G_NBC,G_AE,G_SNAT,G_LAT,G_TAUT,G_CRT,G_MCT,G_PIT,G_KATP};
#define NSEC 12
/* measured resting set points (plasma / muscle intracellular water) */
double ci0[NS]={15,140,3.887,10,0.20,1.5,4.0,0.90,15,20,5,8,2.5,1.0e-4,0};
double ce0[NS]={140,4.2,105,24,5.0,1.0,2.0,0.45,0.06,0.05,5,1.1,0.55,1.2,0};
#define VM0 (-0.088)
typedef struct { double ni[NS],ne[NS],Vi,Ve,pHi,pHe,atp,vm; } St;
typedef struct {
  int on[NG];
  double gNa,gK,gKatp,gCl,gNS,vNKA;   /* gNS: background non-selective cation leak */
  double lNKCC,lKCC,lNHE,lNBC,lAE,pGLUT,lSNAT,pLAT,lTAUT,lCRT,lMCT,lPIT,pUT,vPMCA;
  double sink[NS];            /* metabolic Vmax, + = production, - = consumption (mmol/s) */
  double ins, aPerL, Lp, Vi0, vmSet;
} Par;
typedef struct { double kL,naL,glcL,aaL,acidL,waterL; } Meal;
static double GCL_OVR=0, TAU_NA=2.0*3600, TAU_K=0.8*3600, PGLUT=4.5e-5, INSP=0.6, GSYS=1800.0, LSNAT=3.0e-7, SNINS=3.0, KOTH=6.0e-3, NAOTH=1.0e-4;

static void fluxes(const St*s,const Par*p,double Vm,double*J,double*I_,double*atp_,double*h_)
{
  double ci[NS],ce[NS]; int i;
  for(i=0;i<NS;i++){ ci[i]=s->ni[i]/s->Vi; if(ci[i]<1e-9)ci[i]=1e-9; ce[i]=s->ne[i]/s->Ve; if(ce[i]<1e-9)ce[i]=1e-9; }
  double A=p->aPerL*s->Vi, I=0,at=0,hx=0;
  double Hi=pow(10,-s->pHi)*1e3, He=pow(10,-s->pHe)*1e3;
  double sh=1+18*(p->Vi0/s->Vi-1); if(sh<0.05)sh=0.05; if(sh>6)sh=6;
  double sw=1+18*(s->Vi/p->Vi0-1); if(sw<0.05)sw=0.05; if(sw>6)sw=6;
  for(i=0;i<NS;i++) J[i]=0;
  if(p->on[G_NKA]){ double a=ci[NA]/(ci[NA]+11*(1-0.10*p->ins)), b=ce[K]/(ce[K]+1.5);
    double v=p->vNKA*A*a*a*a*b*(1+INSP*p->ins);
    J[NA]-=3*v; J[K]+=2*v; I+=v*F*1e-3; at+=v; }
  #define OHM(g,idx) do{ double gg=(g); if(gg>0){ double E=RTF/Z[idx]*log(ce[idx]/ci[idx]); \
      double Ii=gg*A*(Vm-E); I+=Ii; J[idx]+=-Ii/(Z[idx]*F)*1e3; } }while(0)
  if(p->on[G_NAL]) OHM(p->gNa,NA);
  if(p->on[G_KL])  OHM(p->gK,K);
  if(p->on[G_KATP])OHM(p->gKatp*(1-0.85*p->ins),K);
  if(p->on[G_CLC]){ double E=RTF/Z[CL]*log(ce[CL]/ci[CL]); I+=p->gCl*A*(Vm-E); }  /* current only:
     the Cl- flux through ClC-1 is fixed by bulk electroneutrality, applied in step() */

  if(p->on[G_NKCC]){ double v=p->lNKCC*A*log((ce[NA]*ce[K]*ce[CL]*ce[CL])/(ci[NA]*ci[K]*ci[CL]*ci[CL]))*sh*(1+0.6*p->ins);
    J[NA]+=v;J[K]+=v;J[CL]+=2*v; }
  if(p->on[G_KCC]){ double v=p->lKCC*A*log((ci[K]*ci[CL])/(ce[K]*ce[CL]))*sw; J[K]-=v;J[CL]-=v; }
  if(p->on[G_NHE]){ double gate=1.0/(1.0+pow(pow(10.0,s->pHi-7.00),3.0));   /* allosteric H+ sensor */
    double v=p->lNHE*A*log((ce[NA]*Hi)/(ci[NA]*He))*gate*2.0; J[NA]+=v; hx+=v; }
  if(p->on[G_NBC]){ double v=p->lNBC*A*(log((ce[NA]*ce[HCO3]*ce[HCO3])/(ci[NA]*ci[HCO3]*ci[HCO3]))+Vm/RTF);
    J[NA]+=v;J[HCO3]+=2*v; I+=-v*F*1e-3; }
  if(p->on[G_AE]){ double v=p->lAE*A*log((ce[CL]*ci[HCO3])/(ci[CL]*ce[HCO3])); J[CL]+=v;J[HCO3]-=v; }
  if(p->on[G_GLUT]) J[GLC]+=p->pGLUT*A*(0.07+p->ins)*(ce[GLC]/(ce[GLC]+4)-ci[GLC]/(ci[GLC]+4));
  if(p->on[G_SNAT]){ double v=p->lSNAT*A*(log((ce[NA]*ce[AAN])/(ci[NA]*ci[AAN]))-Vm/RTF)*(1+SNINS*p->ins);
    J[NA]+=v;J[AAN]+=v; I+=v*F*1e-3; }
  if(p->on[G_LAT]){ double v=p->pLAT*A*(ce[AAB]*ci[AAN]-ci[AAB]*ce[AAN])
      /((ce[AAB]+ci[AAB]+2)*(ce[AAN]+ci[AAN]+8)); J[AAB]+=v;J[AAN]-=v; }
  if(p->on[G_TAUT]){ double v=p->lTAUT*A*(log((ce[NA]*ce[NA]*ce[CL]*ce[TAU])/(ci[NA]*ci[NA]*ci[CL]*ci[TAU]))-Vm/RTF);
    J[NA]+=2*v;J[CL]+=v;J[TAU]+=v; I+=v*F*1e-3; }
  if(p->on[G_CRT]){ double v=p->lCRT*A*(log((ce[NA]*ce[NA]*ce[CL]*ce[CR])/(ci[NA]*ci[NA]*ci[CL]*ci[CR]))-Vm/RTF);
    J[NA]+=2*v;J[CL]+=v;J[CR]+=v; I+=v*F*1e-3; }
  if(p->on[G_MCT]){ double v=p->lMCT*A*log((ce[LAC]*He)/(ci[LAC]*Hi)); J[LAC]+=v; hx-=v; }
  if(p->on[G_PIT]){ double v=p->lPIT*A*(log((ce[NA]*ce[NA]*ce[PI])/(ci[NA]*ci[NA]*ci[PI]))-Vm/RTF);
    J[NA]+=2*v;J[PI]+=v; I+=v*F*1e-3; }
  if(p->on[G_UT]) J[UREA]+=p->pUT*A*(ce[UREA]-ci[UREA]);
  if(p->on[G_PMCA]){ double v=p->vPMCA*A*ci[CA]/(ci[CA]+1.5e-4);
    J[CA]+=p->vPMCA*A*0.4-v; at+=v/2; }
  if(I_)*I_=I; if(atp_)*atp_=at; if(h_)*h_=hx;
}
static double netI(const St*s,const Par*p,double Vm){double J[NS],I;fluxes(s,p,Vm,J,&I,0,0);return I;}
/* Newton with warm start, bisection fallback */
static double solveVm(St*s,const Par*p)
{ double v=s->vm, d=2e-4;
  for(int it=0; it<14; it++){
    double f=netI(s,p,v), fp=(netI(s,p,v+d)-f)/d;
    if(fabs(fp)<1e-12) break;
    double nv=v-f/fp;
    if(!(nv>-0.30&&nv<0.12)) { nv=0.5*(v+(nv>0?0.05:-0.20)); }
    if(fabs(nv-v)<1e-9){ v=nv; break; } v=nv;
  }
  if(!(v>-0.30&&v<0.12)||fabs(netI(s,p,v))>1e-6*fabs(netI(s,p,-0.09))+1e-3){
    double lo=-0.30,hi=0.12,fl=netI(s,p,lo),fh=netI(s,p,hi);
    if(fl*fh<=0){ for(int i=0;i<60;i++){double m=.5*(lo+hi),fm=netI(s,p,m); if(fl*fm<=0){hi=m;fh=fm;}else{lo=m;fl=fm;}} v=.5*(lo+hi); } }
  s->vm=v; return v;
}
/* metabolic turnover of the cargo pools: resting rate + regulation to set point.
   Na, K, Cl, volume and Vm have no such term - they are left to the gates.      */
static const double TAU_R[NS]={0,0,0,600,420,600,4*3600,4*3600,8*3600,8*3600,1800,900,4*3600,60,0};
static void metab(const St*s,const Par*p,double*Jr)
{ for(int i=0;i<NS;i++){ Jr[i]=0; if(TAU_R[i]<=0) continue;
    double n=s->ni[i], n0=ci0[i]*p->Vi0, sk=p->sink[i];
    Jr[i] = (sk<0 ? sk*n/n0 : sk*2*n0/(n+n0)) - (n-n0)/TAU_R[i]; } }
static void initState(St*s,const Par*p)
{ memset(s,0,sizeof *s); s->Vi=20; s->Ve=14; s->pHi=7.00; s->pHe=7.40; s->vm=VM0;
  for(int i=0;i<NS;i++){ s->ni[i]=ci0[i]*s->Vi; s->ne[i]=ce0[i]*s->Ve; }
  double oE=0.8,oI=0; for(int i=0;i<NS;i++){oE+=ce0[i];oI+=ci0[i];}
  double cX=oE-oI; if(cX<1)cX=1; s->ni[X]=cX*s->Vi;
  double q=0; for(int i=0;i<NS;i++) if(i!=X) q+=Z[i]*ci0[i];
  Z[X]=-q/cX; (void)p; }
/* step the solutes; meal==NULL for fasting */
static void step(St*s,Par*p,double dt,const Meal*m,int wl,double tp,double*outPa,double*outAtp,double*outCl)
{ if(m){ double ab=(tp/1.2)*exp(1-tp/1.2)/1.2, d=ab*dt/3600;
    if(wl&1) s->ne[K]+=m->kL*d;
    if(wl&2){s->ne[NA]+=m->naL*d;s->ne[CL]+=m->naL*d;}
    if(wl&4) s->ne[GLC]+=m->glcL*d;
    if(wl&8){s->ne[AAN]+=0.70*m->aaL*d;s->ne[AAB]+=0.30*m->aaL*d;}
    if(wl&16)s->ne[HCO3]-=m->acidL*d;
    s->Ve+=m->waterL*d;    /* the drink is taken in every run, combo 0 included, so
                              that the scan is a clean factorial: a combo differs from
                              the baseline by its solute loads and nothing else. Gating
                              this on wl made combo 0 the only dry run, so summing the
                              five single-load dATPs subtracted the drink five times
                              and reported the combination as superadditive when it is
                              not. See README.md, "What the drink was hiding". */
    /* uptake by everything that is not skeletal muscle: liver and red cells for K+
       (insulin driven), bone and skin glycosaminoglycans for Na+                  */
    s->ne[K] -=KOTH *p->ins*(s->ne[K] /s->Ve-ce0[K] )*s->Ve*dt;
    s->ne[NA]-=NAOTH*(s->ne[NA]/s->Ve-ce0[NA])*s->Ve*dt;
    s->Ve-=(s->Ve-14.0)/(4.0*3600.0)*dt;      /* renal water handling */
    p->ins=0.12+0.88*ab*(((wl&4)||(wl&8))?1.0:0.12); if(p->ins>1)p->ins=1;
  } else p->ins=0.12;
  { const double tau[NS]={TAU_NA,TAU_K,TAU_NA,6*3600,2.5*3600,2*3600,2.5*3600,2.5*3600,
                          3600,3600,1800,1800,3600,600,0};
    for(int i=0;i<NS;i++) if(tau[i]>0) s->ne[i]-=(s->ne[i]-ce0[i]*s->Ve)/tau[i]*dt;
    if(m&&(wl&4)) s->ne[GLC]-=(s->ne[GLC]-ce0[GLC]*s->Ve)/(GSYS/(0.2+2.0*p->ins))*dt; }
  double J[NS],Jr[NS],I,at,hx;
  double Vm=solveVm(s,p); fluxes(s,p,Vm,J,&I,&at,&hx); metab(s,p,Jr);
  for(int i=0;i<NS;i++) if(i!=X){ s->ni[i]+=(J[i]+Jr[i])*dt; s->ne[i]-=J[i]*dt; if(s->ni[i]<1e-9)s->ni[i]=1e-9; }
  s->atp+=at*dt;
  s->pHi+=(hx/(40*s->Vi)-(s->pHi-7.00)/900.0)*dt;
  if(s->pHi>7.6)s->pHi=7.6; if(s->pHi<6.6)s->pHi=6.6;
  /* bulk electroneutrality: the cytosol is neutral to ~1e-5 of its ionic strength, so
     ClC-1 moves whatever Cl- the charge balance demands.  outCl returns that flux.    */
  double q=0; for(int i=0;i<NS;i++) q+=Z[i]*s->ni[i];
  s->ni[CL]+=q; s->ne[CL]-=q;
  if(outCl)*outCl=q/dt;
  double oE=0.8,nT=0; for(int i=0;i<NS;i++){oE+=s->ne[i]/s->Ve;nT+=s->ni[i];}
  double Vn=nT/oE, Jv=(Vn-s->Vi)/dt; s->Vi=Vn;
  double jms=Jv*1e-3/(p->aPerL*s->Vi);
  if(outPa)*outPa=fabs(jms)/p->Lp;
  if(outAtp)*outAtp=at;
}
static void equilibrate(St*s,Par*p,double hours,double dt)
{ initState(s,p); int n=(int)(hours*3600/dt); for(int i=0;i<n;i++) step(s,p,dt,0,0,0,0,0,0); s->atp=0; }

static Par basePar(void)
{ Par p; memset(&p,0,sizeof p); for(int i=0;i<NG;i++)p.on[i]=1;
  p.aPerL=80; p.Lp=1.4e-13; p.ins=0.12; p.Vi0=20;
  p.gNa=0.0098; p.gK=0.33; p.gKatp=0.058; p.gCl=(GCL_OVR>0?GCL_OVR:3.0); p.vNKA=6.3e-5;  /* ClC-1 dominates resting g */
  p.lNKCC=4.0e-7; p.lKCC=4.0e-7; p.lNHE=1.0e-6; p.lNBC=4.0e-8; p.lAE=7.0e-7;
  p.pGLUT=PGLUT; p.lSNAT=LSNAT; p.pLAT=3.0e-4;
  p.lTAUT=1.4e-8; p.lCRT=1.6e-8; p.lMCT=1.2e-6; p.lPIT=7.0e-8; p.pUT=2.0e-5; p.vPMCA=1.2e-8;
  /* Calibration.  Solve for gNa, gK, lKCC and vNKA so that at the cell's own resting
     potential the net membrane flux of Na+, K+ and Cl- is zero and the pump turns over
     at the rate measured in resting human muscle.  The measured resting state is then
     an exact fixed point of the full gate set.                                        */
  St s; double J[NS],I,at,hx; p.gNS=0; initState(&s,&p);
  double A=p.aPerL*20.0, naTot=2.5e-3*20.0, Vc=VM0;
  p.lNKCC=2.2e-6;
  for(int k=0;k<900;k++){
    initState(&s,&p);
    if(k>60){ double v=solveVm(&s,&p); if(v>VM0+0.004)v=VM0+0.004; if(v<VM0-0.004)v=VM0-0.004;
              Vc=0.9*Vc+0.1*v; }
    double ENa=RTF*log(ce0[NA]/ci0[NA]), EK=RTF*log(ce0[K]/ci0[K]), ECl=-RTF*log(ce0[CL]/ci0[CL]);
    fluxes(&s,&p,Vc,J,&I,&at,&hx);
    double pf=at;
    double lNa=-p.gNa*A*(Vc-ENa)/F*1e3;
    double gKe=p.gK+p.gKatp*(1-0.85*p.ins);
    double lK =-gKe*A*(Vc-EK)/F*1e3;
    double lCl= p.gCl*A*(Vc-ECl)/F*1e3;
    double u  = A*log((ci0[K]*ci0[CL])/(ce0[K]*ce0[CL]));   /* same form as in fluxes() */
    double vk = p.lKCC*u;
    double cNa=J[NA]+3*pf-lNa, cK=J[K]-2*pf-lK+vk, cCl=J[CL]+vk; (void)lCl;
    double need=naTot-cNa; if(need<0.02*naTot) need=0.02*naTot;
    p.gNa=need*F*1e-3/(A*(ENa-Vc));
    p.vNKA*=naTot/(3.0*pf);
    if(u>0){ double nl=cCl/u; p.lKCC=0.7*p.lKCC+0.3*(nl>0?nl:0); }
    double needK=2.0*(naTot/3.0)+cK-p.lKCC*u;
    double gT=needK*F*1e-3/(A*(Vc-EK));
    if(gT>0){ p.gK=0.85*gT; p.gKatp=0.15*gT/(1-0.85*p.ins); }
    if(p.gNa<1e-9)p.gNa=1e-9;
  }
  initState(&s,&p);
  p.vmSet=Vc;
  initState(&s,&p);
  /* ClC-1 then carries whatever current is left, keeping E_Cl = Vm */
  fluxes(&s,&p,VM0,J,&I,&at,&hx);
  for(int i=0;i<NS;i++){ if(i==NA||i==K||i==CL||i==X){p.sink[i]=0;continue;} p.sink[i]=-J[i]; }
  return p; }
static double cost(Par p,St*out)
{ St s; equilibrate(&s,&p,30,2.0);
  double c=0, w[4]={1.0,1.0,2.0,1.0};
  c+=w[0]*pow((s.ni[NA]/s.Vi-ci0[NA])/ci0[NA],2);
  c+=w[1]*pow((s.ni[K]/s.Vi-ci0[K])/ci0[K],2);
  c+=w[2]*pow((s.ni[CL]/s.Vi-ci0[CL])/ci0[CL],2);
  c+=w[3]*pow((s.vm-VM0)/0.088,2);
  c+=0.5*pow((s.Vi-p.Vi0)/p.Vi0,2);
  double J[NS],I,at,hx; fluxes(&s,&p,s.vm,J,&I,&at,&hx);
  c+=0.3*pow((at/s.Vi*1e3-0.833)/0.833,2);
  if(out)*out=s; return c; }
static void fit(Par*p)
{ double*knob[5]={&p->gNa,&p->gK,&p->gCl,&p->vNKA,&p->gKatp};
  double best=cost(*p,0);
  for(int round=0; round<26; round++){
    double stepf=pow(0.86,round)*0.45;
    for(int k=0;k<5;k++){
      for(int dir=0; dir<2; dir++){
        double old=*knob[k]; *knob[k]=old*(dir? 1.0/(1+stepf) : (1+stepf));
        double c=cost(*p,0);
        if(c<best-1e-12) best=c; else *knob[k]=old;
      } } }
}
int main(int argc,char**argv)
{
  Par p=basePar(); St s;
  /* what the meal delivers to the extracellular fluid, in mmol, plus litres drunk:
     68 mmol K+ (roast, potato, sprouts, beans), 103 mmol Na+ (6 g salt),
     500 mmol glucose (~90 g digestible starch), 200 mmol amino acids (~60 g protein),
     11 mEq net acid, 0.6 L of drink.                                               */
  Meal m={68.0,103.0,360.0,200.0,11.0,0.60};
  const char*mode=argc>1?argv[1]:"eq";
  if(!strcmp(mode,"carr")){
    Par q=p; q.gNa=0;q.gK=0;q.gKatp=0;q.gCl=3;q.vNKA=0;q.lKCC=4e-7;q.lNKCC=2.2e-6;
    for(int i=0;i<NS;i++) q.sink[i]=0;
    St a; initState(&a,&q); double J[NS],I,at,hx; fluxes(&a,&q,VM0,J,&I,&at,&hx);
    printf("C carriers-only flux at set point (umol/L/s):\n[");
    for(int i=0;i<NS;i++) printf("%s%.5f",i?",":"",J[i]/a.Vi*1e3);
    printf("]\nI= %g\n",I);
    printf("Vi0=%g s.Vi=%g ins=%g lNKCC=%g lKCC=%g aPerL=%g ci0Cl=%g\n",q.Vi0,a.Vi,q.ins,q.lNKCC,q.lKCC,q.aPerL,ci0[CL]);
    { double A2=q.aPerL*a.Vi, sh2=1+18*(q.Vi0/a.Vi-1);
      double arg=(ce0[NA]*ce0[K]*ce0[CL]*ce0[CL])/(ci0[NA]*ci0[K]*ci0[CL]*ci0[CL]);
      double v=q.lNKCC*A2*tanh(0.5*log(arg))*sh2*(1+0.6*q.ins);
      printf("NKCC: A=%g sh=%g arg=%g tanh=%g v=%g (=%g umol/L/s)\n",A2,sh2,arg,tanh(0.5*log(arg)),v,v/a.Vi*1e3); }
    { Par r=q; for(int i=0;i<NG;i++) r.on[i]=0; r.on[G_NKCC]=1;
      St c2; initState(&c2,&r); double J2[NS],I2,a2,h2; fluxes(&c2,&r,VM0,J2,&I2,&a2,&h2);
      printf("NKCC alone: Na=%.5f K=%.5f Cl=%.5f\n",J2[NA]/c2.Vi*1e3,J2[K]/c2.Vi*1e3,J2[CL]/c2.Vi*1e3); }
    { Par r=q; for(int i=0;i<NG;i++) r.on[i]=0;
      for(int g=0;g<NG;g++){ Par t=r; t.on[g]=1; St c2; initState(&c2,&t);
        double J2[NS],I2,a2,h2; fluxes(&c2,&t,VM0,J2,&I2,&a2,&h2);
        if(fabs(J2[NA])+fabs(J2[K])+fabs(J2[CL])>1e-12)
          printf("  %-20s Na=%+.5f K=%+.5f Cl=%+.5f\n",GNAME[g],J2[NA]/c2.Vi*1e3,J2[K]/c2.Vi*1e3,J2[CL]/c2.Vi*1e3); } }
  } else if(!strcmp(mode,"val")){
    printf("%8s %6s %5s %8s %8s %8s %8s %8s %8s %8s\n","lSNAT","snIns","insP","dNa_pk","dK_pk","Glc_pk","dOsm_pk","dV%","|dNai|","|dKi|");
    double no[]={1.5e-4,3e-4,6e-4};
    for(int a1=0;a1<3;a1++)for(int b1=0;b1<1;b1++)for(int c1=0;c1<1;c1++)for(int d1=0;d1<1;d1++){
      NAOTH=no[a1];
      Par q=basePar(); St a; initState(&a,&q);
      double pa,cl,atr,pn=0,pk=0,pgm=0,wPa=0,dv=0,dna=0,dki=0;
      int n=(int)(5*3600/1.0);
      for(int i=0;i<n;i++){ step(&a,&q,1.0,&m,31,i/3600.0,&pa,&atr,&cl);
        double na=a.ne[NA]/a.Ve,ke=a.ne[K]/a.Ve,gl=a.ne[GLC]/a.Ve,d2=(a.Vi-20)/20;
        if(na>pn)pn=na; if(ke>pk)pk=ke; if(gl>pgm)pgm=gl; if(pa>wPa)wPa=pa; if(fabs(d2)>fabs(dv))dv=d2;
        double rn=fabs(a.ni[NA]/a.Vi-15)/15, rk=fabs(a.ni[K]/a.Vi-140)/140;
        if(rn>dna)dna=rn; if(rk>dki)dki=rk; }
      printf("%8.1e %6.1f %5.1f %8.2f %8.2f %8.2f %8.3f %+7.2f %7.1f%% %7.1f%%\n",
        NAOTH,SNINS,INSP,pn-140,pk-4.2,pgm,wPa/(RG*TK),dv*100,dna*100,dki*100);
    }
  } else if(!strcmp(mode,"run")){
    /* ---- static boundary forces ---- */
    double R=25e-6, Cm=1e-2, dmem=4e-9;
    printf("# boundary constants\n");
    printf("RT_per_mOsm_Pa %.1f\n", RG*TK);
    for(int i=0;i<3;i++){ double sig[3]={3e-3,1e-2,3e-2}; 
      printf("lysis_tension_mNpm %.0f  dP_Pa %.0f  dOsm_mOsm %.3f\n",sig[i]*1e3,2*sig[i]/R,2*sig[i]/R/(RG*TK)); }
    printf("field_Vpm %.3g  maxwell_stress_Pa %.0f\n",0.088/dmem,0.5*8.854e-12*2.0*pow(0.088/dmem,2));
    double Qc=Cm*0.088*p.aPerL/96485.0*1e3;   /* mmol charge per L cell water */
    printf("charge_to_polarise_uM %.3f  as_frac_of_cation_mM %.3g\n",Qc*1e3,Qc/150.0);
    /* ---- workload combinations ---- */
    Meal mm=m; printf("# combos (5 h)\n wl atp_mmol dATP peakdOsm_mOsm peakPa tension_mNpm dV_pct peakKe peakNae Vm_lo Vm_hi peakClC\n");
    double base=0; double cost[32];
    for(int wl=0; wl<32; wl++){
      St a; initState(&a,&p); double pa,cl,atr,wPa=0,wCl=0,dVm=0,loV=0,hiV=-1,pk=0,pn=0,dv=0,pg=0,po=0;
      int n=(int)(5*3600/0.5);
      for(int i=0;i<n;i++){ step(&a,&p,0.5,&mm,wl,i*0.5/3600.0,&pa,&atr,&cl);
        if(pa>wPa)wPa=pa; if(fabs(cl)>wCl)wCl=fabs(cl);
        double ke=a.ne[K]/a.Ve, na=a.ne[NA]/a.Ve, d=(a.Vi-20)/20;
        double gl=a.ne[GLC]/a.Ve; if(gl>pg)pg=gl;
        double oo=0.8; for(int z2=0;z2<NS;z2++) oo+=a.ne[z2]/a.Ve; if(oo>po)po=oo;
        if(ke>pk)pk=ke; if(na>pn)pn=na; if(fabs(d)>fabs(dv))dv=d;
        if(a.vm<loV)loV=a.vm; if(a.vm>hiV)hiV=a.vm; }
      (void)dVm;
      if(wl==0) base=a.atp; cost[wl]=a.atp-base;
      printf("%2d %9.4f %9.4f %12.4g %9.4g %12.4g %7.3f %8.4f %8.3f %8.3f %9.2f %7.2f %7.2f %8.4g\n",
        wl,a.atp,a.atp-base,wPa/(RG*TK),wPa,wPa*25e-6/2*1e3,dv*100,pk,pn,pg,po,loV*1e3,hiV*1e3,wCl/a.Vi*1e3);
    }
    double sum1=cost[1]+cost[2]+cost[4]+cost[8]+cost[16];
    printf("# subadditivity: sum of singles %.4f  all together %.4f  saving %.1f%%\n",
      sum1,cost[31],100*(sum1-cost[31])/sum1);
    /* ---- gate knockouts, all workloads on ---- */
    printf("# knockouts (all 5 workloads)\ngate|atp|dATP_vs_intact|peakdOsm|tension_mNpm|dV_pct|peakKe|Vm_lo|Vm_hi\n");
    double ia=0;
    for(int g=-1; g<NG; g++){
      Par q=p; if(g>=0) q.on[g]=0;
      St a; initState(&a,&q); double pa,cl,atr,wPa=0,pk=0,dv=0,loV=0,hiV=-1;
      int n=(int)(5*3600/0.5);
      for(int i=0;i<n;i++){ step(&a,&q,0.5,&mm,31,i*0.5/3600.0,&pa,&atr,&cl);
        if(pa>wPa)wPa=pa; double ke=a.ne[K]/a.Ve,d=(a.Vi-20)/20;
        if(ke>pk)pk=ke; if(fabs(d)>fabs(dv))dv=d; if(a.vm<loV)loV=a.vm; if(a.vm>hiV)hiV=a.vm; }
      if(g<0) ia=a.atp;
      printf("%s|%.4f|%+.4f|%.4g|%.4g|%+.3f|%.4f|%.2f|%.2f\n",g<0?"(intact)":GNAME[g],
        a.atp,a.atp-ia,wPa/(RG*TK),wPa*25e-6/2*1e3,dv*100,pk,loV*1e3,hiV*1e3);
    }
  } else if(!strcmp(mode,"rand")){
    int N=argc>2?atoi(argv[2]):800; srand(17);
    printf("n mask atp dOsm tension dV peakKe VmLo\n");
    for(int r=0;r<N;r++){
      Par q=p; int mask=0,c=0;
      for(int i=0;i<NSEC;i++){ int b=rand()&1; q.on[SEC[i]]=b; if(b){mask|=1<<i;c++;} }
      St a; initState(&a,&q); double pa,cl,atr,wPa=0,pk=0,dv=0,lo=0;
      int n=(int)(5*3600/1.0);
      for(int i=0;i<n;i++){ step(&a,&q,1.0,&m,31,i/3600.0,&pa,&atr,&cl);
        if(pa>wPa)wPa=pa; double ke=a.ne[K]/a.Ve,d=(a.Vi-20)/20;
        if(ke>pk)pk=ke; if(fabs(d)>fabs(dv))dv=d; if(a.vm<lo)lo=a.vm; }
      printf("%d %d %.4f %.5g %.5g %+.4f %.4f %.2f\n",c,mask,a.atp,wPa/(RG*TK),wPa*25e-6/2*1e3,dv*100,pk,lo*1e3);
    }
  } else if(!strcmp(mode,"trace")){
    int wl=argc>2?atoi(argv[2]):31;
    Par q=p; St a; initState(&a,&q);
    double pa,cl,atr; int n=(int)(5*3600/1.0), every=n/150;
    printf("t Ke Nae Glce AAbe osm_e Nai Ki Cli Vm dV atpRate dOsm tension pHi\n");
    for(int i=0;i<n;i++){ step(&a,&q,1.0,&m,wl,i/3600.0,&pa,&atr,&cl);
      if(i%every==0){ double oe=0.8; for(int z=0;z<NS;z++) oe+=a.ne[z]/a.Ve;
        printf("%.4f %.4f %.3f %.4f %.4f %.3f %.4f %.3f %.4f %.3f %+.4f %.5g %.5g %.5g %.4f\n",
          i/3600.0,a.ne[K]/a.Ve,a.ne[NA]/a.Ve,a.ne[GLC]/a.Ve,a.ne[AAB]/a.Ve,oe,
          a.ni[NA]/a.Vi,a.ni[K]/a.Vi,a.ni[CL]/a.Vi,a.vm*1e3,(a.Vi-20)/20*100,
          atr/a.Vi*1e3,pa/(RG*TK),pa*25e-6/2*1e3,a.pHi); } }
  } else if(!strcmp(mode,"scan")){
    printf("%8s %10s %10s %9s %9s %9s %9s %9s %9s\n","gCl","gK","lNKCC","Vm5h","Cl5h","Na5h","dV5h%","Vm24h","Cl24h");
    for(double gc=0.05; gc<=8.1; gc*=1.7){
      GCL_OVR=gc; Par r=basePar();
      St a; initState(&a,&r); for(int i=0;i<(int)(5*3600/1.0);i++) step(&a,&r,1.0,0,0,0,0,0,0);
      St b; initState(&b,&r); for(int i=0;i<(int)(24*3600/2.0);i++) step(&b,&r,2.0,0,0,0,0,0,0);
      printf("%8.3f %10.4g %10.4g %9.2f %9.3f %9.3f %+9.3f %9.2f %9.3f\n",
        gc,r.gK,r.lNKCC,a.vm*1e3,a.ni[CL]/a.Vi,a.ni[NA]/a.Vi,(a.Vi-20)/20*100,b.vm*1e3,b.ni[CL]/b.Vi);
    }
  } else if(!strcmp(mode,"zero")){
    St a; initState(&a,&p); double J[NS],I,at,hx;
    double v=solveVm(&a,&p);
    printf("Vm at set point: %.4f mV   (VM0 = %.1f)\n",v*1e3,VM0*1e3);
    fluxes(&a,&p,VM0,J,&I,&at,&hx);
    printf("at VM0 : I=%.4g A  J(umol/L/s):",I); for(int i=0;i<NS;i++) printf(" %s=%.3g",SNAME[i],J[i]/a.Vi*1e3); printf("\n");
    fluxes(&a,&p,v,J,&I,&at,&hx);
    printf("at Vsol: I=%.4g A  J(umol/L/s):",I); for(int i=0;i<NS;i++) printf(" %s=%.3g",SNAME[i],J[i]/a.Vi*1e3); printf("\n");
    double Jr[NS]; metab(&a,&p,Jr);
    printf("metab  :"); for(int i=0;i<NS;i++) printf(" %s=%.3g",SNAME[i],Jr[i]/a.Vi*1e3); printf("\n");
    printf("gNa=%.5g gK=%.5g gKatp=%.5g gCl=%.5g lKCC=%.5g vNKA=%.5g  [Cl]i=%.4f mM  E_Cl=%.2f mV\n",p.gNa,p.gK,p.gKatp,p.gCl,p.lKCC,p.vNKA,ci0[CL],-RTF*log(ce0[CL]/ci0[CL])*1e3);
    for(int mn=0;mn<=30;mn+=5){ St b; initState(&b,&p); int n=(int)(mn*60/1.0);
      for(int i=0;i<n;i++) step(&b,&p,1.0,0,0,0,0,0,0);
      printf("t=%2d min Vm=%8.3f Na=%7.4f K=%8.4f Cl=%7.4f Ke=%7.4f V=%+.4f%%\n",
        mn,b.vm*1e3,b.ni[NA]/b.Vi,b.ni[K]/b.Vi,b.ni[CL]/b.Vi,b.ne[K]/b.Ve,(b.Vi-20)/20*100); }
  } else if(!strcmp(mode,"drift")){
    double hrs=argc>2?atof(argv[2]):5.0;
    for(double dt=0.25; dt<=4.1; dt*=4){
      St a; initState(&a,&p); int n=(int)(hrs*3600/dt);
      double worstPa=0,pa,cl,worstCl=0;
      for(int i=0;i<n;i++){ step(&a,&p,dt,0,0,0,&pa,0,&cl); if(pa>worstPa)worstPa=pa; if(fabs(cl)>worstCl)worstCl=fabs(cl); }
      printf("dt=%4.2f  %4.1f h fast: Vm=%7.2f mV  V=%+6.3f%%  Na=%6.3f K=%6.2f Cl=%6.3f  pHi=%.3f  peakPa=%.3g  peakClC=%.3g umol/L/s\n",
        dt,hrs,a.vm*1e3,(a.Vi-20)/20*100,a.ni[NA]/a.Vi,a.ni[K]/a.Vi,a.ni[CL]/a.Vi,a.pHi,worstPa,worstCl/a.Vi*1e3);
    }
  } else if(!strcmp(mode,"budget")){
    St a; initState(&a,&p); double n0[NS]; for(int i=0;i<NS;i++) n0[i]=a.ni[i];
    double oe0=0.8; for(int i=0;i<NS;i++) oe0+=a.ne[i]/a.Ve;
    equilibrate(&a,&p,30,2.0);
    double oe=0.8; for(int i=0;i<NS;i++) oe+=a.ne[i]/a.Ve;
    printf("Vi %.3f -> %.3f L   osm_e %.2f -> %.2f mOsm\n",20.0,a.Vi,oe0,oe);
    printf("%-6s %10s %10s %10s %10s %10s\n","sp","ni0","ni","d(ni)","ce0","ce");
    double dtot=0;
    for(int i=0;i<NS;i++){ printf("%-6s %10.3f %10.3f %10.3f %10.4f %10.4f\n",SNAME[i],n0[i],a.ni[i],a.ni[i]-n0[i],ce0[i],a.ne[i]/a.Ve); dtot+=a.ni[i]-n0[i]; }
    printf("total intracellular solute change: %.2f mmol\n",dtot);
  } else if(!strcmp(mode,"fit")){
    printf("before: cost=%.5g\n",cost(p,0)); fit(&p);
    St e; double c=cost(p,&e);
    printf("after : cost=%.5g\n  gNa=%.6g gK=%.6g gKatp=%.6g gCl=%.6g vNKA=%.6g\n",c,p.gNa,p.gK,p.gKatp,p.gCl,p.vNKA);
    printf("  Vm=%.2f mV  V=%.4f L  ",e.vm*1e3,e.Vi);
    for(int i=0;i<NS;i++) printf("%s=%.4g ",SNAME[i],e.ni[i]/e.Vi); printf("\n");
    double J[NS],I,at,hx; fluxes(&e,&p,e.vm,J,&I,&at,&hx);
    printf("  ATP=%.4g umol/(L.s)  pHi=%.3f  I=%.3g A\n",at/e.Vi*1e3,e.pHi,I);
    printf("  P={%.6g,%.6g,%.6g,%.6g,%.6g}\n",p.gNa,p.gK,p.gKatp,p.gCl,p.vNKA);
  } else if(!strcmp(mode,"eq")){
    for(double dt=0.2; dt<=8.1; dt*=5){
      equilibrate(&s,&p,48,dt);
      printf("dt=%4.1f  Vm=%7.2f mV  V=%6.3f L  ",dt,s.vm*1e3,s.Vi);
      for(int i=0;i<NS;i++) printf("%s=%.4g ",SNAME[i],s.ni[i]/s.Vi); printf("\n");
      double J[NS],I,at,hx; fluxes(&s,&p,s.vm,J,&I,&at,&hx);
      printf("        ATP=%.4g umol/(L.s)  I=%.3g A  pHi=%.3f\n",at/s.Vi*1e3,I,s.pHi);
    }
  }
  return 0;
}
