import test from "node:test";
import assert from "node:assert/strict";
import { OutcomeLerner } from "../src/mccfr.mjs";

test("Outcome-Updates entsprechen Vollbaum-CFR für drei Spieler mit 0/1-Profilen", () => {
  const actors = [0, 1, 2, 0], eps = .4, deals = [];
  for (let a=0;a<4;a++) for(let b=0;b<4;b++) for(let c=0;c<4;c++)
    if(a!==b&&a!==c&&b!==c) deals.push([a,b,c]);
  const pc=1/deals.length, key=(d,h)=>`${actors[h.length]}:${d[actors[h.length]]}:${h.join("")}`;
  const policy=(t,d,h)=>{const v=(t+2*d[actors[h.length]]+h.reduce((s,a)=>s+a,0)+h.length)%5;return[v/4,1-v/4];};
  const payoff=(d,h)=>d.map((c,i)=>(c+1)*(h[i]?2:-1)+(h[3]?(i===0?3:-2):0));
  const game={terminal:s=>s.h.length===4,spieler:s=>actors[s.h.length],aktionen:()=>[0,1],
    information:s=>key(s.d,s.h),folge:(s,a)=>({d:s.d,h:[...s.h,a]}),nutzen:(s,p)=>payoff(s.d,s.h)[p]};
  const expectedR=new Map(),observedR=new Map(),expectedS=new Map(),observedS=new Map();
  const add=(map,k,a,v)=>{if(!map.has(k))map.set(k,[0,0]);map.get(k)[a]+=v;};
  for(let t=0;t<2;t++){
    const initial=new Map();
    function full(d,h,reach){
      if(h.length===4)return payoff(d,h);
      const p=actors[h.length],sigma=policy(t,d,h),children=[];initial.set(key(d,h),sigma);
      for(let a=0;a<2;a++){const next=[...reach];next[p]*=sigma[a];children.push(full(d,[...h,a],next));}
      const value=[0,1,2].map(i=>sigma[0]*children[0][i]+sigma[1]*children[1][i]);
      const other=reach.reduce((v,r,i)=>i===p?v:v*r,1);
      for(let a=0;a<2;a++){
        add(expectedR,key(d,h),a,pc*other*(children[a][p]-value[p]));
        add(expectedS,key(d,h),a,pc*reach[p]*sigma[a]);
      }
      return value;
    }
    for(const d of deals)full(d,[],[1,1,1]);
    assert.equal(initial.size,60);
    function everyPath(d,h,forced,qPath){
      if(h.length<4){
        const q=policy(t,d,h).map(s=>(1-eps)*s+eps/2);
        everyPath(d,[...h,0],[...forced,q[0]/2],qPath*q[0]);
        everyPath(d,[...h,1],[...forced,q[0]+q[1]/2],qPath*q[1]);return;
      }
      const l=new OutcomeLerner({spielerzahl:3,infosMax:100,schritteMax:4,exploration:eps});
      for(const[k,sigma]of initial)l.eintrag(k,2).regret.set(sigma);
      let at=0;l.episode(game,{d,h:[]},()=>{assert.ok(at<forced.length);return forced[at++];});assert.equal(at,4);
      for(const[k,sigma]of initial){const i=l.eintrag(k,2,false);for(let a=0;a<2;a++){
        add(observedR,k,a,pc*qPath*(i.regret[a]-sigma[a]));add(observedS,k,a,pc*qPath*i.summe[a]);
      }}
    }
    for(const d of deals)everyPath(d,[],[],1);
  }
  const error=(a,b)=>Math.max(...[...a].flatMap(([k,v])=>v.map((x,j)=>Math.abs(x-b.get(k)[j]))));
  assert.ok(error(expectedR,observedR)<1e-10);assert.ok(error(expectedS,observedS)<1e-10);
});

test("Kuhn-Poker: gelernte Strategie gegen alle 64 Pure Policies je Spieler",()=>{
  const deals=[];for(let a=0;a<3;a++)for(let b=0;b<3;b++)if(a!==b)deals.push([a,b]);
  const terminal=h=>["pp","bp","bb","pbp","pbb"].includes(h),actor=h=>h===""||h==="pb"?0:1;
  const u0=(d,h)=>h==="bp"?1:h==="pbp"?-1:(d[0]>d[1]?1:-1)*(h.endsWith("bb")?2:1);
  const game={terminal:s=>terminal(s.h),spieler:s=>actor(s.h),aktionen:()=>[0,1],
    information:s=>`${actor(s.h)}:${s.d[actor(s.h)]}:${s.h}`,
    folge:(s,a)=>({d:s.d,h:s.h+(a?"b":"p")}),nutzen:(s,p)=>u0(s.d,s.h)*(p===0?1:-1)};
  const pureKeys=[[],[]];for(let c=0;c<3;c++){
    for(const h of["","pb"])pureKeys[0].push(`0:${c}:${h}`);
    for(const h of["p","b"])pureKeys[1].push(`1:${c}:${h}`);
  }
  // Unabhängiger Evaluator: verwendet keine Spielfolge oder Nutzenfunktion des Adapters.
  function evaluate(policy){
    function ev(d,h="",target=-1,bits=0){
      if(["pp","bp","bb","pbp","pbb"].includes(h)){
        if(h==="bp")return 1;if(h==="pbp")return-1;
        return(d[0]>d[1]?1:-1)*(h.endsWith("bb")?2:1);
      }
      const p=h===""||h==="pb"?0:1,k=`${p}:${d[p]}:${h}`;let sigma;
      if(p===target){const index=pureKeys[p].indexOf(k);assert.ok(index>=0);const a=(bits>>index)&1;sigma=[1-a,a];}
      else sigma=policy(k);
      return sigma[0]*ev(d,h+"p",target,bits)+sigma[1]*ev(d,h+"b",target,bits);
    }
    const value=deals.reduce((sum,d)=>sum+ev(d),0)/6;
    const br=[0,1].map(p=>Math.max(...Array.from({length:64},(_,bits)=>deals.reduce((sum,d)=>sum+ev(d,"",p,bits)*(p===0?1:-1),0)/6)));
    return{value,br,nashConv:br[0]+br[1]};
  }
  const equilibrium=k=>{const[ps,cs,h]=k.split(":"),p=Number(ps),c=Number(cs);
    const bet=p===0?(h===""?[1/3,0,1][c]:[0,2/3,1][c]):(h==="p"?[1/3,0,1][c]:[0,1/3,1][c]);return[1-bet,bet];};
  const known=evaluate(equilibrium);assert.ok(Math.abs(known.value+1/18)<1e-12);assert.ok(Math.abs(known.nashConv)<1e-12);
  let seed=20261130;const rng=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return(seed>>>0)/4294967296;};
  const l=new OutcomeLerner({spielerzahl:2,infosMax:100,schritteMax:3,exploration:.6});
  for(let t=0;t<500000;t++)l.episode(game,{d:deals[Math.floor(rng()*6)],h:""},rng);
  const r=evaluate(k=>l.strategie(k,2,true));
  assert.ok(r.nashConv<.02,JSON.stringify(r));assert.ok(Math.abs(r.value+1/18)<.01,JSON.stringify(r));
});

test("Speicherabbruch erzeugt keine halben Lernupdates",()=>{
  const l=new OutcomeLerner({spielerzahl:2,infosMax:1,schritteMax:3,exploration:.6});
  const g={terminal:s=>s>=2,spieler:s=>s%2,aktionen:()=>[0,1],information:s=>String(s),folge:s=>s+1,nutzen:()=>1};
  assert.throws(()=>l.episode(g,0,()=>.5),e=>e.code==="INFO_BUDGET");
  assert.equal(l.episoden,0);assert.deepEqual([...l.eintrag("0",2,false).summe],[0,0]);
  assert.deepEqual([...l.eintrag("0",2,false).regret],[0,0]);
});
