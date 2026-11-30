import { performance } from "node:perf_hooks";
import { riverLoesen, equityBerechnen, icmBerechnen } from "../src/kern.mjs";
import os from "node:os";
import { riverMultiwayLoesen } from "../src/spiel.mjs";
import { holdemLoesen } from "../src/holdem.mjs";
const daten = { runtime: process.version, os: process.platform, cpu: os.cpus()[0]?.model, messungen: [] };
function messen(name, fn) {
  const start = performance.now(), result = fn();
  daten.messungen.push({ name, dauerMs: performance.now() - start, ergebnis: result });
}
messen("River: 4 x 4 Kombinationen", () => {
  const r = riverLoesen({ board: "Ah7d4c2s9h", oop: "AsKd,AcQc,KsQd,8c6c", ip: "AdJc,KcQh,8d6d,9s9d",
    pot: 10, bet: 5, stack: 20, iterationen: 6000, toleranz: 0.001 });
  return { iterationen: r.iterationen, exploitabilityPot: r.exploitabilityPot };
});
messen("Equity: AA gegen KK, 20.000 Samples", () => equityBerechnen({ hero: "AsAh", gegner: ["KsKh"], samples: 20000, seed: 12 }));
messen("ICM: 12 Spieler", () => icmBerechnen(Array.from({ length: 12 }, (_, i) => 12000 - i * 500), [50, 30, 20, 10]));
messen("Multiway-River: 3 Spieler, 2 Größen, Raises und Rake", () => {
  const r=riverMultiwayLoesen({board:"Ah7d4c2s9h",spieler:[{range:"AsKd,AcQc",stack:5},{range:"AdJc,KcQh",stack:6},{range:"8d6d,9s9d",stack:6}],
    pot:6,einheit:.01,minBet:1,betGroessen:[.5,1],raiseGroessen:[.5,1],minImmer:false,rake:{prozent:5,cap:1},iterationen:100000});
  return {iterationen:r.iterationen,maxVerbesserungPot:r.maxVerbesserungPot,erwarteterRake:r.erwarteterRake,knoten:r.knotenAnzahl};
});
messen("Alle Streets: BTN 100, SB 400, BB 10; Online-Outcome-Sampling", () => {
  const r=holdemLoesen({strasse:"preflop",board:"",spieler:[{stack:400,range:"AsKs,AcQc"},{stack:10,range:"AdKc,QdQh"},{stack:100,range:"AhKd,JsTs"}],
    hero:2,heroHand:"AhKd",bigBlind:1,smallBlind:.5,einheit:.01,minImmer:false,openGroessen:[2.5],betGroessen:[.5],raiseGroessen:[1],
    rake:{prozent:5,cap:3},episoden:20000,auswertungen:512});
  return {episoden:r.episoden,infos:r.infos,rootBesuche:r.rootBesuche,ungelerntAnteil:r.ungelerntAnteil,stopGrund:r.stopGrund,gtoNachweis:r.gtoNachweis};
});
daten.peakRssBytes = process.resourceUsage().maxRSS * (process.platform === "darwin" ? 1 : 1024);
console.log(JSON.stringify(daten, null, 2));
