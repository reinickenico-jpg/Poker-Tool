import { performance } from "node:perf_hooks";
import { riverLoesen, equityBerechnen, icmBerechnen } from "../src/kern.mjs";
import os from "node:os";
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
daten.peakRssBytes = process.resourceUsage().maxRSS * (process.platform === "darwin" ? 1 : 1024);
console.log(JSON.stringify(daten, null, 2));
