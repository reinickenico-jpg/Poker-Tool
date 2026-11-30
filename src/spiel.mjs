/**
 * Mehrspieler-River: vollständige Setzfolgen innerhalb gewählter Einsatzgrößen,
 * ganzzahlige Chips, Sidepots, Rake und Chance-Sampling-CFR.
 */
import { REGELN, bereichLesen, kartenLesen, karteText, handwert, zufall } from "./kern.mjs";

const summe = (werte) => werte.reduce((a, b) => a + b, 0);
const fordern = (ok, text) => { if (!ok) throw new Error(text); };
const endlich = (x, name, min = 0, max = 1e12) => {
  fordern(typeof x === "number" && Number.isFinite(x) && x >= min && x <= max, name + " ist ungültig.");
  return x;
};
export function chipzahl(wert, einheit, name) {
  endlich(wert, name);
  const roh = wert / einheit, ganz = Math.round(roh);
  fordern(Number.isSafeInteger(ganz) && ganz <= 1e10
    && Math.abs(roh - ganz) <= Math.max(1e-7, Number.EPSILON * Math.abs(roh) * 8),
  name + " muss ein Vielfaches der Chipeinheit sein.");
  return ganz;
}
function groessen(werte, name) {
  fordern(Array.isArray(werte) && werte.length >= 1 && werte.length <= 5, name + ": ein bis fünf Potanteile angeben.");
  return [...new Set(werte.map((x) => endlich(x, name, 0.01, 20)))].sort((a, b) => a - b);
}
function fertigmachen(s) {
  const lebend = s.gefoldet.map((f, i) => !f ? i : -1).filter((i) => i >= 0);
  if (lebend.length <= 1) { s.amZug = -1; return s; }
  const handlungsfaehig = lebend.filter((i) => s.rest[i] > 0);
  if (handlungsfaehig.length === 1) {
    // Gegen ausschließlich All-ins ist nur die tatsächlich gedeckte Höhe offen.
    s.hoehe = Math.max(...lebend.map((i) => s.beitrag[i]));
    if (s.beitrag[handlungsfaehig[0]] >= s.hoehe) s.offen[handlungsfaehig[0]] = false;
  }
  const kandidaten = lebend.filter((i) => s.rest[i] > 0 && s.offen[i]);
  if (!kandidaten.length) { s.amZug = -1; return s; }
  for (let offset = 0; offset < s.n; offset++) {
    const i = (s.naechster + offset) % s.n;
    if (kandidaten.includes(i)) { s.amZug = i; return s; }
  }
  throw new Error("Kein nächster Spieler gefunden.");
}

/** Beträge der Eingabe in derselben Einheit; interner Zustand in ganzen Chips. */
export function einsatzStarten(eingabe) {
  fordern(eingabe && Array.isArray(eingabe.spieler) && eingabe.spieler.length >= 2
    && eingabe.spieler.length <= REGELN.spielerMax, "Zwei bis neun Spieler angeben.");
  const n = eingabe.spieler.length;
  const einheit = endlich(eingabe.einheit ?? 0.01, "Chipeinheit", 1e-6, 1e6);
  const minimum = chipzahl(eingabe.minBet ?? 1, einheit, "Mindestbet / Big Blind");
  fordern(minimum > 0, "Die Mindestbet muss positiv sein.");
  const rest = eingabe.spieler.map((p) => chipzahl(p.stack, einheit, "Reststack"));
  const grundtoepfe = (eingabe.toepfe || [{ betrag: eingabe.pot, berechtigt: Array.from({ length: n }, (_, i) => i) }])
    .map((p) => {
      const betrag = chipzahl(p.betrag, einheit, "Bestehender Pot");
      fordern(betrag > 0 && Array.isArray(p.berechtigt) && p.berechtigt.length > 0,
        "Bestehende Pots benötigen Betrag und berechtigte Spieler.");
      const berechtigt = [...new Set(p.berechtigt)];
      fordern(berechtigt.length === p.berechtigt.length
        && berechtigt.every((i) => Number.isInteger(i) && i >= 0 && i < n), "Potberechtigungen sind ungültig.");
      // Wer am Street-Anfang noch Chips hat, muss alle vorherigen Bets gedeckt haben.
      fordern(rest.every((r, i) => r === 0 || berechtigt.includes(i)),
        "Bei bestehenden Sidepots dürfen nur bereits all-in befindliche Spieler ausgeschlossen sein.");
      return { betrag, berechtigt: berechtigt.sort((a, b) => a - b) };
    });
  fordern(grundtoepfe.length <= n && (summe(grundtoepfe.map((p) => p.betrag)) > 0
    || (eingabe.leererPot === true && grundtoepfe.length === 0)),
    "Zu viele oder leere bestehende Pots.");
  const groesster = grundtoepfe.length ? grundtoepfe.reduce((a,b) => a.berechtigt.length >= b.berechtigt.length ? a : b) : null;
  fordern(!groesster || groesster.berechtigt.length === n, "Der Hauptpot muss alle zu Beginn lebenden Spieler umfassen.");
  for (const a of grundtoepfe) for (const b of grundtoepfe) {
    fordern(a.berechtigt.every((i) => b.berechtigt.includes(i)) || b.berechtigt.every((i) => a.berechtigt.includes(i)),
      "Sidepot-Berechtigungen müssen geschachtelt sein.");
  }
  const rake = eingabe.rake || {};
  const prozent = endlich(rake.prozent ?? 0, "Rake-Prozent", 0, 100);
  fordern(Math.abs(prozent * 10000 - Math.round(prozent * 10000)) < 1e-6,
    "Rake-Prozent unterstützt höchstens vier Nachkommastellen.");
  const cap = rake.cap === null || rake.cap === undefined ? null : chipzahl(rake.cap, einheit, "Rake-Cap");
  const rundung = rake.rundung || "ab", verteilung = rake.verteilung || "hauptpot";
  fordern(["ab", "naechste", "auf"].includes(rundung), "Unbekannte Rake-Rundung.");
  fordern(["hauptpot", "proportional"].includes(verteilung), "Unbekannte Rake-Verteilung.");
  const modell = {
    einheit, minimum, grundtoepfe,
    betGroessen: groessen(eingabe.betGroessen || [0.5, 1], "Betgrößen"),
    raiseGroessen: groessen(eingabe.raiseGroessen || [0.5, 1], "Raisegrößen"),
    allIn: eingabe.allIn !== false, minImmer: eingabe.minImmer !== false,
    raises: eingabe.raises !== false,
    rake: { basis: Math.round(prozent * 10000), cap, rundung, verteilung },
    oddStart: eingabe.oddStart ?? 0
  };
  fordern(Number.isInteger(modell.oddStart) && modell.oddStart >= 0 && modell.oddStart < n, "Odd-Chip-Start ist ungültig.");
  return fertigmachen({
    n, modell, rest, beitrag: Array(n).fill(0), gefoldet: Array(n).fill(false),
    offen: rest.map((r) => r > 0), letzteAktion: Array(n).fill(null),
    hoehe: 0, volleErhoehung: minimum, amZug: 0, naechster: 0, historie: []
  });
}

function raiseErlaubt(s, i) {
  return (s.hoehe === 0 || s.modell.raises)
    && s.rest.some((rest, j) => j !== i && !s.gefoldet[j] && rest > 0)
    && (s.letzteAktion[i] === null || s.hoehe - s.letzteAktion[i] >= s.volleErhoehung);
}
function aktuellerPot(s) {
  return summe(s.modell.grundtoepfe.map((p) => p.betrag)) + summe(s.beitrag);
}
function aktionsText(a, s) {
  const e = s.modell.einheit;
  if (a.typ === "check") return "Check";
  if (a.typ === "fold") return "Fold";
  if (a.typ === "call") {
    const allin = s.rest[s.amZug] <= s.hoehe - s.beitrag[s.amZug];
    return allin ? "Call all-in" : "Call";
  }
  const ganz = a.auf === s.beitrag[s.amZug] + s.rest[s.amZug];
  return (a.typ === "bet" ? "Bet " : "Raise auf ") + Number((a.auf * e).toPrecision(12))
    + (ganz ? " · All-in" : "");
}

/** Endliche Größen-Auswahl; Min-Raise und All-in werden standardmäßig ergänzt. */
export function aktionenErmitteln(s) {
  if (s.amZug < 0) return [];
  const i = s.amZug, offen = Math.max(0, s.hoehe - s.beitrag[i]);
  const auswahl = offen > 0 ? [{ typ: "fold" }, { typ: "call" }] : [{ typ: "check" }];
  const max = s.beitrag[i] + s.rest[i];
  const kannErhoehen = max > s.hoehe && raiseErlaubt(s, i);
  if (kannErhoehen) {
    const minimum = s.hoehe === 0 ? s.modell.minimum : s.hoehe + s.volleErhoehung;
    const ziele = new Set();
    if (s.modell.minImmer && max >= minimum) ziele.add(minimum);
    const potNachCall = aktuellerPot(s) + offen;
    for (const anteil of (s.hoehe === 0 ? s.modell.betGroessen : s.modell.raiseGroessen)) {
      const ziel = s.hoehe === 0 ? Math.round(anteil * aktuellerPot(s))
        : s.hoehe + Math.round(anteil * potNachCall);
      if (ziel >= minimum && ziel <= max) ziele.add(ziel);
    }
    if (s.modell.allIn) ziele.add(max);
    for (const auf of [...ziele].sort((a, b) => a - b))
      if (auf >= minimum || auf === max) auswahl.push({ typ: s.hoehe ? "raise" : "bet", auf });
  }
  return auswahl.map((a) => ({ ...a, text: aktionsText(a, s) }));
}

/** Validiert auch manuell eingespielte legale Beträge außerhalb der Größen-Auswahl. */
export function aktionAusfuehren(s, a) {
  fordern(s.amZug >= 0, "Die Setzrunde ist abgeschlossen.");
  const i = s.amZug, schuldet = Math.max(0, s.hoehe - s.beitrag[i]);
  const neu = {
    ...s, rest: [...s.rest], beitrag: [...s.beitrag], gefoldet: [...s.gefoldet],
    offen: [...s.offen], letzteAktion: [...s.letzteAktion], historie: [...s.historie],
    naechster: (i + 1) % s.n
  };
  if (a.typ === "check") fordern(schuldet === 0, "Check ist gegen einen offenen Einsatz nicht erlaubt.");
  else if (a.typ === "fold") {
    fordern(schuldet > 0, "Ohne offenen Einsatz wird gecheckt.");
    neu.gefoldet[i] = true;
  } else if (a.typ === "call") {
    fordern(schuldet > 0, "Es gibt keinen Einsatz zu callen.");
    const zahlt = Math.min(schuldet, s.rest[i]);
    neu.beitrag[i] += zahlt; neu.rest[i] -= zahlt;
  } else if (a.typ === "bet" || a.typ === "raise") {
    fordern((a.typ === "bet") === (s.hoehe === 0), "Bet und Raise passen nicht zur aktuellen Einsatzhöhe.");
    fordern(Number.isSafeInteger(a.auf) && a.auf > s.hoehe && a.auf <= s.beitrag[i] + s.rest[i], "Einsatzhöhe ist ungültig.");
    fordern(raiseErlaubt(s, i), "Das Raise-Recht ist für diesen Spieler nicht eröffnet.");
    const minimum = s.hoehe === 0 ? s.modell.minimum : s.hoehe + s.volleErhoehung;
    const istAllin = a.auf === s.beitrag[i] + s.rest[i];
    fordern(a.auf >= minimum || istAllin, "Eine zu kleine Erhöhung ist nur als All-in erlaubt.");
    const anstieg = a.auf - s.hoehe;
    if (anstieg >= s.volleErhoehung) neu.volleErhoehung = anstieg;
    neu.hoehe = a.auf;
    neu.rest[i] -= a.auf - s.beitrag[i]; neu.beitrag[i] = a.auf;
    neu.offen = neu.offen.map((_, j) => j !== i && !neu.gefoldet[j] && neu.rest[j] > 0 && neu.beitrag[j] < neu.hoehe);
  } else throw new Error("Unbekannte Aktion.");
  neu.offen[i] = false;
  neu.letzteAktion[i] = neu.hoehe;
  neu.historie.push("S" + (i + 1) + ": " + aktionsText(a, s));
  return fertigmachen(neu);
}

function rakeChips(betrag, regel) {
  const zaehler = BigInt(betrag) * BigInt(regel.basis), nenner = 1000000n;
  let chips = zaehler / nenner;
  if (regel.rundung === "auf" && zaehler % nenner) chips++;
  if (regel.rundung === "naechste") chips = (zaehler + nenner / 2n) / nenner;
  return Math.min(Number(chips), regel.cap === null ? Number.MAX_SAFE_INTEGER : regel.cap);
}
function potGeruest(s) {
  const rueck = Array(s.n).fill(0), roh = s.modell.grundtoepfe.map((p) => ({ ...p }));
  const stufen = [...new Set(s.beitrag.filter((c) => c > 0))].sort((a, b) => a - b);
  let vorher = 0;
  for (const stufe of stufen) {
    const zahler = s.beitrag.map((c, i) => c >= stufe ? i : -1).filter((i) => i >= 0);
    const betrag = (stufe - vorher) * zahler.length;
    if (zahler.length === 1) rueck[zahler[0]] += betrag;
    else roh.push({ betrag, berechtigt: zahler });
    vorher = stufe;
  }
  const zusammen = new Map();
  for (const p of roh) {
    const berechtigt = p.berechtigt.filter((i) => !s.gefoldet[i]);
    fordern(berechtigt.length > 0, "Pot ohne gewinnberechtigten Spieler. Eingabe der Sidepots prüfen.");
    const key = berechtigt.join("-");
    if (!zusammen.has(key)) zusammen.set(key, { betrag: 0, berechtigt });
    zusammen.get(key).betrag += p.betrag;
  }
  const toepfe = [...zusammen.values()].sort((a, b) => b.berechtigt.length - a.berechtigt.length);
  const gesamt = summe(toepfe.map((p) => p.betrag));
  const rake = rakeChips(gesamt, s.modell.rake);
  let restRake = rake;
  if (s.modell.rake.verteilung === "hauptpot") {
    for (const p of toepfe) { p.rake = Math.min(restRake, p.betrag); restRake -= p.rake; }
  } else {
    for (const p of toepfe) {
      const zaehler = BigInt(rake) * BigInt(p.betrag);
      p.rake = Number(zaehler / BigInt(gesamt)); p.restRake = zaehler % BigInt(gesamt);
      restRake -= p.rake;
    }
    const rang = [...toepfe].sort((a, b) => a.restRake === b.restRake ? 0 : a.restRake > b.restRake ? -1 : 1);
    for (let i = 0; i < restRake; i++) rang[i].rake++;
  }
  return { rueck, toepfe, rake, brutto: gesamt };
}
function auszahlen(geruest, staerke, s) {
  const auszahlung = [...geruest.rueck];
  for (const pot of geruest.toepfe) {
    const best = Math.max(...pot.berechtigt.map((i) => staerke[i]));
    const sieger = pot.berechtigt.filter((i) => staerke[i] === best)
      .sort((a, b) => ((a - s.modell.oddStart + s.n) % s.n) - ((b - s.modell.oddStart + s.n) % s.n));
    const netto = pot.betrag - pot.rake, anteil = Math.floor(netto / sieger.length);
    sieger.forEach((i, platz) => { auszahlung[i] += anteil + (platz < netto % sieger.length ? 1 : 0); });
  }
  return auszahlung;
}

/** Öffentliche Abrechnung in ganzen internen Chips; keine Rake auf Rückgaben. */
export function potVerteilen(s, staerke) {
  fordern(s.amZug < 0, "Potabrechnung erst nach Abschluss der Setzrunde.");
  fordern(Array.isArray(staerke) && staerke.length === s.n && staerke.every(Number.isFinite), "Handstärken sind ungültig.");
  const g = potGeruest(s), auszahlungen = auszahlen(g, staerke, s);
  fordern(summe(auszahlungen) + g.rake === aktuellerPot(s), "Chip-Erhaltung verletzt.");
  return { auszahlungen, rueckgaben: g.rueck, rake: g.rake, bruttoGerufen: g.brutto,
    toepfe: g.toepfe.map((p) => ({ betrag: p.betrag, berechtigt: p.berechtigt, rake: p.rake })) };
}

/** Setzreihenfolge nach Blinds/Initialisierung neu bestimmen. */
export function einsatzReihenfolge(s, naechster) {
  fordern(Number.isInteger(naechster) && naechster >= 0 && naechster < s.n, "Ungültiger erster Sitz.");
  return fertigmachen({ ...s, offen: [...s.offen], naechster });
}

/** Gerufene Beträge ohne Rake in die nächste Street übertragen. */
export function setzrundeWechseln(s, naechster) {
  fordern(s.amZug < 0, "Die laufende Setzrunde ist noch nicht abgeschlossen.");
  const g = potGeruest(s);
  return einsatzReihenfolge({
    ...s, modell: { ...s.modell, grundtoepfe: g.toepfe.map((p) => ({ betrag: p.betrag, berechtigt: [...p.berechtigt] })) },
    rest: s.rest.map((r, i) => r + g.rueck[i]), beitrag: Array(s.n).fill(0),
    offen: s.rest.map((r, i) => !s.gefoldet[i] && r + g.rueck[i] > 0),
    letzteAktion: Array(s.n).fill(null), hoehe: 0, volleErhoehung: s.modell.minimum
  }, naechster);
}

function historieAnwenden(s, historie = []) {
  fordern(Array.isArray(historie) && historie.length <= REGELN.multiwayTiefeMax, "River-Historie ist zu lang.");
  for (const eintrag of historie) {
    fordern(typeof eintrag === "string", "Aktionen als Text eingeben.");
    const m = /^(check|fold|call|bet|raise)(?:\s+([0-9]+(?:[.,][0-9]+)?))?$/i.exec(eintrag.trim());
    fordern(m, "Aktion als check, fold, call, bet 5 oder raise 15 eingeben.");
    const typ = m[1].toLowerCase();
    fordern((typ === "bet" || typ === "raise") === !!m[2], "Nur Bet und Raise erhalten einen Betrag.");
    const a = { typ };
    if (m[2]) a.auf = chipzahl(Number(m[2].replace(",", ".")), s.modell.einheit, "Historieneinsatz");
    s = aktionAusfuehren(s, a);
  }
  return s;
}

/** Keine strategische Raise-Obergrenze; Ressourcenüberschreitung bricht ab. */
export function spielbaumBauen(eingabe) {
  const start = historieAnwenden(einsatzStarten(eingabe), eingabe.historie);
  const knoten = [];
  function bauen(s, tiefe) {
    fordern(knoten.length < REGELN.multiwayKnotenMax && tiefe <= REGELN.multiwayTiefeMax,
      "Der Spielbaum ist für das lokale Budget zu groß. Weniger Einsatzgrößen oder einen konkreteren River-Entscheidungspunkt wählen.");
    const k = { id: knoten.length, s, kinder: [], aktionen: [] };
    knoten.push(k);
    if (s.amZug < 0) k.geruest = potGeruest(s);
    else {
      k.aktionen = aktionenErmitteln(s);
      for (const a of k.aktionen) k.kinder.push(bauen(aktionAusfuehren(s, a), tiefe + 1));
    }
    return k.id;
  }
  bauen(start, 0);
  return { start, knoten };
}

function kumuliert(gewichte) {
  let gesamt = 0;
  const kum = gewichte.map((w) => (gesamt += w));
  return { kum, gesamt };
}
function ziehen(tabelle, rng) {
  const x = rng() * tabelle.gesamt;
  let links = 0, rechts = tabelle.kum.length - 1;
  while (links < rechts) { const m = (links + rechts) >> 1; if (tabelle.kum[m] > x) rechts = m; else links = m + 1; }
  return links;
}
function privateFaelle(ranges, board, maxFaelle, modus, rng) {
  const masken = ranges.map((r) => r.map((h) => h.karten.reduce((m, k) => m | (1n << BigInt(k)), 0n)));
  const boardMaske = board.reduce((m, k) => m | (1n << BigInt(k)), 0n);
  const produkt = ranges.reduce((a, r) => a * r.length, 1);
  let faelle = [], exakt = false;
  if (produkt <= REGELN.multiwayProduktMax) {
    function enumerieren(p, benutzt, haende, log) {
      if (p === ranges.length) { faelle.push({ haende: [...haende], log }); return; }
      ranges[p].forEach((h, i) => {
        if (!(masken[p][i] & benutzt)) enumerieren(p + 1, benutzt | masken[p][i], [...haende, i], log + Math.log(h.gewicht));
      });
    }
    enumerieren(0, boardMaske, [], 0);
    fordern(faelle.length > 0, "Die Ranges haben keine gemeinsam möglichen Handkombinationen.");
    const maxLog = Math.max(...faelle.map((f) => f.log));
    let z = 0;
    faelle.forEach((f) => { f.p = Math.exp(f.log - maxLog); z += f.p; });
    faelle.forEach((f) => { f.p /= z; });
    exakt = faelle.length <= maxFaelle && modus !== "sampling";
    if (!exakt) {
      fordern(modus !== "exakt", "Die vollständige private Kartenverteilung überschreitet das Budget. Ranges oder Spielbaum verkleinern.");
      const tabelle = kumuliert(faelle.map((f) => f.p)), gezogen = new Map();
      for (let i = 0; i < maxFaelle; i++) {
        const f = faelle[ziehen(tabelle, rng)], key = f.haende.join("-");
        if (!gezogen.has(key)) gezogen.set(key, { haende: f.haende, p: 0 });
        gezogen.get(key).p += 1 / maxFaelle;
      }
      faelle = [...gezogen.values()];
    }
  } else {
    fordern(modus !== "exakt", "Das Range-Produkt überschreitet die exakte Enumeration. Ranges verkleinern.");
    const tabellen = ranges.map((r) => {
      const max = Math.max(...r.map((h) => h.gewicht));
      return kumuliert(r.map((h) => h.gewicht / max));
    });
    const gezogen = new Map();
    let gueltig = 0, versuche = 0;
    while (gueltig < maxFaelle && versuche++ < maxFaelle * 200) {
      let maske = boardMaske;
      const haende = [];
      let ok = true;
      for (let p = 0; p < ranges.length; p++) {
        const i = ziehen(tabellen[p], rng);
        if (masken[p][i] & maske) { ok = false; break; }
        maske |= masken[p][i]; haende.push(i);
      }
      if (!ok) continue;
      gueltig++;
      const key = haende.join("-");
      if (!gezogen.has(key)) gezogen.set(key, { haende, p: 0 });
      gezogen.get(key).p += 1 / maxFaelle;
    }
    fordern(gueltig === maxFaelle, "Zu viele Kartenkonflikte für die Szenarienstichprobe. Ranges genauer angeben.");
    faelle = [...gezogen.values()];
  }
  return { faelle, exakt, produkt };
}

function normalisieren(regrets, ausgabe) {
  let gesamt = 0;
  for (let a = 0; a < regrets.length; a++) { ausgabe[a] = Math.max(0, regrets[a]); gesamt += ausgabe[a]; }
  for (let a = 0; a < regrets.length; a++) ausgabe[a] = gesamt > 0 ? ausgabe[a] / gesamt : 1 / regrets.length;
}

/** n-Spieler-River mit exakter Best Response innerhalb der ausgewiesenen Chance-Verteilung. */
export function riverMultiwayLoesen(eingabe) {
  const gestartet = Date.now(), board = kartenLesen(eingabe.board);
  fordern(board.length === 5, "Der erweiterte Solver benötigt fünf Riverkarten.");
  const baum = spielbaumBauen(eingabe), { knoten, start } = baum, n = start.n;
  const ranges = eingabe.spieler.map((p) => bereichLesen(p.range, board));
  fordern(ranges.every((r) => r.length <= REGELN.multiwayRangeMax), "Eine Range überschreitet die Kombinationengrenze.");
  const modus = eingabe.chanceModus || "exakt";
  fordern(["exakt", "sampling"].includes(modus), "Unbekannter Kartenmodus.");
  const kapazitaet = Math.floor(REGELN.multiwayZellenMax / (knoten.length * n));
  fordern(kapazitaet >= 1, "Spielbaum zu groß für eine überprüfbare lokale Berechnung.");
  const angefordert = eingabe.szenarien ?? 128;
  fordern(Number.isInteger(angefordert) && angefordert >= 1 && angefordert <= REGELN.multiwayFaelleMax, "Szenarienzahl ist ungültig.");
  const zielFaelle = Math.min(kapazitaet, modus === "exakt" ? REGELN.multiwayFaelleMax : angefordert, REGELN.multiwayFaelleMax);
  fordern(Number.isInteger(zielFaelle) && zielFaelle >= 1, "Szenarienzahl ist ungültig.");
  const rng = zufall(eingabe.seed ?? 20261130);
  const chance = privateFaelle(ranges, board, zielFaelle, modus, rng);
  const faelle = chance.faelle, d = faelle.length, zellen = knoten.length * d;
  fordern(knoten.length * Math.max(...ranges.map((r) => r.length)) <= REGELN.multiwayInfosMax,
    "Zu viele Informationsmengen. Ranges oder Spielbaum verkleinern.");
  const werte = ranges.map((r) => r.map((h) => handwert([...board, ...h.karten])));
  const blattNutzen = new Map();
  for (const k of knoten) if (k.s.amZug < 0) {
    const nutzen = new Float64Array(d * n);
    faelle.forEach((f, j) => {
      const staerke = f.haende.map((h, i) => werte[i][h]);
      const aus = auszahlen(k.geruest, staerke, k.s);
      for (let p = 0; p < n; p++) nutzen[j * n + p] = (aus[p] - k.s.beitrag[p] + start.beitrag[p]) * start.modell.einheit;
    });
    blattNutzen.set(k.id, nutzen);
  }

  const infos = knoten.map(() => new Map());
  function info(k, hand) {
    if (!infos[k.id].has(hand)) {
      const anzahl = k.aktionen.length;
      infos[k.id].set(hand, { regret: new Float64Array(anzahl), summe: new Float64Array(anzahl),
        aktuell: new Float64Array(anzahl), iteration: -1, besuche: 0 });
    }
    return infos[k.id].get(hand);
  }
  function aktuell(k, hand, iteration) {
    const i = info(k, hand);
    if (i.iteration !== iteration) { normalisieren(i.regret, i.aktuell); i.iteration = iteration; }
    return i.aktuell;
  }
  const zielIter = endlich(eingabe.iterationen ?? 5000, "Iterationen", 100, REGELN.multiwayIterationenMax);
  fordern(Number.isInteger(zielIter), "Iterationen müssen ganzzahlig sein.");
  const zeit = endlich(eingabe.zeitlimitMs ?? REGELN.laufzeitStandardMs, "Zeitbudget", 100, REGELN.laufzeitMaxMs);
  const toleranz = endlich(eingabe.toleranz ?? 0.002, "Qualitätsziel", 0, 0.1);
  const trainingModus = eingabe.trainingModus || "sampling";
  fordern(["sampling", "voll"].includes(trainingModus), "Unbekannter Trainingsmodus.");
  const tabelle = kumuliert(faelle.map((f) => f.p));
  const nutzenPuffer = new Float64Array(knoten.length * n), reach = new Float64Array(knoten.length * n);

  function durchlauf(j, gewicht, iteration) {
    const f = faelle[j];
    reach.fill(0);
    for (let p = 0; p < n; p++) reach[p] = 1;
    for (const k of knoten) if (k.s.amZug >= 0) {
      const p = k.s.amZug, h = f.haende[p], sigma = aktuell(k, h, iteration), i = info(k, h);
      for (let a = 0; a < sigma.length; a++) {
        i.summe[a] += gewicht * reach[k.id * n + p] * sigma[a];
        const child = k.kinder[a];
        for (let q = 0; q < n; q++) reach[child * n + q] = reach[k.id * n + q] * (q === p ? sigma[a] : 1);
      }
      i.besuche++;
    }
    for (let ki = knoten.length - 1; ki >= 0; ki--) {
      const k = knoten[ki], p = k.s.amZug;
      if (p < 0) {
        const u = blattNutzen.get(k.id);
        for (let q = 0; q < n; q++) nutzenPuffer[k.id * n + q] = u[j * n + q];
      } else {
        const sigma = aktuell(k, f.haende[p], iteration);
        for (let q = 0; q < n; q++) {
          let v = 0;
          for (let a = 0; a < sigma.length; a++) v += sigma[a] * nutzenPuffer[k.kinder[a] * n + q];
          nutzenPuffer[k.id * n + q] = v;
        }
        let gegenReach = gewicht;
        for (let q = 0; q < n; q++) if (q !== p) gegenReach *= reach[k.id * n + q];
        const i = info(k, f.haende[p]);
        for (let a = 0; a < sigma.length; a++)
          i.regret[a] += gegenReach * (nutzenPuffer[k.kinder[a] * n + p] - nutzenPuffer[k.id * n + p]);
      }
    }
  }
  const lernenStart = Date.now();
  let iterationen = 0;
  for (let it = 0; it < (start.amZug < 0 ? 0 : zielIter); it++) {
    if (trainingModus === "voll") faelle.forEach((f, j) => durchlauf(j, f.p, it));
    else durchlauf(ziehen(tabelle, rng), 1, it);
    iterationen++;
    if (iterationen % 10 === 0 && Date.now() - lernenStart >= zeit) break;
  }
  const durchschnitt = knoten.map((k) => {
    const map = new Map();
    if (k.s.amZug >= 0) ranges[k.s.amZug].forEach((_, h) => {
      const i = info(k, h), sigma = new Float64Array(k.aktionen.length), s = summe(Array.from(i.summe));
      for (let a = 0; a < sigma.length; a++) sigma[a] = s > 0 ? i.summe[a] / s : 1 / sigma.length;
      map.set(h, sigma);
    });
    return map;
  });

  const evs = knoten.map((k) => new Map()), rootEV = Array(n).fill(0);
  let erwarteterRake = 0;
  faelle.forEach((f, j) => {
    reach.fill(0);
    for (let p = 0; p < n; p++) reach[p] = 1;
    for (const k of knoten) if (k.s.amZug >= 0) {
      const p = k.s.amZug, sigma = durchschnitt[k.id].get(f.haende[p]);
      for (let a = 0; a < sigma.length; a++) for (let q = 0; q < n; q++)
        reach[k.kinder[a] * n + q] = reach[k.id * n + q] * (p === q ? sigma[a] : 1);
    }
    for (let ki = knoten.length - 1; ki >= 0; ki--) {
      const k = knoten[ki], p = k.s.amZug;
      if (p < 0) {
        const u = blattNutzen.get(k.id);
        for (let q = 0; q < n; q++) nutzenPuffer[k.id * n + q] = u[j * n + q];
        let wirklich = f.p;
        for (let q = 0; q < n; q++) wirklich *= reach[k.id * n + q];
        erwarteterRake += wirklich * k.geruest.rake * start.modell.einheit;
      } else {
        const h = f.haende[p], sigma = durchschnitt[k.id].get(h);
        for (let q = 0; q < n; q++) {
          let v = 0;
          for (let a = 0; a < sigma.length; a++) v += sigma[a] * nutzenPuffer[k.kinder[a] * n + q];
          nutzenPuffer[k.id * n + q] = v;
        }
        let cf = f.p, wirklich = f.p;
        for (let q = 0; q < n; q++) { wirklich *= reach[k.id * n + q]; if (q !== p) cf *= reach[k.id * n + q]; }
        if (!evs[k.id].has(h)) evs[k.id].set(h, { ev: new Float64Array(sigma.length), mass: 0, wirklich: 0 });
        const e = evs[k.id].get(h);
        e.mass += cf; e.wirklich += wirklich;
        for (let a = 0; a < sigma.length; a++) e.ev[a] += cf * nutzenPuffer[k.kinder[a] * n + p];
      }
    }
    for (let p = 0; p < n; p++) rootEV[p] += f.p * nutzenPuffer[p];
  });

  const gegenReach = new Float64Array(zellen), beste = new Float64Array(zellen);
  const besteEV = [];
  for (let ziel = 0; ziel < n; ziel++) {
    gegenReach.fill(0);
    faelle.forEach((f, j) => { gegenReach[j] = f.p; });
    for (const k of knoten) if (k.s.amZug >= 0) {
      const p = k.s.amZug;
      for (let a = 0; a < k.aktionen.length; a++) faelle.forEach((f, j) => {
        const faktor = p === ziel ? 1 : durchschnitt[k.id].get(f.haende[p])[a];
        gegenReach[k.kinder[a] * d + j] = gegenReach[k.id * d + j] * faktor;
      });
    }
    for (let ki = knoten.length - 1; ki >= 0; ki--) {
      const k = knoten[ki], p = k.s.amZug;
      if (p < 0) {
        const u = blattNutzen.get(k.id);
        for (let j = 0; j < d; j++) beste[k.id * d + j] = u[j * n + ziel];
      } else if (p !== ziel) {
        for (let j = 0; j < d; j++) {
          const sigma = durchschnitt[k.id].get(faelle[j].haende[p]);
          let v = 0;
          for (let a = 0; a < sigma.length; a++) v += sigma[a] * beste[k.kinder[a] * d + j];
          beste[k.id * d + j] = v;
        }
      } else {
        const gruppen = new Map();
        faelle.forEach((f, j) => {
          const h = f.haende[ziel];
          if (!gruppen.has(h)) gruppen.set(h, { werte: new Float64Array(k.aktionen.length), faelle: [] });
          const g = gruppen.get(h); g.faelle.push(j);
          for (let a = 0; a < k.aktionen.length; a++)
            g.werte[a] += gegenReach[k.id * d + j] * beste[k.kinder[a] * d + j];
        });
        for (const g of gruppen.values()) {
          let aktion = 0;
          for (let a = 1; a < g.werte.length; a++) if (g.werte[a] > g.werte[aktion]) aktion = a;
          for (const j of g.faelle) beste[k.id * d + j] = beste[k.kinder[aktion] * d + j];
        }
      }
    }
    besteEV.push(faelle.reduce((s, f, j) => s + f.p * beste[j], 0));
  }
  const verbesserungen = besteEV.map((v, i) => Math.max(0, v - rootEV[i]));
  const maxVerbesserung = Math.max(...verbesserungen);
  const rootPot = aktuellerPot(start) * start.modell.einheit;
  const entscheidungen = knoten.filter((k) => k.s.amZug >= 0).sort((a,b) => a.s.historie.length-b.s.historie.length || a.id-b.id);
  const auswahl = entscheidungen.slice(0, REGELN.multiwayAnzeigeMax).map((k) => {
    const p = k.s.amZug;
    return {
      name: k.s.historie.length ? k.s.historie.join(" → ") + " · S" + (p + 1) : "Anfang · S" + (p + 1),
      spieler: p, aktionen: k.aktionen.map((a) => a.text), id: k.id,
      haende: ranges[p].map((h, index) => {
        const e = evs[k.id].get(index), i = info(k, index);
        const zusatz = (k.s.beitrag[p] - start.beitrag[p]) * start.modell.einheit;
        return { hand: h.karten.map(karteText).join(""), gewicht: h.gewicht,
          haeufigkeiten: Array.from(durchschnitt[k.id].get(index)),
          erreichbar: !!e && e.wirklich > 0, trainiert: summe(Array.from(i.summe)) > 0,
          ev: e && e.mass > 0 ? Array.from(e.ev, (v) => v / e.mass + zusatz) : k.aktionen.map(() => null) };
      })
    };
  });
  return {
    modell: "river-multiway-bets-rake-v1", methode: "Eigenes Chance-Sampling-CFR",
    spieler: n, pot: rootPot, iterationen, laufzeitMs: Date.now() - gestartet,
    knotenAnzahl: knoten.length, entscheidungen: entscheidungen.length,
    angezeigteEntscheidungen: auswahl.length, szenarien: d, chanceExakt: chance.exakt,
    kartenModus: chance.exakt ? "Exakte private Kartenverteilung" : "Szenarienstichprobe",
    rootEV, besteEV, verbesserungen, nashConv: summe(verbesserungen),
    maxVerbesserung, maxVerbesserungPot: maxVerbesserung / rootPot,
    exploitability: n === 2 && start.modell.rake.basis === 0 ? summe(verbesserungen) / 2 : null,
    zielErreicht: maxVerbesserung <= toleranz * rootPot,
    erwarteterRake, einheit: start.modell.einheit, knoten: auswahl,
    hinweis: "Qualität innerhalb der angegebenen Größen- und Kartenverteilung. Für Multiway oder Rake besteht keine allgemeine CFR-Konvergenzgarantie."
  };
}

