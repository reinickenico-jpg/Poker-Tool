/** No-Limit-Hold'em über alle vier Streets. Ausschließlich Offline-Modelle. */
import { REGELN, kartenLesen, karteText, bereichLesen, handwert, zufall } from "./kern.mjs";
import { einsatzStarten, einsatzReihenfolge, setzrundeWechseln, aktionenErmitteln, aktionAusfuehren, potVerteilen, chipzahl } from "./spiel.mjs";
import { OutcomeLerner } from "./mccfr.mjs";

export const STRASSEN = ["preflop", "flop", "turn", "river"];
const fordern = (ok, text) => { if (!ok) throw new Error(text); };
const summe = (xs) => xs.reduce((a, b) => a + b, 0);
const lebend = (s) => s.runde.gefoldet.filter((x) => !x).length;
const potChips = (s) => summe(s.runde.modell.grundtoepfe.map((p) => p.betrag)) + summe(s.runde.beitrag);

export function positionen(anzahl) {
  const namen = REGELN.sitzNamen;
  fordern(namen[anzahl], "Zwei bis neun Sitze wählen.");
  return [...namen[anzahl]];
}

/** Stack-Eingaben liegen am Anfang der gewählten Street; Preflop vor Blinds/Ante. */
export function holdemStarten(eingabe) {
  const phase = STRASSEN.indexOf(eingabe.strasse), board = kartenLesen(eingabe.board || "");
  fordern(phase >= 0 && board.length === [0, 3, 4, 5][phase], "Street und Zahl der Boardkarten passen nicht zusammen.");
  const n = eingabe.spieler?.length, namen = positionen(n);
  const button = n === 2 ? 0 : n - 1, sb = 0, bb = 1;
  const minBet = eingabe.bigBlind ?? 1, einheit = eingabe.einheit ?? 0.01;
  let r = einsatzStarten({ ...eingabe, minBet, einheit, oddStart: (button + 1) % n, pot: phase === 0 ? undefined : eingabe.pot,
    toepfe: phase === 0 ? [] : eingabe.toepfe, leererPot: phase === 0 });
  r.gefoldet = eingabe.spieler.map((p) => p.gefoldet === true);
  const startStacks = [...r.rest];
  const open = eingabe.openGroessen ?? [2, 2.5, 3];
  fordern(Array.isArray(open) && open.length >= 1 && open.length <= 5
    && open.every((x) => Number.isFinite(x) && x >= 2 && x <= 1000), "Ein bis fünf Open-Größen ab 2 BB eingeben.");
  if (phase === 0) {
    const klein = chipzahl(eingabe.smallBlind ?? minBet / 2, einheit, "Small Blind"), gross = r.modell.minimum;
    fordern(klein > 0 && klein <= gross, "Small Blind muss positiv und höchstens so groß wie der Big Blind sein.");
    const ante = chipzahl(eingabe.ante ?? 0, einheit, "Ante");
    const anteModus = eingabe.anteModus ?? "alle";
    fordern(["alle", "bb"].includes(anteModus), "Ante-Modus muss alle oder bb sein.");
    // Big-Blind-Ante: zuerst den Live-Big-Blind reservieren. Einzelantes
    // mit Unterdeckung erfordern weitere Potregeln und werden nicht geraten.
    if (anteModus === "alle" && ante > 0)
      fordern(r.rest.every((rest) => rest >= ante), "Nicht vollständig gedeckte Einzelantes werden noch nicht unterstützt.");
    if (anteModus === "bb") {
      const zahlt = Math.min(r.rest[bb], gross); r.rest[bb] -= zahlt; r.beitrag[bb] = zahlt;
    }
    const anteZahlung = r.rest.map((stack, i) => Math.min(stack, anteModus === "alle" || i === bb ? ante : 0));
    r.rest = r.rest.map((stack, i) => stack - anteZahlung[i]);
    const antePot = summe(anteZahlung);
    r.modell = { ...r.modell, grundtoepfe: antePot ? [{ betrag: antePot, berechtigt: Array.from({ length: n }, (_, i) => i) }] : [] };
    for (const [i, betrag] of [[sb, klein], [bb, gross]]) {
      if (i === bb && anteModus === "bb") continue;
      const zahlt = Math.min(r.rest[i], betrag); r.rest[i] -= zahlt; r.beitrag[i] += zahlt;
    }
    r.hoehe = gross; r.volleErhoehung = gross;
  }
  r.offen = r.rest.map((rest, i) => rest > 0 && !r.gefoldet[i]);
  const erster = phase === 0 ? n === 2 ? sb : (bb + 1) % n : (button + 1) % n;
  r = einsatzReihenfolge(r, erster);
  let s = { phase, board, runde: r, namen, button, startStacks, openGroessen: [...new Set(open)].sort((a, b) => a - b),
    keinFlopKeinRake: eingabe.keinFlopKeinRake !== false, verlauf: [] };
  const historie = eingabe.historie ?? [];
  fordern(Array.isArray(historie) && historie.length <= REGELN.alleStrassenSchritteMax, "Zu lange Street-Historie.");
  for (const text of historie) {
    const m = typeof text === "string" && /^(fold|check|call|bet|raise)(?:\s+([0-9]+(?:[.,][0-9]+)?))?$/i.exec(text.trim());
    fordern(m && (["bet", "raise"].includes(m[1].toLowerCase()) === !!m[2]), "Historie als fold, check, call, bet Betrag oder raise Gesamtbetrag eingeben.");
    const a = { typ: m[1].toLowerCase() };
    if (m[2]) a.auf = chipzahl(Number(m[2].replace(",", ".")), einheit, "Historieneinsatz");
    s = holdemAktion(s, a);
  }
  return s;
}

export function holdemAktionen(s) {
  const auswahl = aktionenErmitteln(s.runde);
  if (s.phase !== 0 || s.runde.hoehe > s.runde.modell.minimum || s.runde.amZug < 0) return auswahl;
  const r = s.runde, p = r.amZug, e = r.modell.einheit;
  // Auch wenn keine Pot-Raisegröße passt, kann eine explizite Open-Größe legal sein.
  const ziele = new Set();
  if (r.modell.minImmer) ziele.add(r.hoehe + r.volleErhoehung);
  for (const faktor of s.openGroessen) ziele.add(Math.round(faktor * r.modell.minimum));
  if (r.modell.allIn) ziele.add(r.rest[p] + r.beitrag[p]);
  const opens = [];
  for (const auf of [...ziele].sort((a, b) => a - b)) {
    try {
      aktionAusfuehren(r, { typ: "raise", auf });
      opens.push({ typ: "raise", auf, text: "Raise auf " + Number((auf * e).toPrecision(12))
        + (auf === r.rest[p] + r.beitrag[p] ? " · All-in" : "") });
    } catch { /* Betrag ist bei diesem Stack oder Raise-Recht nicht legal. */ }
  }
  return [...auswahl.filter((a) => a.typ !== "raise"), ...opens];
}

export function holdemAktion(s, a) {
  const r = aktionAusfuehren(s.runde, a);
  return { ...s, runde: r, verlauf: [...s.verlauf, [s.phase, s.runde.amZug, a.typ, a.auf ?? ""].join(":")] };
}

export function holdemTerminal(s) {
  return lebend(s) <= 1 || (s.phase === 3 && s.runde.amZug < 0);
}

export function holdemStrasseWechseln(s, boardText) {
  fordern(s.runde.amZug < 0 && !holdemTerminal(s), "Street-Wechsel ist hier nicht möglich.");
  const board = Array.isArray(boardText) ? [...boardText] : kartenLesen(boardText);
  fordern(board.length === [3, 4, 5][s.phase] && board.every((x) => Number.isInteger(x) && x >= 0 && x < 52)
    && new Set(board).size === board.length && s.board.every((k, i) => board[i] === k), "Ungültiges nächstes Board.");
  const r = setzrundeWechseln(s.runde, (s.button + 1) % s.runde.n);
  return { ...s, phase: s.phase + 1, board, runde: r };
}

export function holdemAbrechnen(s, haende) {
  fordern(holdemTerminal(s), "Abrechnung erst am Handende.");
  fordern(Array.isArray(haende) && haende.length === s.runde.n && haende.every((h) => Array.isArray(h) && h.length === 2), "Zwei private Karten je Sitz angeben.");
  const alle = [...s.board, ...haende.flat()];
  fordern(alle.every((x) => Number.isInteger(x) && x >= 0 && x < 52) && new Set(alle).size === alle.length, "Kartenkonflikt bei der Abrechnung.");
  const staerke = haende.map((h, i) => s.runde.gefoldet[i] || s.board.length < 5 ? 0 : handwert([...s.board, ...h]));
  const r = s.keinFlopKeinRake && s.phase === 0 ? { ...s.runde, modell: { ...s.runde.modell, rake: { ...s.runde.modell.rake, basis: 0, cap: 0 } } } : s.runde;
  return potVerteilen(r, staerke);
}

function gewichtZieher(gewichte) {
  let sum = 0;
  const kum = gewichte.map((w) => (sum += w));
  return (rng) => {
    const x = rng() * sum; let l = 0, r = kum.length - 1;
    while (l < r) { const m = (l + r) >> 1; if (kum[m] > x) r = m; else l = m + 1; }
    return l;
  };
}

/** Frische gemeinsame private Fälle; kein festes Szenarienmodell. */
function dealer(ranges, board) {
  const produkt = ranges.reduce((p, r) => p * r.length, 1), faelle = [];
  if (produkt <= REGELN.multiwayProduktMax) {
    function sammeln(p, benutzt, haende, log) {
      if (p === ranges.length) { faelle.push({ haende, log }); return; }
      for (const h of ranges[p]) if (h.karten.every((k) => !benutzt.has(k)))
        sammeln(p + 1, new Set([...benutzt, ...h.karten]), [...haende, h.karten], log + Math.log(h.gewicht));
    }
    sammeln(0, new Set(board), [], 0);
    fordern(faelle.length > 0, "Die Ranges sind gemeinsam nicht möglich.");
    const max = Math.max(...faelle.map((f) => f.log)), ziehen = gewichtZieher(faelle.map((f) => Math.exp(f.log - max)));
    return (rng) => faelle[ziehen(rng)].haende;
  }
  const zieher = ranges.map((r) => {
    const max = Math.max(...r.map((h) => h.gewicht));
    return gewichtZieher(r.map((h) => h.gewicht / max));
  });
  return (rng) => {
    for (let versuch = 0; versuch < 20000; versuch++) {
      const benutzt = new Set(board), haende = [];
      let ok = true;
      for (let i = 0; i < ranges.length; i++) {
        const h = ranges[i][zieher[i](rng)].karten;
        if (h.some((k) => benutzt.has(k))) { ok = false; break; }
        h.forEach((k) => benutzt.add(k)); haende.push(h);
      }
      if (ok) return haende;
    }
    throw new Error("Zu viele Kartenkonflikte zum Ziehen gemeinsamer Ranges. Ranges präzisieren.");
  };
}

function runout(board, haende, rng) {
  const benutzt = new Set([...board, ...haende.flat()]);
  const deck = Array.from({ length: 52 }, (_, i) => i).filter((k) => !benutzt.has(k));
  const voll = [...board];
  for (let i = 0; voll.length < 5; i++) {
    const j = i + Math.floor(rng() * (deck.length - i));
    [deck[i], deck[j]] = [deck[j], deck[i]]; voll.push(deck[i]);
  }
  return voll;
}

/** Nur eigene Karten, bereits sichtbares Board und öffentliche Aktionshistorie. */
export function holdemInformation(s, hand, spieler) {
  const flop = s.board.slice(0, 3).sort((a, b) => a - b);
  return spieler + "|" + [...hand].sort((a, b) => a - b).join(",") + "|" + [...flop, ...s.board.slice(3)].join(",")
    + "|" + s.phase + "|" + s.verlauf.join("/");
}

function bisEntscheidung(s, vollBoard) {
  while (s.runde.amZug < 0 && !holdemTerminal(s)) s = holdemStrasseWechseln(s, vollBoard.slice(0, [3, 4, 5][s.phase]));
  return s;
}

/** Reine Eingabeprüfung, auch vor der Übernahme eines exportierten Modells. */
export function holdemPruefen(eingabe) {
  fordern(eingabe && typeof eingabe === "object", "Hold'em-Modell fehlt.");
  const erlaubt = ["strasse", "board", "spieler", "hero", "heroHand", "einheit", "bigBlind", "smallBlind", "ante", "anteModus", "pot", "toepfe", "openGroessen", "betGroessen", "raiseGroessen", "allIn", "minImmer", "rake", "keinFlopKeinRake", "historie", "episoden", "auswertungen", "zeitlimitMs", "seed", "waehrung"];
  fordern(Object.keys(eingabe).every((k) => erlaubt.includes(k)), "Das Modell enthält nicht unterstützte Optionen.");
  for (const flag of ["allIn", "minImmer", "keinFlopKeinRake"])
    fordern(eingabe[flag] === undefined || typeof eingabe[flag] === "boolean", "Ungültige Ja/Nein-Option.");
  fordern(Array.isArray(eingabe.spieler) && eingabe.spieler.every((p) => p && (p.gefoldet === undefined || typeof p.gefoldet === "boolean")
    && (p.range === undefined || typeof p.range === "string")), "Ungültiger Spielerstatus oder Range.");
  if (eingabe.rake !== undefined) fordern(eingabe.rake && typeof eingabe.rake === "object"
    && Object.keys(eingabe.rake).every((k) => ["prozent", "cap", "rundung", "verteilung"].includes(k)), "Unbekannte Rake-Option.");
  if (eingabe.strasse === "preflop") fordern(eingabe.pot === undefined && eingabe.toepfe === undefined,
    "Preflop ergeben sich Pots aus Blinds und Ante; keine zusätzlichen Anfangspots angeben.");
  if (eingabe.toepfe !== undefined) {
    const n = eingabe.spieler.length, haupt = eingabe.toepfe?.[0];
    fordern(Array.isArray(eingabe.toepfe) && haupt && haupt.betrag === eingabe.pot
      && Array.isArray(haupt.berechtigt) && haupt.berechtigt.length === n
      && Array.from({ length: n }, (_, i) => i).every((i) => haupt.berechtigt.includes(i)),
    "Das Modell muss mit dem angegebenen Hauptpot für alle Sitze beginnen.");
  }
  fordern(eingabe.waehrung === undefined || ["BB", "€", "$", "Chips"].includes(eingabe.waehrung), "Unbekannte Betragseinheit.");
  const start = holdemStarten(eingabe), n = start.runde.n, hero = eingabe.hero;
  fordern(Number.isInteger(hero) && hero >= 0 && hero < n && start.runde.amZug === hero,
    "Nach der Historie muss der ausgewählte Hero am Zug sein. Position/Historie prüfen.");
  const hand = kartenLesen(eingabe.heroHand || "");
  fordern(hand.length === 2 && hand.every((k) => !start.board.includes(k)), "Zwei gültige Hero-Karten ohne Boardkonflikt angeben.");
  const ranges = eingabe.spieler.map((p) => bereichLesen(p.range || "random", start.board));
  const handKey = [...hand].sort((a, b) => a - b).join(",");
  fordern(ranges[hero].some((h) => [...h.karten].sort((a, b) => a - b).join(",") === handKey), "Die konkrete Hero-Hand muss in Heros Modellrange liegen.");
  const integer = (x, name, min, max) => { fordern(Number.isInteger(x) && x >= min && x <= max, name + " ist ungültig."); return x; };
  const episoden = integer(eingabe.episoden ?? 100000, "Trajektorienzahl", 100, REGELN.alleStrassenEpisodenMax);
  const auswertungen = integer(eingabe.auswertungen ?? 512, "EV-Stichproben", 64, REGELN.alleStrassenAuswertungenMax);
  const zeit = integer(eingabe.zeitlimitMs ?? REGELN.laufzeitStandardMs, "Lernbudget", 100, REGELN.laufzeitMaxMs);
  const seed = integer(eingabe.seed ?? 20261130, "Startwert", 0, 4294967295);
  // Vor einer Feldübernahme müssen sowohl das gesamte Informationsspiel als
  // auch die spätere Abfrage dieser konkreten Hand einen gültigen Deal haben.
  // Ein eigener Seed verändert weder die Lern- noch die EV-Zufallsfolge.
  const ziehen = dealer(ranges, start.board);
  const bedingt = ranges.map((r, i) => i === hero ? [{ karten: hand, gewicht: 1 }] : r);
  const evalZiehen = dealer(bedingt, start.board);
  const pruefRng = zufall((seed ^ 0x85ebca6b) >>> 0);
  ziehen(pruefRng); evalZiehen(pruefRng);
  return { start, n, hero, hand, ranges, episoden, auswertungen, zeit, seed, ziehen, evalZiehen };
}

/** Experimentelle Strategie-Näherung mit kompletten künftigen Streets.
 * Kein GTO-Nachweis und keine Gleichsetzung von EV-Samplingfehler mit Solverfehler.
 */
export function holdemLoesen(eingabe) {
  const beginn = Date.now();
  const { start, n, hero, hand, ranges, episoden, auswertungen, zeit, seed, ziehen, evalZiehen } = holdemPruefen(eingabe);
  const rng = zufall(seed);
  const lerner = new OutcomeLerner({ spielerzahl: n, infosMax: REGELN.alleStrassenInfosMax,
    schritteMax: REGELN.alleStrassenSchritteMax, exploration: REGELN.alleStrassenExploration });
  const besucht = new Set(), e = start.runde.modell.einheit, rootRest = [...start.runde.rest];
  let haende, voll, abrechnung, endzustand;
  const spiel = {
    terminal: holdemTerminal, spieler: (s) => { besucht.add(s.phase); return s.runde.amZug; }, aktionen: holdemAktionen,
    information: (s, p) => holdemInformation(s, haende[p], p),
    folge: (s, a) => bisEntscheidung(holdemAktion(s, a), voll),
    nutzen: (s, p) => {
      if (endzustand !== s) { endzustand = s; abrechnung = holdemAbrechnen(s, haende); }
      return (abrechnung.auszahlungen[p] + s.runde.rest[p] - rootRest[p]) * e;
    }
  };
  let stopGrund = "Trajektoriengrenze erreicht";
  const lernenStart = Date.now();
  for (let i = 0; i < episoden; i++) {
    haende = ziehen(rng); voll = runout(start.board, haende, rng); endzustand = null;
    try { lerner.episode(spiel, start, rng); }
    catch (fehler) { if (fehler.code !== "INFO_BUDGET") throw fehler; stopGrund = fehler.message; break; }
    if (Date.now() - lernenStart >= zeit) { stopGrund = "Lernzeitbudget erreicht"; break; }
  }
  const aktionen = holdemAktionen(start), key = holdemInformation(start, hand, hero);
  const haeufigkeiten = lerner.strategie(key, aktionen.length, true), info = lerner.eintrag(key, aktionen.length, false);
  const evalRng = zufall((seed ^ 0x9e3779b9) >>> 0);
  const werte = aktionen.map(() => ({ mittel: 0, m2: 0 }));
  let evalEntscheidungen = 0, ungelernt = 0, wenigGelernt = 0;
  for (let j = 0; j < auswertungen; j++) {
    haende = evalZiehen(evalRng); voll = runout(start.board, haende, evalRng);
    const aktionsSeed = Math.floor(evalRng() * 4294967296);
    for (let a = 0; a < aktionen.length; a++) {
      if (aktionen[a].typ === "fold") continue; // Fold-EV ist am Einstieg exakt 0.
      const arng = zufall(aktionsSeed); let s = bisEntscheidung(holdemAktion(start, aktionen[a]), voll), schritte = 1;
      while (!holdemTerminal(s)) {
        fordern(schritte++ < REGELN.alleStrassenSchritteMax, "EV-Pfad überschreitet das Aktionsbudget.");
        const p = s.runde.amZug, legal = holdemAktionen(s), ikey = holdemInformation(s, haende[p], p);
        const eintrag = lerner.eintrag(ikey, legal.length, false);
        evalEntscheidungen++; if (!eintrag?.updates) ungelernt++;
        if ((eintrag?.updates ?? 0) < 20) wenigGelernt++;
        const sigma = lerner.strategie(ikey, legal.length, true), wahl = gewichtZieher(sigma)(arng);
        s = bisEntscheidung(holdemAktion(s, legal[wahl]), voll);
      }
      const u = (holdemAbrechnen(s, haende).auszahlungen[hero] + s.runde.rest[hero] - rootRest[hero]) * e;
      const delta = u - werte[a].mittel; werte[a].mittel += delta / (j + 1); werte[a].m2 += delta * (u - werte[a].mittel);
    }
  }
  const pot = potChips(start) * e, unter = -rootRest[hero] * e, ober = pot + summe(rootRest.filter((_, i) => i !== hero)) * e;
  const radius = (ober - unter) * Math.sqrt(Math.log(2 * aktionen.length / 0.05) / (2 * auswertungen));
  const zeilen = aktionen.map((a, i) => ({ aktion: a.text, typ: a.typ, betrag: a.auf === undefined ? null : a.auf * e,
    haeufigkeit: haeufigkeiten[i], ev: werte[i].mittel, standardfehler: Math.sqrt(werte[i].m2 / (auswertungen - 1) / auswertungen),
    intervall95: a.typ === "fold" ? [0, 0] : [Math.max(unter, werte[i].mittel - radius), Math.min(ober, werte[i].mittel + radius)] }));
  let beste = 0; for (let i = 1; i < zeilen.length; i++) if (zeilen[i].ev > zeilen[beste].ev) beste = i;
  return {
    methode: "Eigenes Online-Outcome-Sampling-MCCFR", gtoNachweis: false,
    strasse: STRASSEN[start.phase], modellStrassen: STRASSEN.slice(start.phase), besuchteStrassen: [...besucht].sort().map((x) => STRASSEN[x]),
    hero, heroHand: hand.map(karteText).join(""), heroPosition: start.namen[hero], heroRangeKombos: ranges[hero].length, spieler: n,
    episoden: lerner.episoden, infos: lerner.infos.size, rootBesuche: info?.updates ?? 0,
    laufzeitMs: Date.now() - beginn, stopGrund, pot, auswertungen, aktionen: zeilen,
    hoechsterStichprobenEV: zeilen[beste].aktion,
    ungelerntAnteil: evalEntscheidungen ? ungelernt / evalEntscheidungen : 0,
    wenigGelerntAnteil: evalEntscheidungen ? wenigGelernt / evalEntscheidungen : 0,
    stacks: eingabe.spieler.map((p, i) => ({ position: start.namen[i], gefoldet: start.runde.gefoldet[i],
      rundenstart: start.startStacks[i] * e, rest: start.runde.rest[i] * e,
      effektivMitHero: Math.min(start.startStacks[hero], start.startStacks[i]) * e })),
    hinweis: "Experimentelle Strategienäherung über alle verbleibenden Streets. Keine gemessene Ausnutzbarkeit und kein GTO-Nachweis. EV-Intervalle betreffen nur die Stichprobenauswertung der gelernten Strategie; seltene/untrainierte Fortsetzungen können die Strategie stark beeinflussen."
  };
}
