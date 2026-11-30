import test from 'node:test';
import assert from 'node:assert/strict';
import { REGELN, karteText, kartenLesen, bereichLesen, handwert, zufall, equityBerechnen, icmBerechnen, riverLoesen, handverlaufLesen } from '../src/kern.mjs';

const k = kartenLesen;
const nah = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, a + " ≠ " + b);

test("Kartenformate und doppelte Karten", () => {
  assert.deepEqual(k("K♣ Q♦ 10♥"), k("KcQdTh"));
  assert.throws(() => k("As As"));
  assert.throws(() => k("As ??"));
  assert.throws(() => handwert([0, 0, 1, 2, 3]));
});

test("Range-Klassen, Gewichte, Plus und Blocker", () => {
  assert.equal(bereichLesen("AA").length, 6);
  assert.equal(bereichLesen("AKs").length, 4);
  assert.equal(bereichLesen("KQo").length, 12);
  assert.equal(bereichLesen("AK").length, 16);
  assert.equal(bereichLesen("QQ+").length, 18);
  assert.equal(bereichLesen("AJs+").length, 12);
  assert.equal(bereichLesen("random").length, 1326);
  assert.equal(bereichLesen("random", k("As Kd")).length, 1225);
  assert.equal(bereichLesen("AA", k("As")).length, 3);
  assert.equal(bereichLesen("Ks Kh:0.5")[0].gewicht, 0.5);
  assert.throws(() => bereichLesen("AA,AA"));
  assert.throws(() => bereichLesen("AKs:0"));
  assert.throws(() => bereichLesen("AJs:-1"));
  assert.throws(() => bereichLesen("AKs:Infinity"));
  assert.throws(() => bereichLesen("32x"));
});

test("Alle neun Kategorien in der richtigen Reihenfolge", () => {
  const haende = ["Ac Jd 9h 6s 3c", "Ac Ad 9h 6s 3c", "Ac Ad 9h 9s 3c",
    "Ac Ad Ah 6s 3c", "Ac 2d 3h 4s 5c", "Ac Jc 9c 6c 3c",
    "Ac Ad Ah 6s 6c", "Ac Ad Ah As 3c", "9c Tc Jc Qc Kc"];
  const werte = haende.map((h) => handwert(k(h)));
  for (let i = 1; i < werte.length; i++) assert.ok(werte[i] > werte[i - 1]);
});

test("Wheel, Doppel-Drilling, drei Paare und relevante Kicker", () => {
  assert.ok(handwert(k("2c 3d 4h 5s 6c")) > handwert(k("Ac 2d 3h 4s 5c")));
  nah(handwert(k("Ac Ad Ah Kc Kd Kh 2s")), handwert(k("Ac Ad Ah Kc Kd")));
  nah(handwert(k("Ac Ad Kc Kd Qc Qd 2s")), handwert(k("Ac Ad Kc Kd Qc")));
  // Regression: Zusätzliche Kicker unter dem besten Kicker zählen bei Quads nicht.
  nah(handwert(k("Ac Ad Ah As Kc Qd 2h")), handwert(k("Ac Ad Ah As Kd Jh 3c")));
  nah(handwert(k("Ac Kc Qc Jc Tc 2d 3h")), handwert(k("Ac Kc Qc Jc Tc")));
});

test("Sieben-Karten-Bewertung entspricht bester Fünfer-Auswahl", () => {
  const rng = zufall(101);
  for (let versuch = 0; versuch < 200; versuch++) {
    const deck = Array.from({ length: 52 }, (_, i) => i);
    for (let i = 0; i < 7; i++) {
      const j = i + Math.floor(rng() * (52 - i));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    const sieben = deck.slice(0, 7);
    let best = -Infinity;
    for (let a = 0; a < 6; a++) for (let b = a + 1; b < 7; b++)
      best = Math.max(best, handwert(sieben.filter((_, i) => i !== a && i !== b)));
    nah(handwert(sieben), best);
  }
});

test("Exakte River-Equity: Sieg, Niederlage und geteilter Pot", () => {
  const grund = { hero: "As Ah", board: "2c 4d 7h 9s Tc" };
  nah(equityBerechnen({ ...grund, gegner: ["Kc Kd"] }).equity, 1);
  nah(equityBerechnen({ ...grund, gegner: ["Ts Th"] }).equity, 0);
  const split = equityBerechnen({ hero: "2c 3d", board: "As Ks Qs Js Ts", gegner: ["4c5d"] });
  nah(split.equity, 0.5);
  nah(split.split, 1);
  const multi = equityBerechnen({ hero: "2c3d", board: "AsKsQsJsTs", gegner: ["4c5d", "6c7d"] });
  nah(multi.equity, 1 / 3);
  assert.equal(multi.methode, "Exakte River-Enumeration");
});

test("Gewichtete Equity und gemeinsame Kartenkonflikte", () => {
  const e = equityBerechnen({ hero: "AsAh", board: "2c4d7h9sTc", gegner: ["KcKd:3,TsTh:1"] });
  nah(e.equity, 0.75);
  assert.throws(() => equityBerechnen({ hero: "AsAh", board: "2c4d7h9sTc", gegner: ["KcKd", "KcQd"] }));
  assert.throws(() => equityBerechnen({ hero: "AsAh", board: "As4d7h", gegner: ["random"] }));
  assert.throws(() => equityBerechnen({ hero: "AsAh", board: "2c4d", gegner: ["random"] }));
});

test("Monte-Carlo ist reproduzierbar und AA gegen KK plausibel", () => {
  const input = { hero: "AsAh", board: "", gegner: ["KsKh"], samples: 10000, seed: 12 };
  const a = equityBerechnen(input), b = equityBerechnen(input);
  assert.deepEqual(a, b);
  assert.ok(a.equity > 0.80 && a.equity < 0.85);
  assert.equal(a.samples, 10000);
  assert.ok(a.intervall95[0] <= a.equity && a.intervall95[1] >= a.equity);
});

test("ICM Referenz 50/30/20 und Preispool-Erhaltung", () => {
  const r = icmBerechnen([50, 30, 20], [50, 30, 20]);
  nah(r.spieler[0].preisgeldEV, 38.392857142857146);
  nah(r.spieler[1].preisgeldEV, 32.75);
  nah(r.spieler[2].preisgeldEV, 28.857142857142858);
  nah(r.spieler.reduce((s, p) => s + p.preisgeldEV, 0), 100);
});

test("ICM Winner-takes-all, Satellites und Skalierung", () => {
  const a = icmBerechnen([5, 3, 2], [100]);
  a.spieler.forEach((p, i) => nah(p.preisgeldEV, [50, 30, 20][i]));
  const b = icmBerechnen([5, 5, 5, 5], [100, 100, 100]);
  b.spieler.forEach((p) => nah(p.preisgeldEV, 75));
  const c = icmBerechnen([500, 300, 200], [50, 30, 20]);
  const d = icmBerechnen([5, 3, 2], [50, 30, 20]);
  c.spieler.forEach((p, i) => nah(p.preisgeldEV, d.spieler[i].preisgeldEV));
  const extrem = icmBerechnen([1e12, 1e-9], [80, 20]);
  extrem.spieler.forEach((p) => assert.ok(Number.isFinite(p.preisgeldEV)));
  nah(extrem.spieler[1].preisgeldEV, 20);
});

test("ICM lehnt ungültige Zustände ab", () => {
  assert.throws(() => icmBerechnen([0, 10], [100]));
  assert.throws(() => icmBerechnen([10, 20], [30, 50]));
  assert.throws(() => icmBerechnen([10, 20], [0]));
  assert.throws(() => icmBerechnen(Array(13).fill(100), [100]));
});

const river = { board: "Ah 7d 4c 2s 9h", oop: "AsKd,AcQc,KsQd,8c6c",
  ip: "AdJc,KcQh,8d6d,9s9d", pot: 10, bet: 5, stack: 20,
  iterationen: 6000, toleranz: 0.001, zeitlimitMs: 15000 };

test("River-CFR: Frequenzen, EV und messbare Ausnutzbarkeit", () => {
  const r = riverLoesen(river);
  assert.ok(r.exploitabilityPot < 0.003);
  nah(r.oopEV + r.ipEV, 10);
  assert.ok(r.bestResponseOop + 1e-10 >= r.oopEV);
  assert.ok(r.bestResponseIp + 1e-10 >= r.ipEV);
  nah((r.bestResponseOop + r.bestResponseIp - r.pot) / 2, r.exploitability);
  for (const knoten of r.knoten) for (const hand of knoten.haende) {
    nah(hand.haeufigkeiten[0] + hand.haeufigkeiten[1], 1);
    assert.ok(hand.haeufigkeiten.every((p) => p >= 0 && p <= 1));
    assert.ok(hand.ev.every((v) => v === null || Number.isFinite(v)));
    if (knoten.aktionen[0] === "Fold" && hand.erreichbar) nah(hand.ev[0], 0);
  }
});

test("River-CFR: Skalierung und Board-Split", () => {
  const a = riverLoesen({ ...river, iterationen: 1000, toleranz: 0 });
  const b = riverLoesen({ ...river, pot: 100, bet: 50, stack: 200, iterationen: 1000, toleranz: 0 });
  nah(b.oopEV, a.oopEV * 10, 1e-8);
  for (let j = 0; j < 4; j++) for (let i = 0; i < a.knoten[j].haende.length; i++)
    nah(a.knoten[j].haende[i].haeufigkeiten[1], b.knoten[j].haende[i].haeufigkeiten[1], 1e-8);
  const c = riverLoesen({ board: "AsKsQsJsTs", oop: "2c3d", ip: "4c5d", pot: 10, bet: 5, iterationen: 4000 });
  nah(c.oopEV, 5, 0.03);
  assert.ok(c.exploitabilityPot < 0.005);
});

test("Best Response stimmt mit unabhängiger Pure-Policy-Enumeration überein", () => {
  const input = { board: "2c4d7h9sTc", oop: "AcKd:2,KhQd:1", ip: "AdQc:1,KhJd:3",
    pot: 10, bet: 5, iterationen: 1000, toleranz: 0 };
  const r = riverLoesen(input), h = input.pot / 2, t = h + input.bet;
  const o = bereichLesen(input.oop, k(input.board));
  const p = bereichLesen(input.ip, k(input.board));
  const a = r.knoten[0].haende.map((x) => x.haeufigkeiten[1]);
  const b = r.knoten[1].haende.map((x) => x.haeufigkeiten[1]);
  const c = r.knoten[2].haende.map((x) => x.haeufigkeiten[1]);
  const d = r.knoten[3].haende.map((x) => x.haeufigkeiten[1]);
  const paare = [];
  for (let i = 0; i < o.length; i++) for (let j = 0; j < p.length; j++) {
    if (o[i].karten.some((v) => p[j].karten.includes(v))) continue;
    paare.push({ i, j, w: o[i].gewicht * p[j].gewicht,
      s: Math.sign(handwert([...k(input.board), ...o[i].karten]) - handwert([...k(input.board), ...p[j].karten])) });
  }
  const z = paare.reduce((s, q) => s + q.w, 0);
  const wert = (aa, bb, cc, dd) => paare.reduce((sum, q) => {
    const { i, j, s, w } = q;
    const foldOop = -h, callOop = s * t;
    const ipBet = (1 - dd[i]) * foldOop + dd[i] * callOop;
    const oopCheck = (1 - bb[j]) * s * h + bb[j] * ipBet;
    const oopBet = (1 - cc[j]) * h + cc[j] * s * t;
    return sum + w / z * ((1 - aa[i]) * oopCheck + aa[i] * oopBet);
  }, 0);
  let br0 = -Infinity, br1 = -Infinity;
  for (let mask = 0; mask < 16; mask++) {
    const x = [mask & 1, (mask >> 1) & 1], y = [(mask >> 2) & 1, (mask >> 3) & 1];
    br0 = Math.max(br0, wert(x, b, c, y));
    br1 = Math.max(br1, -wert(a, x, y, d));
  }
  nah(r.bestResponseOop, br0 + h);
  nah(r.bestResponseIp, br1 + h);
});

test("River-CFR begrenzt Modell und Eingaben", () => {
  assert.throws(() => riverLoesen({ ...river, board: "Ah7d4c" }));
  assert.throws(() => riverLoesen({ ...river, bet: 21 }));
  assert.throws(() => riverLoesen({ ...river, oop: "random" }));
  assert.throws(() => riverLoesen({ ...river, bet: NaN }));
});

const verlauf = "PokerStars Hand #123: Hold'em No Limit ($0.02/$0.05 USD)\n"
  + "Dealt to Hero [Kc Qd]\n*** FLOP *** [2c 4d 7h]\n*** TURN *** [2c 4d 7h] [9s]\n"
  + "*** RIVER *** [2c 4d 7h 9s] [Tc]\n*** SUMMARY ***\nBoard [2c 4d 7h 9s Tc]";

test("Abgeschlossene Hand importieren; laufende und mehrere Hände ablehnen", () => {
  const r = handverlaufLesen(verlauf);
  assert.equal(r.abgeschlossen, true);
  assert.equal(r.hero, "Kc Qd");
  assert.equal(r.board, "2c 4d 7h 9s Tc");
  assert.deepEqual(r.blinds, ["$0.02", "$0.05"]);
  assert.throws(() => handverlaufLesen("Dealt to Hero [Kc Qd]\n*** FLOP *** [2c 4d 7h]"));
  assert.throws(() => handverlaufLesen(verlauf + "\n" + verlauf));
  const ohneSummaryBoard = verlauf.replace("\nBoard [2c 4d 7h 9s Tc]", "");
  assert.equal(handverlaufLesen(ohneSummaryBoard).board, "2c 4d 7h 9s Tc");
});

test("Range-Gewichte mit der Ziffernfolge 10 bleiben Zahlen", () => {
  nah(bereichLesen("AsKd:0.10")[0].gewicht, 0.1);
  nah(bereichLesen("AsKd:10")[0].gewicht, 10);
  nah(bereichLesen("AsKd:1000000")[0].gewicht, 1000000);
  const zehn = bereichLesen("10c9c:0.10")[0];
  nah(zehn.gewicht, 0.1);
  assert.deepEqual(zehn.karten, kartenLesen("9cTc"));
});

test("Hoeffding-Intervall bleibt bei unbeobachteten seltenen Verlusten offen", () => {
  const r = equityBerechnen({ hero: "AhAd", board: "AsAcKsQs", gegner: ["KcKd:999999,JsTs:1"], samples: 5000, seed: 12 });
  nah(r.equity, 1);
  assert.equal(r.intervallMethode, "Hoeffding (konservativ)");
  assert.ok(r.intervall95[0] < 0.999999);
  nah(r.intervall95[1], 1);
  nah(1 - r.intervall95[0], Math.sqrt(Math.log(40) / 10000));
});

test("ICM erhält auch bei subnormalen positiven Stacks den Preispool", () => {
  const r = icmBerechnen([Number.MIN_VALUE, Number.MIN_VALUE], [70, 30]);
  nah(r.spieler[0].preisgeldEV, 50);
  nah(r.spieler[1].preisgeldEV, 50);
});

test("Gemeinsame Skalierung winziger Range-Gewichte verändert die Berechnung nicht", () => {
  const normal = { hero: "AhAd", board: "AsAcKsQs", gegner: ["KcKd,JsTs"], samples: 1000, seed: 12 };
  const winzig = { ...normal, gegner: ["KcKd:5e-324,JsTs:5e-324"] };
  assert.deepEqual(equityBerechnen(normal), equityBerechnen(winzig));
  const input = { board: "2c4d7h9sTc", oop: "AsAh", ip: "KcKd", pot: 10, bet: 5, iterationen: 100 };
  const a = riverLoesen(input), b = riverLoesen({ ...input, oop: "AsAh:5e-324", ip: "KcKd:5e-324" });
  nah(a.oopEV, b.oopEV);
  nah(a.exploitability, b.exploitability);
});

test("Blockerbedingt winzige gültige gemeinsame Gewichte werden im Log-Raum normalisiert", () => {
  const board = "2c4d6h8sTc";
  const oop = "AsKs:1,AhQh:1e-200", ip = "AsAh:1,KsQd:1e-200";
  const r = riverLoesen({ board, oop, ip, pot: 10, bet: 5, iterationen: 1000 });
  const referenz = riverLoesen({ board, oop: "AhQh", ip: "KsQd", pot: 10, bet: 5, iterationen: 1000 });
  assert.equal(r.kombinationsPaare, 1);
  nah(r.oopEV, referenz.oopEV);
  nah(r.exploitability, referenz.exploitability);
  const e = equityBerechnen({ hero: "JcJd", board, gegner: [oop, ip] });
  nah(e.equity, 1);
  assert.equal(e.samples, 1);
});
