import test from "node:test";
import assert from "node:assert/strict";
import { einsatzStarten, aktionenErmitteln, aktionAusfuehren, potVerteilen, spielbaumBauen, riverMultiwayLoesen } from "../src/spiel.mjs";
import { riverLoesen, REGELN } from "../src/kern.mjs";
const nah = (a,b,eps=1e-8) => assert.ok(Math.abs(a-b)<=eps, a+" != "+b);
const start = (stacks, extra={}) => einsatzStarten({ spieler: stacks.map((stack)=>({stack})),pot:30,einheit:1,minBet:1,...extra });
const tun = (s,typ,auf) => aktionAusfuehren(s,{typ,...(auf===undefined?{}:{auf})});
const aTyp = (s) => aktionenErmitteln(s).map((a)=>a.typ);

test("Betgrößen und Pot-Raise nach Call, inklusive Min und All-in",()=>{
  let s=start([100,100],{pot:10,betGroessen:[.5,1],raiseGroessen:[1]});
  assert.deepEqual(aktionenErmitteln(s).filter(a=>a.typ==="bet").map(a=>a.auf),[1,5,10,100]);
  s=tun(s,"bet",5);
  const z=aktionenErmitteln(s).filter(a=>a.typ==="raise").map(a=>a.auf);
  assert.ok(z.includes(10)); // Min-Raise
  assert.ok(z.includes(25)); // Pot 15 + Call 5; Raise auf 5+20
  assert.ok(z.includes(100));
});

test("Kurzer Öffnungs-All-in wird nicht vervollständigt und eröffnet Check nicht neu",()=>{
  let s=start([1000,40,1000],{pot:1000,minBet:100});
  s=tun(s,"check");s=tun(s,"bet",40);
  assert.ok(aktionenErmitteln(s).some(a=>a.typ==="raise"&&a.auf===140));
  assert.throws(()=>tun(s,"raise",100),/zu kleine/);
  s=tun(s,"call");
  assert.deepEqual(aTyp(s),["fold","call"]);
});

test("Kumulierte kurze All-ins eröffnen spielerbezogen und ändern Min-Raise nicht",()=>{
  let s=start([1000,40,100,1000],{pot:1000,minBet:100});
  s=tun(s,"check");s=tun(s,"bet",40);s=tun(s,"raise",100);s=tun(s,"call");
  assert.equal(s.amZug,0);assert.equal(s.volleErhoehung,100);
  assert.ok(aktionenErmitteln(s).some(a=>a.typ==="raise"&&a.auf===200));
  let t=start([1000,150,1000],{pot:1000,minBet:100});
  t=tun(t,"bet",100);t=tun(t,"raise",150);t=tun(t,"call");
  assert.deepEqual(aTyp(t),["fold","call"]);
});

test("Kumulierte kurze Raises nach Bet öffnen für frühere Caller",()=>{
  let s=start([1000,1000,150,200,1000],{pot:1000,minBet:100});
  s=tun(s,"bet",100);s=tun(s,"call");s=tun(s,"raise",150);s=tun(s,"raise",200);s=tun(s,"call");
  assert.equal(s.amZug,0);assert.ok(aTyp(s).includes("raise"));
  s=tun(s,"call");assert.equal(s.amZug,1);assert.ok(aTyp(s).includes("raise"));
  assert.equal(s.volleErhoehung,100);
});

test("Legale fremde Historiengrößen werden auch außerhalb des Grids akzeptiert",()=>{
  const b=spielbaumBauen({spieler:[{stack:10},{stack:10}],pot:10,einheit:.01,minBet:1,betGroessen:[.5],raiseGroessen:[1],historie:["bet 2.37"]});
  assert.equal(b.start.hoehe,237);assert.equal(b.start.amZug,1);
  assert.match(b.start.historie[0],/2.37/);
  assert.throws(()=>spielbaumBauen({spieler:[{stack:10},{stack:10}],pot:10,historie:["call"]}));
});

test("All-in-Call, Sidepots und Rückgabe ungerufener Chips",()=>{
  let s=start([10,20,30]);
  s=tun(s,"bet",10);s=tun(s,"call");s=tun(s,"raise",30);s=tun(s,"call");
  assert.equal(s.amZug,-1);
  const r=potVerteilen(s,[3,2,1]);
  assert.deepEqual(r.auszahlungen,[60,20,10]);
  assert.deepEqual(r.rueckgaben,[0,0,10]);
  assert.equal(r.rake,0);
  assert.deepEqual(r.toepfe.map(p=>p.betrag),[60,20]);
});

test("Gefoldete Beiträge bleiben im Pot, gefoldete beste Hand gewinnt nicht",()=>{
  let s=start([100,100,100],{pot:10});
  s=tun(s,"bet",10);s=tun(s,"call");s=tun(s,"raise",30);s=tun(s,"fold");s=tun(s,"call");
  const r=potVerteilen(s,[999,2,1]);
  assert.deepEqual(r.auszahlungen,[0,80,0]);
});

test("Rake-Cap gilt pro Hand, Rückgaben sind rakefrei",()=>{
  let s=start([10,20,30],{rake:{prozent:5,cap:3}});
  s=tun(s,"bet",10);s=tun(s,"call");s=tun(s,"raise",30);s=tun(s,"call");
  let r=potVerteilen(s,[3,2,1]);
  assert.equal(r.rake,3);assert.deepEqual(r.auszahlungen,[57,20,10]);
  assert.equal(r.bruttoGerufen,80);
  let h=start([100,100],{pot:10,rake:{prozent:20,cap:null}});
  h=tun(h,"bet",30);h=tun(h,"fold");
  r=potVerteilen(h,[1,999]);
  assert.equal(r.rake,2);assert.deepEqual(r.rueckgaben,[30,0]);assert.deepEqual(r.auszahlungen,[38,0]);
});

test("Proportionaler Rake und Hauptpot zuerst sind explizit unterschiedliche Modelle",()=>{
  let s=start([10,20,30],{rake:{prozent:5,cap:3,verteilung:"proportional"}});
  s=tun(s,"bet",10);s=tun(s,"call");s=tun(s,"raise",30);s=tun(s,"call");
  const r=potVerteilen(s,[3,2,1]);
  assert.deepEqual(r.toepfe.map(p=>p.rake),[2,1]);assert.deepEqual(r.auszahlungen,[58,19,10]);
});

test("Rake-Rundung, Cap null versus null Euro und volle Rake",()=>{
  for(const [rundung,wert] of [["ab",0],["naechste",1],["auf",1]]) {
    const s=start([0,0],{pot:19,rake:{prozent:5,cap:null,rundung}});
    assert.equal(potVerteilen(s,[1,0]).rake,wert);
  }
  assert.equal(potVerteilen(start([0,0],{pot:19,rake:{prozent:100,cap:0}}),[1,0]).rake,0);
  assert.equal(potVerteilen(start([0,0],{pot:19,rake:{prozent:100,cap:null}}),[1,0]).rake,19);
});

test("Odd Chips und schon vor dem River bestehende Sidepots",()=>{
  const s=start([0,0,0],{pot:10,oddStart:2});
  assert.deepEqual(potVerteilen(s,[1,1,1]).auszahlungen,[3,3,4]);
  let t=start([0,10,10],{toepfe:[{betrag:30,berechtigt:[0,1,2]},{betrag:20,berechtigt:[1,2]}]});
  t=tun(t,"check");t=tun(t,"check");
  assert.deepEqual(potVerteilen(t,[3,2,1]).auszahlungen,[30,20,0]);
  assert.throws(()=>start([10,10,10],{toepfe:[{betrag:10,berechtigt:[1,2]}]}));
});

test("Chippräzision, unbekannte Rundung und alleiniger Nicht-All-in",()=>{
  assert.throws(()=>start([.005,1],{einheit:.01}));
  assert.throws(()=>start([1,1],{rake:{prozent:5,rundung:"unbekannt"}}));
  const s=start([0,10],{pot:10});
  assert.equal(s.amZug,-1);assert.deepEqual(aktionenErmitteln(s),[]);
});

const modell={board:"Ah7d4c2s9h",spieler:[{range:"AsKd,AcQc",stack:3},{range:"AdJc,KcQh",stack:4},{range:"8d6d,9s9d",stack:4}],
  pot:6,einheit:.01,minBet:1,betGroessen:[.5,1],raiseGroessen:[.5,1],minImmer:false,rake:{prozent:5,cap:1},
  iterationen:1000,zeitlimitMs:15000,seed:123,chanceModus:"exakt"};

test("Multiway-CFR mit Rake erhält EV-Masse und misst einzelne Best Responses",()=>{
  const r=riverMultiwayLoesen(modell);
  assert.equal(r.spieler,3);assert.equal(r.chanceExakt,true);assert.equal(r.szenarien,8);
  nah(r.rootEV.reduce((a,b)=>a+b,0)+r.erwarteterRake,r.pot);
  assert.ok(r.erwarteterRake>0);assert.equal(r.exploitability,null);
  r.besteEV.forEach((v,i)=>assert.ok(v>=r.rootEV[i]-1e-8));
  nah(r.nashConv,r.verbesserungen.reduce((a,b)=>a+b,0));
  for(const k of r.knoten)for(const h of k.haende){
    nah(h.haeufigkeiten.reduce((a,b)=>a+b,0),1);
    assert.ok(h.ev.every(v=>v===null||Number.isFinite(v)));
    const fold=k.aktionen.indexOf("Fold");
    if(fold>=0&&h.ev[fold]!==null)nah(h.ev[fold],0);
  }
});

test("Vollständiges generisches CFR stimmt im Referenzspiel mit 0.1-Kern überein",()=>{
  const a={board:"Ah7d4c2s9h",oop:"AsKd,AcQc,KsQd,8c6c",ip:"AdJc,KcQh,8d6d,9s9d",pot:10,bet:5,stack:5,
    iterationen:2000,toleranz:0,zeitlimitMs:15000};
  const alt=riverLoesen(a),neu=riverMultiwayLoesen({board:a.board,spieler:[{range:a.oop,stack:5},{range:a.ip,stack:5}],
    pot:10,einheit:.01,minBet:1,betGroessen:[.5],raiseGroessen:[1],minImmer:false,allIn:false,raises:false,
    iterationen:2000,zeitlimitMs:15000,trainingModus:"voll",chanceModus:"exakt"});
  nah(neu.rootEV[0],alt.oopEV,1e-6);
  nah(neu.exploitability,alt.exploitability,1e-6);
});

test("Stochastisches Training ist bei gleichem Seed reproduzierbar",()=>{
  const a=riverMultiwayLoesen(modell),b=riverMultiwayLoesen(modell);
  assert.deepEqual(a.rootEV,b.rootEV);
  assert.deepEqual(a.verbesserungen,b.verbesserungen);
});

test("Blockerbedingte winzige gemeinsame Gewichte bleiben erhalten",()=>{
  const r=riverMultiwayLoesen({...modell,board:"2c4d6h8sTc",spieler:[{range:"AsKs:1,AhQh:1e-200",stack:1},{range:"AsAh:1,KsQd:1e-200",stack:1}],
    pot:10,einheit:1,minBet:1,rake:{prozent:0}});
  assert.equal(r.szenarien,1);assert.ok(r.rootEV[0]>9);
});

test("Sampling ist ausdrücklich markiert und wird nicht automatisch unterstellt",()=>{
  const r=riverMultiwayLoesen({...modell,chanceModus:"sampling",szenarien:5});
  assert.equal(r.chanceExakt,false);assert.ok(r.szenarien<=5);
  assert.throws(()=>riverMultiwayLoesen({...modell,chanceModus:"auto"}));
});

test("Neun Spieler mit bekannten Händen und nur Showdown sind möglich",()=>{
  const haende=["AsAh","KsKh","QsQh","JsJh","TsTh","9s9h","8s8h","7s7h","6s6h"];
  const r=riverMultiwayLoesen({...modell,board:"2c3d4c5d2d",spieler:haende.map(range=>({range,stack:0})),pot:90,einheit:1,rake:{prozent:0}});
  assert.equal(r.spieler,9);assert.equal(r.iterationen,0);assert.equal(r.knoten.length,0);nah(r.rootEV.reduce((a,b)=>a+b,0),90);
  assert.equal(r.maxVerbesserung,0);
});

test("Ressourcenüberschreitung liefert Fehler und keinen abgeschnittenen Baum",()=>{
  assert.throws(()=>spielbaumBauen({spieler:[{stack:1000},{stack:1000},{stack:1000}],pot:1,einheit:1,minBet:1}),/Budget|Spielbaum/);
  assert.throws(()=>riverMultiwayLoesen({...modell,szenarien:0}),/Szenarienzahl/);
  assert.equal(REGELN.multiwayKnotenMax,12000);
});


test("Physisch unmögliche Anfangspot-Berechtigungen werden abgelehnt",()=>{
  assert.throws(()=>start([0,0,0],{toepfe:[{betrag:10,berechtigt:[0,1]},{betrag:20,berechtigt:[1,2]}]}),/Hauptpot/);
  assert.throws(()=>start([0,0,0],{toepfe:[{betrag:10,berechtigt:[0,1,2]},{betrag:10,berechtigt:[0,1]},{betrag:10,berechtigt:[1,2]}]}),/geschachtelt/);
  assert.throws(()=>start([0,0,0],{toepfe:[{betrag:10,berechtigt:[0,1]}]}),/Hauptpot/);
});

test("Root-EV nach historischer Aktion behandelt frühere River-Beiträge als versunken",()=>{
  const r=riverMultiwayLoesen({board:"2c4d6h8sTc",spieler:[{range:"AsAh",stack:10},{range:"KcKd",stack:10}],
    pot:10,einheit:1,minBet:1,historie:["bet 3","call"],rake:{prozent:0},iterationen:100});
  assert.equal(r.knoten.length,0);assert.deepEqual(r.rootEV,[16,0]);assert.equal(r.pot,16);
});

test("Drei einseitige Best Responses entsprechen vollständiger Pure-Policy-Enumeration", async () => {
  const { bereichLesen, kartenLesen, handwert } = await import("../src/kern.mjs");
  const m = {
    board: "2c4d7h9sTc",
    spieler: [
      { range: "AcKd:2,KhQd:1", stack: 4 },
      { range: "AdQc:1,KhJd:3", stack: 4 },
      { range: "9c9h:1,KcTd:4", stack: 4 }
    ],
    pot: 6, einheit: 1, minBet: 1,
    betGroessen: [0.5], raiseGroessen: [1],
    minImmer: false, allIn: false, raises: false,
    rake: { prozent: 10, cap: 2 },
    iterationen: 2000, zeitlimitMs: 15000, chanceModus: "exakt"
  };
  const b = spielbaumBauen(m), r = riverMultiwayLoesen(m);
  const board = kartenLesen(m.board);
  const ranges = m.spieler.map(p => bereichLesen(p.range, board));
  const deals = [];
  function enumerieren(p, cards, hands, w) {
    if (p === 3) { deals.push({ hands, w }); return; }
    for (let h = 0; h < ranges[p].length; h++) {
      const c = ranges[p][h];
      if (c.karten.some(x => cards.includes(x))) continue;
      enumerieren(p + 1, [...cards, ...c.karten], [...hands, h], w * c.gewicht);
    }
  }
  enumerieren(0, board, [], 1);
  assert.equal(deals.length, 6);
  const z = deals.reduce((s, d) => s + d.w, 0);
  deals.forEach(d => { d.w /= z; });
  const sigma = new Map(r.knoten.map(k => [k.id, k.haende.map(h => h.haeufigkeiten)]));
  const payoff = deals.map(d => new Map(b.knoten.filter(k => k.s.amZug < 0).map(k => {
    const strengths = d.hands.map((h, p) => handwert([...board, ...ranges[p][h].karten]));
    const val = potVerteilen(k.s, strengths);
    return [k.id, val.auszahlungen.map((v, p) =>
      (v - k.s.beitrag[p] + b.start.beitrag[p]) * m.einheit)];
  })));
  function erwartung(ziel, policy) {
    let gesamt = 0;
    for (let d = 0; d < deals.length; d++) {
      function besuchen(id) {
        const k = b.knoten[id];
        if (k.s.amZug < 0) return payoff[d].get(id)[ziel];
        const p = k.s.amZug, h = deals[d].hands[p];
        if (policy && p === ziel) return besuchen(k.kinder[policy.get(id)[h]]);
        return k.kinder.reduce((v, child, a) =>
          v + sigma.get(id)[h][a] * besuchen(child), 0);
      }
      gesamt += deals[d].w * besuchen(0);
    }
    return gesamt;
  }
  for (let p = 0; p < 3; p++) {
    nah(erwartung(p, null), r.rootEV[p]);
    const own = b.knoten.filter(k => k.s.amZug === p);
    assert.ok(own.every(k => k.aktionen.length === 2));
    const slots = own.length * ranges[p].length;
    assert.equal(2 ** slots, 256);
    let best = -Infinity;
    for (let mask = 0; mask < 2 ** slots; mask++) {
      const policy = new Map(own.map((k, nodeIndex) => [k.id,
        ranges[p].map((_, h) => (mask >> (nodeIndex * ranges[p].length + h)) & 1)]));
      best = Math.max(best, erwartung(p, policy));
    }
    nah(best, r.besteEV[p]);
  }
});
