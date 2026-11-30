/**
 * Poker-Labor: deterministische Fachlogik ohne Oberfläche oder Netzwerk.
 * Karten: Rang 2..A, Farbe c/d/h/s, intern Rangindex * 4 + Farbe.
 */
export const REGELN = Object.freeze({
  sitzNamen: {
    2: ["BTN/SB", "BB"], 3: ["SB", "BB", "BTN"], 4: ["SB", "BB", "CO", "BTN"],
    5: ["SB", "BB", "UTG", "CO", "BTN"], 6: ["SB", "BB", "UTG", "HJ", "CO", "BTN"],
    7: ["SB", "BB", "UTG", "UTG+1", "HJ", "CO", "BTN"],
    8: ["SB", "BB", "UTG", "UTG+1", "LJ", "HJ", "CO", "BTN"],
    9: ["SB", "BB", "UTG", "UTG+1", "UTG+2", "LJ", "HJ", "CO", "BTN"]
  },
  alleStrassenInfosMax: 100000, alleStrassenSchritteMax: 256, alleStrassenEpisodenMax: 500000,
  alleStrassenAuswertungenMax: 5000, alleStrassenExploration: 0.6,
  multiwayKnotenMax: 12000, multiwayTiefeMax: 256, multiwayProduktMax: 50000,
  multiwayFaelleMax: 4096, multiwayZellenMax: 6000000, multiwayInfosMax: 120000,
  multiwayRangeMax: 1326, multiwayAnzeigeMax: 128, multiwayIterationenMax: 500000,
  spielerMax: 9, icmSpielerMax: 12, riverKombosMax: 64,
  equitySamplesMax: 50000, iterationenMax: 20000, laufzeitMaxMs: 15000,
  dateiMaxBytes: 200000, laufzeitStandardMs: 8000, equityAlpha: 0.05, modell: "river-eine-bet-v1"
});

const RAENGE = "23456789TJQKA";
const FARBEN = "cdhs";
const SUM = (werte) => werte.reduce((a, b) => a + b, 0);

function fordern(bedingung, meldung) {
  if (!bedingung) throw new Error(meldung);
}

function zahl(wert, name, min = 0, max = Number.MAX_SAFE_INTEGER) {
  fordern(typeof wert === "number" && Number.isFinite(wert) && wert >= min && wert <= max,
    name + " liegt außerhalb des erlaubten Bereichs.");
  return wert;
}

export function karteText(karte) {
  fordern(Number.isInteger(karte) && karte >= 0 && karte < 52, "Ungültige Karte.");
  return RAENGE[Math.floor(karte / 4)] + FARBEN[karte % 4];
}

export function kartenLesen(text) {
  fordern(typeof text === "string" && text.length <= 10000, "Kartentext ist ungültig.");
  const norm = text.replaceAll("♣", "c").replaceAll("♦", "d")
    .replaceAll("♥", "h").replaceAll("♠", "s").replace(/10(?=[cdhs])/gi, "T");
  const karten = [];
  const rest = norm.replace(/([2-9TJQKA])([cdhs])/gi, (_, rang, farbe) => {
    karten.push(RAENGE.indexOf(rang.toUpperCase()) * 4 + FARBEN.indexOf(farbe.toLowerCase()));
    return "";
  });
  fordern(/^[\s,;]*$/.test(rest), "Karten als As, Kd, Tc oder mit Farbsymbolen eingeben.");
  fordern(new Set(karten).size === karten.length, "Eine Karte wurde mehrfach angegeben.");
  return karten;
}

function eindeutig(karten) {
  fordern(new Set(karten).size === karten.length, "Karten überschneiden sich.");
}

export function bereichLesen(text, toteKarten = []) {
  fordern(typeof text === "string" && text.length <= 20000, "Range ist ungültig.");
  const tot = new Set(toteKarten);
  const kombos = new Map();
  function hinzufuegen(a, b, gewicht) {
    if (a === b || tot.has(a) || tot.has(b)) return;
    const karten = [Math.min(a, b), Math.max(a, b)];
    const key = karten.join("-");
    fordern(!kombos.has(key), "Range enthält überlappende Einträge: " + karten.map(karteText).join(""));
    kombos.set(key, { karten, gewicht });
  }
  function klasse(r1, r2, modus, gewicht) {
    for (let f1 = 0; f1 < 4; f1++) for (let f2 = 0; f2 < 4; f2++) {
      if (r1 === r2 && f1 >= f2) continue;
      if (modus === "s" && f1 !== f2) continue;
      if (modus === "o" && f1 === f2) continue;
      hinzufuegen(r1 * 4 + f1, r2 * 4 + f2, gewicht);
    }
  }
  const norm = text.replaceAll("♣", "c").replaceAll("♦", "d").replaceAll("♥", "h").replaceAll("♠", "s").replace(/10(?=[cdhs])/gi, "T")
    .replace(/([2-9TJQKA][cdhs])\s+([2-9TJQKA][cdhs])(?=\s|,|;|:|$)/gi, "$1$2");
  const tokens = norm.trim().split(/[\s,;]+/).filter(Boolean);
  fordern(tokens.length > 0, "Bitte eine Range angeben.");
  for (const token of tokens) {
    const teile = token.split(":");
    fordern(teile.length <= 2, "Range-Gewicht ist ungültig.");
    const gewicht = teile.length === 2 ? Number(teile[1]) : 1;
    zahl(gewicht, "Range-Gewicht", Number.MIN_VALUE, 1000000);
    const hand = teile[0];
    if (/^random$/i.test(hand)) {
      for (let a = 0; a < 52; a++) for (let b = a + 1; b < 52; b++) hinzufuegen(a, b, gewicht);
      continue;
    }
    if (/^(?:[2-9TJQKA][cdhs]){2}$/i.test(hand)) {
      const k = kartenLesen(hand);
      hinzufuegen(k[0], k[1], gewicht);
      continue;
    }
    const m = /^([2-9TJQKA])([2-9TJQKA])([so]?)(\+?)$/i.exec(hand);
    fordern(m, "Unbekannte Range: " + token + ". Beispiele: QQ+, AJs+, KQo, AsKd.");
    const a = RAENGE.indexOf(m[1].toUpperCase());
    const b = RAENGE.indexOf(m[2].toUpperCase());
    const modus = m[3].toLowerCase();
    fordern(a >= b, "Bei Handklassen zuerst den höheren Rang schreiben.");
    fordern(a !== b || !modus, "Paare erhalten kein s/o.");
    if (m[4] && a === b) {
      for (let rang = a; rang < 13; rang++) klasse(rang, rang, "", gewicht);
    } else if (m[4]) {
      for (let rang = b; rang < a; rang++) klasse(a, rang, modus, gewicht);
    } else klasse(a, b, modus, gewicht);
  }
  fordern(kombos.size > 0, "Nach Kartenentfernung bleibt keine Kombination übrig.");
  return [...kombos.values()];
}

function straight(mask) {
  if (mask & (1 << 14)) mask |= 1 << 1;
  for (let hoch = 14; hoch >= 5; hoch--) if (((mask >> (hoch - 4)) & 31) === 31) return hoch;
  return 0;
}

function punkte(kategorie, raenge) {
  let wert = kategorie;
  for (let i = 0; i < 5; i++) wert = wert * 15 + (raenge[i] || 0);
  return wert;
}

function wertIntern(karten) {
  const anzahl = new Uint8Array(15);
  const farben = [[], [], [], []];
  let maske = 0;
  for (const karte of karten) {
    const rang = Math.floor(karte / 4) + 2;
    anzahl[rang]++;
    farben[karte % 4].push(rang);
    maske |= 1 << rang;
  }
  const raenge = [];
  const paare = [];
  const drillinge = [];
  let vierling = 0;
  for (let r = 14; r >= 2; r--) {
    if (anzahl[r]) raenge.push(r);
    if (anzahl[r] >= 2) paare.push(r);
    if (anzahl[r] >= 3) drillinge.push(r);
    if (anzahl[r] === 4) vierling = r;
  }
  const flush = farben.find((f) => f.length >= 5);
  if (flush) {
    let fmaske = 0;
    for (const r of flush) fmaske |= 1 << r;
    const sf = straight(fmaske);
    if (sf) return punkte(8, [sf]);
  }
  if (vierling) return punkte(7, [vierling, ...raenge.filter((r) => r !== vierling).slice(0, 1)]);
  if (drillinge.length) {
    const paar = paare.find((r) => r !== drillinge[0]);
    if (paar) return punkte(6, [drillinge[0], paar]);
  }
  if (flush) return punkte(5, flush.sort((a, b) => b - a).slice(0, 5));
  const strasse = straight(maske);
  if (strasse) return punkte(4, [strasse]);
  if (drillinge.length) return punkte(3, [drillinge[0], ...raenge.filter((r) => r !== drillinge[0]).slice(0, 2)]);
  if (paare.length >= 2) return punkte(2, [...paare.slice(0, 2), raenge.find((r) => !paare.slice(0, 2).includes(r))]);
  if (paare.length) return punkte(1, [paare[0], ...raenge.filter((r) => r !== paare[0]).slice(0, 3)]);
  return punkte(0, raenge.slice(0, 5));
}

export function handwert(karten) {
  fordern(Array.isArray(karten) && karten.length >= 5 && karten.length <= 7, "Handbewertung benötigt 5 bis 7 Karten.");
  fordern(karten.every((k) => Number.isInteger(k) && k >= 0 && k < 52), "Ungültige Karte.");
  eindeutig(karten);
  return wertIntern(karten);
}

export function zufall(seed = 123456789) {
  zahl(seed, "Seed", 0, 4294967295);
  fordern(Number.isInteger(seed), "Seed muss ganzzahlig sein.");
  let zustand = seed >>> 0;
  return () => {
    zustand = (zustand + 0x6d2b79f5) | 0;
    let t = Math.imul(zustand ^ (zustand >>> 15), 1 | zustand);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gewichteSkalieren(range) {
  const maximum = Math.max(...range.map((kombo) => kombo.gewicht));
  return range.map((kombo) => ({ ...kombo, gewicht: kombo.gewicht / maximum }));
}

function getrennt(a, b) {
  return !a.some((k) => b.includes(k));
}

export function equityBerechnen(eingabe) {
  const hero = kartenLesen(eingabe.hero);
  const board = kartenLesen(eingabe.board || "");
  fordern(hero.length === 2, "Hero benötigt genau zwei Karten.");
  fordern([0, 3, 4, 5].includes(board.length), "Board benötigt 0, 3, 4 oder 5 Karten.");
  eindeutig([...hero, ...board]);
  fordern(Array.isArray(eingabe.gegner) && eingabe.gegner.length >= 1
    && eingabe.gegner.length < REGELN.spielerMax, "Ein bis acht gegnerische Ranges angeben.");
  const ranges = eingabe.gegner.map((r) => bereichLesen(r, [...hero, ...board]));
  const produkt = ranges.reduce((n, r) => n * r.length, 1);
  let n = 0, gesamt = 0, anteilSum = 0, siege = 0, splits = 0;
  function auswerten(haende, vollBoard, gewicht) {
    const werte = [hero, ...haende].map((h) => wertIntern([...h, ...vollBoard]));
    const best = Math.max(...werte);
    const gleich = werte.filter((w) => w === best).length;
    const anteil = werte[0] === best ? 1 / gleich : 0;
    n++;
    gesamt += gewicht;
    anteilSum += gewicht * anteil;
    if (anteil === 1) siege += gewicht;
    if (anteil > 0 && anteil < 1) splits += gewicht;
  }
  const exakt = board.length === 5 && produkt <= 100000;
  if (exakt) {
    // Zwei Durchläufe: erst das größte GÜLTIGE gemeinsame Log-Gewicht
    // finden, dann relativ dazu exponentieren. Große, aber durch Blocker
    // unmögliche Kombinationen dürfen die Skala nicht bestimmen.
    let maxLog = -Infinity;
    function kombinationen(tiefe, benutzt, haende, logGewicht, auswertung) {
      if (tiefe === ranges.length) {
        if (auswertung) auswerten(haende, board, Math.exp(logGewicht - maxLog));
        else maxLog = Math.max(maxLog, logGewicht);
        return;
      }
      for (const kombo of ranges[tiefe]) {
        if (!getrennt(kombo.karten, benutzt)) continue;
        kombinationen(tiefe + 1, [...benutzt, ...kombo.karten], [...haende, kombo.karten],
          logGewicht + Math.log(kombo.gewicht), auswertung);
      }
    }
    kombinationen(0, [...hero, ...board], [], 0, false);
    fordern(Number.isFinite(maxLog), "Die gegnerischen Ranges sind gemeinsam nicht möglich.");
    kombinationen(0, [...hero, ...board], [], 0, true);
  } else {
    const ziel = zahl(eingabe.samples ?? 5000, "Samples", 100, REGELN.equitySamplesMax);
    fordern(Number.isInteger(ziel), "Samples müssen ganzzahlig sein.");
    const rng = zufall(eingabe.seed ?? 20261130);
    const samplingRanges = ranges.map(gewichteSkalieren);
    const summen = samplingRanges.map((r) => SUM(r.map((h) => h.gewicht)));
    const kumuliert = samplingRanges.map((r) => { let s = 0; return r.map((h) => (s += h.gewicht)); });
    let versuche = 0;
    while (n < ziel && versuche++ < ziel * 100) {
      // Gesamte unabhängige Ziehung verwerfen: erhält die korrekte gemeinsame
      // Produktverteilung, bedingt auf widerspruchsfreie Karten.
      const benutzt = [...hero, ...board];
      const haende = [];
      let gueltig = true;
      for (let p = 0; p < ranges.length; p++) {
        const r = rng() * summen[p];
        let index = kumuliert[p].findIndex((s) => s > r);
        if (index < 0) index = ranges[p].length - 1;
        const hand = ranges[p][index].karten;
        if (!getrennt(hand, benutzt)) { gueltig = false; break; }
        benutzt.push(...hand);
        haende.push(hand);
      }
      if (!gueltig) continue;
      const rest = Array.from({ length: 52 }, (_, i) => i).filter((k) => !benutzt.includes(k));
      const voll = [...board];
      for (let j = 0; voll.length < 5; j++) {
        const index = j + Math.floor(rng() * (rest.length - j));
        [rest[j], rest[index]] = [rest[index], rest[j]];
        voll.push(rest[j]);
      }
      auswerten(haende, voll, 1);
    }
    fordern(n === ziel, "Zu viele Kartenkonflikte. Ranges vereinfachen oder genauer angeben.");
  }
  fordern(gesamt > 0, "Die gegnerischen Ranges sind gemeinsam nicht möglich.");
  const equity = anteilSum / gesamt;
  // Hoeffding für unabhängige Potanteile in [0,1]; bleibt auch bei null
  // beobachteter Varianz und bei Multiway-Splits konservativ.
  const radius = exakt ? 0 : Math.sqrt(Math.log(2 / REGELN.equityAlpha) / (2 * n));
  return {
    methode: exakt ? "Exakte River-Enumeration" : "Monte-Carlo",
    equity, sieg: siege / gesamt, split: splits / gesamt,
    verlust: 1 - (siege + splits) / gesamt, samples: n,
    intervallMethode: exakt ? null : "Hoeffding (konservativ)",
    intervall95: exakt ? null : [Math.max(0, equity - radius), Math.min(1, equity + radius)],
    seed: exakt ? null : (eingabe.seed ?? 20261130), spieler: ranges.length + 1
  };
}

export function icmBerechnen(stacks, auszahlungen) {
  fordern(Array.isArray(stacks) && stacks.length >= 2 && stacks.length <= REGELN.icmSpielerMax,
    "ICM unterstützt 2 bis 12 verbleibende Spieler.");
  stacks.forEach((s) => zahl(s, "Stack", Number.MIN_VALUE, 1e12));
  fordern(Array.isArray(auszahlungen) && auszahlungen.length >= 1 && auszahlungen.length <= stacks.length,
    "Auszahlungen für höchstens die Anzahl verbleibender Spieler angeben.");
  auszahlungen.forEach((p, i) => {
    zahl(p, "Auszahlung", 0, 1e12);
    if (i) fordern(p <= auszahlungen[i - 1], "Auszahlungen absteigend nach Platz eingeben.");
  });
  fordern(SUM(auszahlungen) > 0, "Mindestens eine Auszahlung muss positiv sein.");
  const n = stacks.length, gesamt = SUM(stacks);
  const wahrscheinlichkeit = new Float64Array(1 << n);
  const anteile = new Float64Array(n);
  wahrscheinlichkeit[0] = 1;
  for (let maske = 0; maske < (1 << n) - 1; maske++) {
    let platz = 0;
    for (let i = 0; i < n; i++) if (maske & (1 << i)) platz++;
    if (platz >= auszahlungen.length || !wahrscheinlichkeit[maske]) continue;
    const rest = SUM(stacks.filter((_, i) => !(maske & (1 << i))));
    for (let i = 0; i < n; i++) if (!(maske & (1 << i))) {
      const p = wahrscheinlichkeit[maske] * (stacks[i] / rest);
      anteile[i] += p * auszahlungen[platz];
      wahrscheinlichkeit[maske | (1 << i)] += p;
    }
  }
  return {
    methode: "Exaktes Malmuth-Harville-ICM", preispool: SUM(auszahlungen),
    spieler: Array.from(anteile, (wert, i) => ({
      stack: stacks[i], chipAnteil: stacks[i] / gesamt,
      preisgeldEV: wert, preisgeldAnteil: wert / SUM(auszahlungen)
    }))
  };
}

function strategie(regret, offset) {
  const a = Math.max(0, regret[offset]), b = Math.max(0, regret[offset + 1]);
  return a + b > 0 ? b / (a + b) : 0.5;
}

function mittel(summe, offset) {
  const gesamt = summe[offset] + summe[offset + 1];
  return gesamt > 0 ? summe[offset + 1] / gesamt : 0.5;
}

/**
 * Eigenes Full-tree CFR. Vier Informationsmengen je privater Hand:
 * a: OOP am Anfang, b: IP nach Check, c: IP gegen Bet, d: OOP nach Check/Bet.
 * Aktion 1 ist jeweils Bet bzw. Call. Eine fixe Betgröße; keine Raises/Rake.
 */
export function riverLoesen(eingabe) {
  const start = Date.now();
  const board = kartenLesen(eingabe.board);
  fordern(board.length === 5, "River-Solver benötigt genau fünf Boardkarten.");
  const oop = bereichLesen(eingabe.oop, board);
  const ip = bereichLesen(eingabe.ip, board);
  fordern(oop.length <= REGELN.riverKombosMax && ip.length <= REGELN.riverKombosMax,
    "Für den River-Solver sind höchstens 64 Kombinationen je Range erlaubt.");
  const pot = zahl(eingabe.pot, "Pot", 0.01, 1e9);
  const bet = zahl(eingabe.bet, "Bet", 0.01, 1e9);
  const stack = zahl(eingabe.stack ?? bet, "Effektiver Reststack", 0.01, 1e9);
  fordern(bet <= stack, "Die Bet übersteigt den effektiven Reststack.");
  const zielIter = zahl(eingabe.iterationen ?? 4000, "Iterationen", 100, REGELN.iterationenMax);
  fordern(Number.isInteger(zielIter), "Iterationen müssen ganzzahlig sein.");
  const zeitlimit = zahl(eingabe.zeitlimitMs ?? REGELN.laufzeitStandardMs, "Zeitlimit", 100, REGELN.laufzeitMaxMs);
  const toleranz = zahl(eingabe.toleranz ?? 0.002, "Toleranz als Potanteil", 0, 0.1);
  const h = pot / 2, t = h + bet;
  const werte0 = oop.map((c) => wertIntern([...c.karten, ...board]));
  const werte1 = ip.map((c) => wertIntern([...c.karten, ...board]));
  const paare = [];
  let maxLog = -Infinity, normal = 0;
  for (let i = 0; i < oop.length; i++) for (let j = 0; j < ip.length; j++) {
    if (!getrennt(oop[i].karten, ip[j].karten)) continue;
    const logGewicht = Math.log(oop[i].gewicht) + Math.log(ip[j].gewicht);
    maxLog = Math.max(maxLog, logGewicht);
    paare.push({ i, j, logGewicht, w: 0, s: Math.sign(werte0[i] - werte1[j]) });
  }
  fordern(paare.length > 0, "Die beiden Ranges haben keine gemeinsam möglichen Kombinationen.");
  for (const p of paare) { p.w = Math.exp(p.logGewicht - maxLog); normal += p.w; }
  for (const p of paare) p.w /= normal;
  const counts = [oop.length, ip.length, ip.length, oop.length];
  const regrets = counts.map((n) => new Float64Array(n * 2));
  const summen = counts.map((n) => new Float64Array(n * 2));
  const aktuell = counts.map((n) => new Float64Array(n));
  const durchschnitt = () => counts.map((n, k) => Array.from({ length: n }, (_, i) => mittel(summen[k], i * 2)));

  function bewerten(profil) {
    const [a, b, c, d] = profil;
    const br0 = Array.from({ length: oop.length }, () => [0, 0, 0, 0]);
    const br1 = Array.from({ length: ip.length }, () => [0, 0, 0, 0]);
    let wert = 0;
    for (const { i, j, w, s } of paare) {
      const vsbet = (1 - c[j]) * h + c[j] * s * t;
      const nachBet = (1 - d[i]) * -h + d[i] * s * t;
      const check = (1 - b[j]) * s * h + b[j] * nachBet;
      wert += w * ((1 - a[i]) * check + a[i] * vsbet);
      br0[i][0] += w * (1 - b[j]) * s * h;
      br0[i][1] += w * b[j] * -h;
      br0[i][2] += w * b[j] * s * t;
      br0[i][3] += w * vsbet;
      br1[j][0] += w * (1 - a[i]) * -s * h;
      br1[j][1] += w * (1 - a[i]) * -nachBet;
      br1[j][2] += w * a[i] * -h;
      br1[j][3] += w * a[i] * -s * t;
    }
    // Entscheidungen erst NACH Summation über unbekannte gegnerische Hände.
    const beste0 = SUM(br0.map((v) => Math.max(v[0] + Math.max(v[1], v[2]), v[3])));
    const beste1 = SUM(br1.map((v) => Math.max(v[0], v[1]) + Math.max(v[2], v[3])));
    return { wert, beste0, beste1, exploitability: Math.max(0, (beste0 + beste1) / 2) };
  }

  let iterationen = 0;
  for (let it = 0; it < zielIter; it++) {
    for (let k = 0; k < counts.length; k++) for (let n = 0; n < counts[k]; n++)
      aktuell[k][n] = strategie(regrets[k], n * 2);
    const [a, b, c, d] = aktuell;
    for (const { i, j, w, s } of paare) {
      const vsbet = (1 - c[j]) * h + c[j] * s * t;
      const nachBet = (1 - d[i]) * -h + d[i] * s * t;
      const check = (1 - b[j]) * s * h + b[j] * nachBet;
      const wert = (1 - a[i]) * check + a[i] * vsbet;
      regrets[0][2 * i] += w * (check - wert);
      regrets[0][2 * i + 1] += w * (vsbet - wert);
      regrets[1][2 * j] += w * (1 - a[i]) * (check - s * h);
      regrets[1][2 * j + 1] += w * (1 - a[i]) * (check - nachBet);
      regrets[2][2 * j] += w * a[i] * (vsbet - h);
      regrets[2][2 * j + 1] += w * a[i] * (vsbet - s * t);
      regrets[3][2 * i] += w * b[j] * (-h - nachBet);
      regrets[3][2 * i + 1] += w * b[j] * (s * t - nachBet);
    }
    for (let k = 0; k < counts.length; k++) for (let n = 0; n < counts[k]; n++) {
      const reach = k === 3 ? 1 - a[n] : 1;
      summen[k][2 * n] += reach * (1 - aktuell[k][n]);
      summen[k][2 * n + 1] += reach * aktuell[k][n];
    }
    iterationen++;
    if (iterationen % 100 === 0) {
      if (bewerten(durchschnitt()).exploitability <= toleranz * pot) break;
      if (Date.now() - start >= zeitlimit) break;
    }
  }
  const profil = durchschnitt(), qualitaet = bewerten(profil);
  const [a, b, c, d] = profil;
  const evs = counts.map((n) => Array.from({ length: n }, () => [0, 0, 0]));
  for (const { i, j, w, s } of paare) {
    const vsbet = (1 - c[j]) * h + c[j] * s * t;
    const nachBet = (1 - d[i]) * -h + d[i] * s * t;
    const check = (1 - b[j]) * s * h + b[j] * nachBet;
    const werte = [[check, vsbet, w], [-s * h, -nachBet, w * (1 - a[i])],
      [-h, -s * t, w * a[i]], [-h, s * t, w * b[j]]];
    for (let k = 0; k < 4; k++) {
      const index = k === 0 || k === 3 ? i : j;
      evs[k][index][0] += werte[k][0] * werte[k][2];
      evs[k][index][1] += werte[k][1] * werte[k][2];
      evs[k][index][2] += werte[k][2];
    }
  }
  const namen = ["OOP: Anfang", "IP: nach Check", "IP: gegen Bet", "OOP: nach Check / Bet"];
  const aktionen = [["Check", "Bet"], ["Check", "Bet"], ["Fold", "Call"], ["Fold", "Call"]];
  const knoten = counts.map((n, k) => ({
    name: namen[k], aktionen: aktionen[k],
    haende: Array.from({ length: n }, (_, i) => {
      const kombo = (k === 0 || k === 3 ? oop : ip)[i];
      const ev = evs[k][i], erreichbar = ev[2] > 1e-14;
      return {
        hand: kombo.karten.map(karteText).join(""), gewicht: kombo.gewicht,
        haeufigkeiten: [1 - profil[k][i], profil[k][i]], erreichbar,
        ev: erreichbar ? [ev[0] / ev[2] + h, ev[1] / ev[2] + h] : [null, null]
      };
    })
  }));
  return {
    modell: REGELN.modell, methode: "Eigenes Full-tree CFR", pot, bet, stack, iterationen,
    laufzeitMs: Date.now() - start, kombinationsPaare: paare.length,
    exploitability: qualitaet.exploitability,
    exploitabilityPot: qualitaet.exploitability / pot,
    zielErreicht: qualitaet.exploitability <= toleranz * pot,
    oopEV: qualitaet.wert + h, ipEV: -qualitaet.wert + h,
    bestResponseOop: qualitaet.beste0 + h, bestResponseIp: qualitaet.beste1 + h,
    knoten
  };
}

export function handverlaufLesen(text) {
  fordern(typeof text === "string" && text.length <= REGELN.dateiMaxBytes, "Handverlauf ist zu groß.");
  fordern(/\*\*\* SUMMARY \*\*\*/i.test(text), "Nur abgeschlossene Hände mit *** SUMMARY *** importieren.");
  fordern((text.match(/\*\*\* SUMMARY \*\*\*/gi) || []).length === 1, "Bitte genau eine abgeschlossene Hand importieren.");
  const hero = /Dealt to (.+?) \[([^\]]+)\]/i.exec(text);
  fordern(hero, "Eigene Karten fehlen. Unterstützt wird PokerStars-ähnlicher Handverlauftext.");
  const karten = kartenLesen(hero[2]);
  fordern(karten.length === 2, "Eigene Karten im Handverlauf sind ungültig.");
  let board = [];
  const summary = /(?:^|\n)Board \[([^\]]+)\]/i.exec(text);
  if (summary) board = kartenLesen(summary[1]);
  else {
    const zeilen = text.split(/\r?\n/);
    for (const zeile of zeilen) if (/^\*\*\* (FLOP|TURN|RIVER) \*\*\*/.test(zeile)) {
      const klammern = [...zeile.matchAll(/\[([^\]]+)\]/g)];
      const letzte = klammern.flatMap((m) => kartenLesen(m[1]));
      if (letzte.length >= board.length) board = letzte;
    }
  }
  fordern([0, 3, 4, 5].includes(board.length), "Board im Handverlauf ist ungültig.");
  eindeutig([...karten, ...board]);
  const blinds = /\(([€$£]?[\d.]+)\/([€$£]?[\d.]+)/.exec(text);
  return {
    abgeschlossen: true, hero: karten.map(karteText).join(" "),
    board: board.map(karteText).join(" "),
    blinds: blinds ? [blinds[1], blinds[2]] : null,
    format: "PokerStars-ähnlicher Text", hinweis: "Gegnerische Ranges müssen als Annahme ergänzt werden."
  };
}
