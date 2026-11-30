import test from "node:test";
import assert from "node:assert/strict";
import { kartenLesen } from "../src/kern.mjs";
import { holdemStarten, holdemAktionen, holdemAktion, holdemStrasseWechseln, holdemTerminal, holdemAbrechnen,
  holdemInformation, holdemLoesen, holdemPruefen, positionen } from "../src/holdem.mjs";
const nah=(a,b,eps=1e-8)=>assert.ok(Math.abs(a-b)<eps,a+" != "+b);
const modell={strasse:"preflop",board:"",spieler:[{stack:400,range:"AsKs,AcQc"},{stack:10,range:"AdKc,QdQh"},{stack:100,range:"AhKd,JsTs"}],
  hero:2,heroHand:"AhKd",einheit:.01,bigBlind:1,smallBlind:.5,minImmer:false,betGroessen:[.5],raiseGroessen:[1],
  openGroessen:[2.5],rake:{prozent:5,cap:3},episoden:1000,auswertungen:64,zeitlimitMs:15000,seed:20261130};
const tun=(s,typ,betrag)=>holdemAktion(s,{typ,...(betrag===undefined?{}:{auf:Math.round(betrag/s.runde.modell.einheit)})});

test("Preflop: BTN zuerst, Blinds live, Open 2.5 BB und BB-Option",()=>{
  let s=holdemStarten(modell);assert.equal(s.runde.amZug,2);assert.deepEqual(s.runde.beitrag,[50,100,0]);
  assert.deepEqual(s.runde.rest,[39950,900,10000]);assert.ok(holdemAktionen(s).some(a=>a.auf===250));
  s=tun(s,"call");assert.equal(s.runde.amZug,0);s=tun(s,"call");assert.equal(s.runde.amZug,1);
  assert.ok(holdemAktionen(s).some(a=>a.typ==="check"));assert.ok(holdemAktionen(s).some(a=>a.typ==="raise"));
  s=tun(s,"check");assert.equal(s.runde.amZug,-1);assert.equal(holdemTerminal(s),false);
});
test("Heads-up: Button ist SB; Reihenfolge wechselt nach dem Flop",()=>{
  let s=holdemStarten({...modell,spieler:modell.spieler.slice(0,2)});assert.equal(s.runde.amZug,0);
  s=tun(s,"call");s=tun(s,"check");s=holdemStrasseWechseln(s,"2c 3d 4h");
  assert.equal(s.phase,1);assert.equal(s.runde.amZug,1);assert.equal(s.runde.hoehe,0);
  assert.deepEqual(s.runde.beitrag,[0,0]);assert.equal(s.runde.modell.grundtoepfe[0].betrag,200);
});
test("Heads-up-Split: ungerader Chip geht an den ersten Sitz links vom Button",()=>{
  let s=holdemStarten({...modell,strasse:"river",board:"TcJdQhKsAc",spieler:[{stack:10},{stack:10}],pot:5,einheit:1,bigBlind:2,rake:{prozent:0}});
  s=tun(s,"check");s=tun(s,"check");
  assert.deepEqual(holdemAbrechnen(s,[kartenLesen("2c3d"),kartenLesen("4c5d")]).auszahlungen,[2,3]);
});
test("Sechs bis neun Sitze, gefoldete Positionen und Postflop-Button",()=>{
  assert.deepEqual(positionen(6),["SB","BB","UTG","HJ","CO","BTN"]);
  for(const n of[6,9]){
    const spieler=Array.from({length:n},(_,i)=>({stack:100,gefoldet:i>=2&&i<n-1}));
    assert.equal(holdemStarten({...modell,spieler}).runde.amZug,n-1);
    assert.equal(holdemStarten({...modell,strasse:"flop",board:"2c3d4h",pot:5,spieler}).runde.amZug,0);
  }
});
test("Ante ist Dead Money und Big-Blind-Ante reserviert den Live-Blind zuerst",()=>{
  const a=holdemStarten({...modell,ante:.25});assert.deepEqual(a.runde.beitrag,[50,100,0]);
  assert.equal(a.runde.modell.grundtoepfe[0].betrag,75);assert.equal(a.runde.hoehe,100);
  const b=holdemStarten({...modell,ante:1,anteModus:"bb",spieler:[{stack:100},{stack:1.25},{stack:100}]});
  assert.equal(b.runde.beitrag[1],100);assert.equal(b.runde.modell.grundtoepfe[0].betrag,25);
  assert.throws(()=>holdemStarten({...modell,ante:1,spieler:[{stack:.5},{stack:20},{stack:30}]}),/Einzelantes/);
});
test("Untervoller Big Blind verlangt von allein verbleibendem Gegner keine Zusatzchips",()=>{
  const s=holdemStarten({...modell,spieler:[{stack:100},{stack:.25}]});assert.equal(s.runde.amZug,-1);
  const t=holdemStrasseWechseln(s,"2c3d4h");assert.deepEqual(t.runde.rest,[9975,0]);
  assert.equal(t.runde.modell.grundtoepfe[0].betrag,50);
});
test("100/400/10 BB: Sidepots 30 und 180, Rückgabe 300, alle Streets",()=>{
  let s=holdemStarten({...modell,rake:{prozent:5,cap:3}});
  s=tun(s,"raise",100);s=tun(s,"raise",400);s=tun(s,"call");assert.equal(s.runde.amZug,-1);
  assert.equal(holdemTerminal(s),false);
  s=holdemStrasseWechseln(s,"2c3d4h");assert.equal(s.runde.rest[0],30000);
  assert.deepEqual(s.runde.modell.grundtoepfe.map(p=>p.betrag),[3000,18000]);
  s=holdemStrasseWechseln(s,"2c3d4h8s");s=holdemStrasseWechseln(s,"2c3d4h8s9c");assert.ok(holdemTerminal(s));
  const r=holdemAbrechnen(s,[kartenLesen("KcKd"),kartenLesen("QcQd"),kartenLesen("AsAd")]);
  assert.equal(r.rake,300);assert.deepEqual(r.auszahlungen,[0,0,20700]);
  assert.equal(r.auszahlungen.reduce((a,b)=>a+b,0)+s.runde.rest[0]+r.rake,51000);
});
test("No flop, no drop und einmaliges Rake-Cap statt Abzug pro Street",()=>{
  let s=holdemStarten(modell);s=tun(s,"fold");s=tun(s,"fold");assert.ok(holdemTerminal(s));
  const h=[kartenLesen("AsKs"),kartenLesen("AdKc"),kartenLesen("AhKd")];
  assert.equal(holdemAbrechnen(s,h).rake,0);
  s={...s,keinFlopKeinRake:false};assert.equal(holdemAbrechnen(s,h).rake,5);
});
test("Streetwechsel setzt Aktionsrechte zurück und bewahrt gefoldete Chips",()=>{
  let s=holdemStarten(modell);s=tun(s,"raise",2.5);s=tun(s,"call");s=tun(s,"fold");
  s=holdemStrasseWechseln(s,"2c3d4h");assert.equal(s.runde.amZug,0);assert.deepEqual(s.runde.gefoldet,[false,true,false]);
  assert.equal(s.runde.modell.grundtoepfe.reduce((x,p)=>x+p.betrag,0),600);
  assert.ok(holdemAktionen(s).some(a=>a.typ==="bet"));assert.deepEqual(s.runde.letzteAktion,[null,null,null]);
});
test("Infosets und Aktionen enthalten keine gegnerischen oder künftigen Karten",()=>{
  const s=holdemStarten(modell), h=kartenLesen("AhKd");
  const fremdA={...s,gegnerKarten:kartenLesen("AsKs"),runout:kartenLesen("2c3d4h8s9c")};
  const fremdB={...s,gegnerKarten:kartenLesen("JcTc"),runout:kartenLesen("5c6d7hQs9h")};
  assert.equal(holdemInformation(fremdA,h,2),holdemInformation(fremdB,h,2));
  assert.deepEqual(holdemAktionen(fremdA),holdemAktionen(fremdB));
});
test("Outcome-Solver besucht alle Streets und behält getrennte effektive Stacks",()=>{
  const a=holdemLoesen(modell),b=holdemLoesen(modell);
  assert.deepEqual(a.besuchteStrassen,["preflop","flop","turn","river"]);assert.equal(a.gtoNachweis,false);
  assert.deepEqual(a.stacks.map(s=>s.effektivMitHero),[100,10,100]);assert.equal(a.heroPosition,"BTN");
  assert.deepEqual(a.aktionen,b.aktionen);nah(a.aktionen.reduce((s,a)=>s+a.haeufigkeit,0),1);
  assert.deepEqual(a.aktionen.find(a=>a.typ==="fold").intervall95,[0,0]);assert.ok(a.rootBesuche>0);
  assert.equal(a.heroRangeKombos,2);assert.ok(a.ungelerntAnteil>=0&&a.ungelerntAnteil<=1);
});
test("Jede Street ist eigener Einstieg; keine falsche Hero-Position oder bekannte Zukunft",()=>{
  for(const[strasse,board]of[["flop","2c3d4h"],["turn","2c3d4h8s"],["river","2c3d4h8s9c"]]){
    const r=holdemLoesen({...modell,strasse,board,pot:6,hero:0,heroHand:"AsKs",episoden:200});
    assert.equal(r.strasse,strasse);assert.ok(r.aktionen.every(a=>Number.isFinite(a.ev)));
  }
  assert.throws(()=>holdemLoesen({...modell,hero:0}),/am Zug/);
  assert.throws(()=>holdemLoesen({...modell,heroHand:"AcAd"}),/Modellrange/);
  assert.throws(()=>holdemStarten({...modell,strasse:"turn",board:"2c3d4h"}),/passen/);
});
test("Modellimport lehnt abweichenden Hauptpot und nicht darstellbare Optionen ab",()=>{
  const post={...modell,strasse:"river",board:"2c3d4h8s9c",hero:0,heroHand:"AsKs",pot:6};
  assert.throws(()=>holdemPruefen({...post,toepfe:[{betrag:17,berechtigt:[0,1,2]}]}),/Hauptpot/);
  assert.throws(()=>holdemPruefen({...modell,pot:1.5}),/Preflop/);
  assert.throws(()=>holdemPruefen({...modell,chanceModus:"sampling"}),/Optionen/);
  assert.throws(()=>holdemPruefen({...modell,spieler:modell.spieler.map(p=>({...p,gefoldet:"false"}))}),/Spielerstatus/);
});
test("Importprüfung lehnt gemeinsame Kartenkonflikte auch bei Heros konkreter Hand ab",()=>{
  const m={...modell,strasse:"river",board:"2c3d4h8s9c",pot:6,hero:1,heroHand:"AsQs",
    spieler:[{stack:100,range:"AsKs"},{stack:100,range:"AsQs"}]};
  assert.throws(()=>holdemPruefen(m),/gemeinsam nicht möglich/);
  // Das Gesamtmodell ist möglich mit AhQh, die konkrete Hero-Hand AsQs aber nie.
  assert.throws(()=>holdemPruefen({...m,spieler:[m.spieler[0],{stack:100,range:"AsQs,AhQh"}]}),/gemeinsam nicht möglich/);
});
