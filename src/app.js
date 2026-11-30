"use strict";
(() => {
  const konfig = JSON.parse(document.getElementById("app-config").textContent);
  const LIMITS = konfig.regeln;
  const VERSION = konfig.version;
  const $ = (id) => document.getElementById(id);
  const format = (n, stellen = 2) => Number(n).toLocaleString("de-DE", { maximumFractionDigits: stellen, minimumFractionDigits: 0 });
  const prozent = (n, stellen = 1) => format(100 * n, stellen) + " %";
  const el = (tag, text, klasse) => {
    const node = document.createElement(tag);
    if (text !== undefined && text !== null) node.textContent = text;
    if (klasse) node.className = klasse;
    return node;
  };
  let worker = null, auftrag = 0, aktiveForm = null, letzteLoesung = null, solverEingaben = null;
  let icmProfil = null, quiz = null, gespeichertWarnung = false;
  let handImportGeneration = 0, sicherungGeneration = 0, solverImportGeneration = 0, alleImportGeneration = 0;
  const statistikKey = "training", profileKey = "turniere";
  const speicherKey = "poker-labor.daten.v1";

  function melden(text, fehler = false) {
    $("meldung").textContent = text;
    $("meldung").className = fehler ? "fehler" : "";
    $("meldung").hidden = false;
  }

  function laden(key, standard) {
    try { const daten = JSON.parse(localStorage.getItem(speicherKey) || "{}"); return daten?.[key] ?? standard; }
    catch { return standard; }
  }

  function speichern(key, daten) {
    try {
      let bestand = JSON.parse(localStorage.getItem(speicherKey) || "{}");
      if (!bestand || typeof bestand !== "object" || Array.isArray(bestand)) bestand = {};
      bestand[key] = daten;
      localStorage.setItem(speicherKey, JSON.stringify(bestand)); return true;
    }
    catch {
      if (!gespeichertWarnung) melden("Der Browser kann diese Daten nicht dauerhaft speichern. Exportiere wichtige Hände als JSON.", true);
      gespeichertWarnung = true;
      return false;
    }
  }

  let statistik = laden(statistikKey, { anzahl: 0, verlust: 0 });
  if (!Number.isSafeInteger(statistik.anzahl) || statistik.anzahl < 0 || !Number.isFinite(statistik.verlust) || statistik.verlust < 0)
    statistik = { anzahl: 0, verlust: 0 };
  let profile = laden(profileKey, []);
  if (!Array.isArray(profile)) profile = [];
  profile = profile.filter((p) => p && typeof p.name === "string" && p.name.length <= 80
    && typeof p.stacks === "string" && typeof p.preise === "string").slice(0, 20);

  function nummer(id, min = 0) {
    const text = $(id).value.trim();
    const wert = Number(text.replace(",", "."));
    if (!text || !Number.isFinite(wert) || wert < min) throw new Error("Bitte einen gültigen Wert für „" + $(id).closest("label").childNodes[0].textContent.trim() + "“ eingeben.");
    return wert;
  }

  function zeigeTab(name) {
    const gueltig = ["analyse", "alle", "solver", "training", "icm", "hilfe"];
    if (!gueltig.includes(name)) name = "analyse";
    for (const tab of gueltig) $("tab-" + tab).hidden = tab !== name;
    document.querySelectorAll("[data-tab]").forEach((button) => {
      const aktiv = button.dataset.tab === name;
      button.classList.toggle("active", aktiv);
      if (aktiv) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });
    history.replaceState(null, "", "#" + name);
  }

  function beschaeftigt(aktiv, text) {
    $("arbeit").hidden = !aktiv;
    $("arbeit-text").textContent = text || "Berechnung läuft …";
    document.querySelectorAll("[data-job]").forEach((b) => { b.disabled = aktiv; });
    $("abbrechen").disabled = !aktiv;
  }

  function abbrechen(meldung = true) {
    const lief = !!worker;
    if (worker) worker.terminate();
    worker = null; aktiveForm = null; auftrag++;
    beschaeftigt(false);
    if (lief && meldung) melden("Berechnung abgebrochen. Es wurde kein neues Ergebnis übernommen.");
  }

  function rechnen(art, eingabe, form, text, fertig) {
    abbrechen(false);
    $("meldung").hidden = true;
    const id = ++auftrag;
    aktiveForm = form;
    beschaeftigt(true, text);
    try {
      const blob = new Blob([$("worker-source").textContent], { type: "text/javascript" });
      const url = URL.createObjectURL(blob);
      worker = new Worker(url);
      URL.revokeObjectURL(url);
      worker.onmessage = ({ data }) => {
        if (data.id !== auftrag || id !== auftrag) return;
        worker.terminate(); worker = null; aktiveForm = null;
        beschaeftigt(false);
        if (!data.ok) { melden(data.fehler, true); return; }
        try { fertig(data.ergebnis); } catch (fehler) { melden(fehler.message, true); }
      };
      worker.onerror = () => {
        if (id !== auftrag) return;
        abbrechen(false);
        melden("Die Berechnung konnte im Browser nicht gestartet werden. Nutze eine aktuelle Version von Edge, Chrome oder Firefox.", true);
      };
      worker.postMessage({ id, art, eingabe });
    } catch (fehler) { abbrechen(false); melden(fehler.message, true); }
  }

  function leer(id, titel, text) {
    const box = el("div", undefined, "empty");
    box.append(el("h2", titel), el("p", text));
    $(id).replaceChildren(box);
  }

  function invalidieren(form) {
    if (aktiveForm === form) abbrechen(false);
    if (form === "analyse-form") {
      handImportGeneration++;
      leer("analyse-ergebnis", "Eingaben geändert.", "Berechne die Hand mit den aktuellen Angaben erneut.");
    }
    if (form === "solver-form") {
      solverImportGeneration++;
      letzteLoesung = null; solverEingaben = null; quiz = null;
      leer("solver-ergebnis", "Spielmodell geändert.", "Berechne die Strategie für diese Angaben erneut.");
      leer("training-frage", "Trainingsgrundlage geändert.", "Berechne zuerst eine neue River-Strategie.");
    }
    if (form === "alle-form") {
      alleImportGeneration++;
      leer("alle-ergebnis", "Entscheidungspunkt geändert.", "Berechne das Modell mit den aktuellen Karten, Stacks und Aktionen erneut.");
    }
    if (form === "icm-form") {
      icmProfil = null; $("profil-speichern").disabled = true;
      leer("icm-ergebnis", "Turnierdaten geändert.", "Berechne die Preisgeldanteile erneut.");
    }
  }

  document.querySelectorAll("form").forEach((form) => {
    form.addEventListener("input", () => invalidieren(form.id));
  });
  document.querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => zeigeTab(b.dataset.tab)));
  window.addEventListener("hashchange", () => zeigeTab(location.hash.slice(1)));
  $("abbrechen").addEventListener("click", () => abbrechen());

  function kartenZeigen(text) {
    const box = el("div", undefined, "cards");
    const norm = text.replaceAll("♣", "c").replaceAll("♦", "d").replaceAll("♥", "h").replaceAll("♠", "s").replaceAll("10", "T");
    for (const m of norm.matchAll(/([2-9TJQKA])([cdhs])/gi)) {
      const farbe = m[2].toLowerCase();
      const zeichen = { c: "♣", d: "♦", h: "♥", s: "♠" }[farbe];
      box.append(el("span", m[1].toUpperCase() + zeichen, "card" + ("dh".includes(farbe) ? " red" : "")));
    }
    return box;
  }

  function statistikBlock(werte) {
    const box = el("div", undefined, "stats");
    for (const [name, wert] of werte) {
      const feld = el("div");
      feld.append(el("span", name, "stat-label"), el("strong", wert));
      box.append(feld);
    }
    return box;
  }

  function titelZeile(titel, tag) {
    const box = el("div", undefined, "result-title");
    box.append(el("h2", titel), el("span", tag, "tag"));
    return box;
  }

  function handEingabe() {
    if (!$("abgeschlossen").checked) throw new Error("Bestätige zuerst, dass die Hand abgeschlossen ist.");
    const gegner = $("gegner").value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    return { abgeschlossen: true, hero: $("hero").value.trim(), board: $("board").value.trim(),
      gegner, samples: nummer("samples", 100), seed: nummer("seed"), pot: nummer("analyse-pot"), call: nummer("analyse-call") };
  }

  $("analyse-form").addEventListener("submit", (event) => {
    event.preventDefault();
    try {
      const input = handEingabe();
      rechnen("equity", input, "analyse-form", "Kartenverteilungen werden ausgewertet …", (r) => {
        const box = $("analyse-ergebnis"); box.replaceChildren();
        box.append(titelZeile("Dein erwarteter Potanteil", r.methode), kartenZeigen(input.hero + " " + input.board));
        box.append(el("div", prozent(r.equity), "big-number"), el("div", "Equity gegen " + (r.spieler - 1) + " eingegebene gegnerische Range(s)", "number-label"));
        const track = el("div", undefined, "equity-track"), balken = el("span");
        balken.style.width = String(r.equity * 100) + "%"; track.append(balken); box.append(track);
        box.append(statistikBlock([["Alleiniger Sieg", prozent(r.sieg)], ["Geteilter Pot", prozent(r.split)],
          ["Niederlage", prozent(r.verlust)], [r.intervall95 ? "Stichproben" : "Kombinationen", format(r.samples, 0)]]));
        if (r.intervall95) box.append(el("p", "Konservatives 95-%-Intervall (Hoeffding): " + prozent(r.intervall95[0]) + " bis " + prozent(r.intervall95[1]) + ". Seed: " + r.seed + ".", "small"));
        if (input.call > 0) {
          const kostenquote = input.call / (input.pot + input.call);
          box.append(el("p", "Unmittelbarer Preis des damaligen Calls: " + prozent(kostenquote) + " = Call ÷ (Pot + Call).", "small"));
        }
        box.append(el("p", "Die Range-Annahmen bestimmen das Ergebnis. Zukünftige Einsätze, Rake und ICM sind in dieser Equity nicht enthalten. Daraus wird keine automatische Spielaktion abgeleitet.", "result-note"));
      });
    } catch (fehler) { melden(fehler.message, true); }
  });

  $("analyse-beispiel").addEventListener("click", () => {
    invalidieren("analyse-form");
    $("hero").value = "As Ah"; $("board").value = ""; $("gegner").value = "KsKh";
    $("analyse-pot").value = "10"; $("analyse-call").value = "5"; $("abgeschlossen").checked = true;
    melden("Synthetisches Beispiel geladen: Asse gegen Könige. Die Equity wird erst beim Berechnen ermittelt.");
  });

  function handSetzen(daten) {
    if (!daten || daten.abgeschlossen !== true || typeof daten.hero !== "string" || typeof daten.board !== "string")
      throw new Error("Die Datei muss eine abgeschlossene Hand mit hero und board enthalten.");
    if (daten.gegner !== undefined && (!Array.isArray(daten.gegner) || daten.gegner.length < 1
      || daten.gegner.length >= LIMITS.spielerMax || daten.gegner.some((s) => typeof s !== "string" || s.length > 20000)))
      throw new Error("Gegnerische Ranges in der Datei sind ungültig.");
    invalidieren("analyse-form");
    $("hero").value = daten.hero; $("board").value = daten.board;
    $("gegner").value = (daten.gegner || ["random"]).join("\n");
    $("abgeschlossen").checked = true;
    if (Number.isFinite(daten.pot) && daten.pot >= 0) $("analyse-pot").value = String(daten.pot);
    if (Number.isFinite(daten.call) && daten.call >= 0) $("analyse-call").value = String(daten.call);
    zeigeTab("analyse");
    melden("Abgeschlossene Hand geladen. Prüfe Ranges und Board am betrachteten Zeitpunkt; Textimport zeigt zunächst das finale Board.");
  }

  $("hand-datei").addEventListener("change", async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    const generation = ++handImportGeneration;
    event.target.value = "";
    try {
      if (file.size > LIMITS.dateiMaxBytes) throw new Error("Die Handdatei darf höchstens 200 KB groß sein.");
      const text = await file.text();
      if (generation !== handImportGeneration) return;
      if (file.name.toLowerCase().endsWith(".json")) {
        const daten = JSON.parse(text);
        if (daten.schema !== "poker-labor/hand/1") throw new Error("Unbekanntes Handdatei-Format.");
        handSetzen(daten);
      } else rechnen("history", text, "analyse-form", "Abgeschlossener Handverlauf wird gelesen …", handSetzen);
    } catch (fehler) { if (generation === handImportGeneration) melden(fehler.message, true); }
  });

  function herunterladen(dateiname, daten) {
    const url = URL.createObjectURL(new Blob([JSON.stringify(daten, null, 2)], { type: "application/json" }));
    const link = el("a"); link.href = url; link.download = dateiname; document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  $("hand-export").addEventListener("click", () => {
    try { herunterladen("Poker-Labor.hand.json", { schema: "poker-labor/hand/1", version: VERSION, ...handEingabe() }); }
    catch (fehler) { melden(fehler.message, true); }
  });

  const standardSpieler = [
    { range: "AsKd,AcQc", stack: 5 }, { range: "AdJc,KcQh", stack: 6 }, { range: "8d6d,9s9d", stack: 6 },
    { range: "JsTs", stack: 6 }, { range: "KhQd", stack: 6 }, { range: "JdTd", stack: 6 },
    { range: "8s7s", stack: 6 }, { range: "6h5h", stack: 6 }, { range: "5c3c", stack: 6 }
  ];
  const rangeId = (i) => i === 0 ? "oop" : i === 1 ? "ip" : "range-" + i;
  function spielerZeilen(anzahl, daten) {
    const behalten = daten || Array.from({ length: anzahl }, (_, i) => ({
      range: $(rangeId(i))?.value ?? standardSpieler[i].range,
      stack: $("stack-" + i)?.value ?? standardSpieler[i].stack
    }));
    const box = $("solver-spieler"); box.replaceChildren();
    for (let i = 0; i < anzahl; i++) {
      const zeile = el("div", undefined, "fields spieler-zeile");
      const label = el("label", "Range S" + (i + 1)), range = el("input");
      range.id = rangeId(i); range.value = behalten[i]?.range ?? standardSpieler[i].range;
      range.spellcheck = false; range.required = true; label.append(range);
      const stackLabel = el("label", "Reststack S" + (i + 1)), stack = el("input");
      stack.id = "stack-" + i; stack.value = String(behalten[i]?.stack ?? standardSpieler[i].stack);
      stack.inputMode = "decimal"; stack.required = true; stackLabel.append(stack);
      zeile.append(label, stackLabel); box.append(zeile);
    }
  }
  $("spielerzahl").addEventListener("change", () => spielerZeilen(Number($("spielerzahl").value)));

  function potAnteile(id) {
    const teile = $(id).value.trim().split(/[;\s]+/).filter(Boolean);
    const werte = teile.map((x) => Number(x.replace(",", ".")) / 100);
    if (!werte.length || werte.length > 5 || werte.some((x) => !Number.isFinite(x) || x <= 0))
      throw new Error("Ein bis fünf positive Potprozente mit Leerzeichen trennen.");
    return werte;
  }
  function solverEingabeLesen() {
    const n = nummer("spielerzahl", 2);
    const spieler = Array.from({ length: n }, (_, i) => ({ range: $(rangeId(i)).value.trim(), stack: nummer("stack-" + i) }));
    const pot = nummer("river-pot", 0.01);
    let toepfe;
    if ($("sidepots").value.trim()) {
      const side = JSON.parse($("sidepots").value);
      if (!Array.isArray(side) || side.length >= n) throw new Error("Sidepots als Liste mit Betrag und Spielernummern eingeben.");
      toepfe = [{ betrag: pot, berechtigt: Array.from({ length: n }, (_, i) => i) }, ...side.map((p) => {
        if (!p || !Array.isArray(p.spieler)) throw new Error("Sidepot benötigt betrag und spieler.");
        return { betrag: p.betrag, berechtigt: p.spieler.map((i) => i - 1) };
      })];
    }
    return {
      board: $("river-board").value.trim(), spieler, pot, toepfe, einheit: nummer("chip-einheit", 0.000001),
      minBet: nummer("min-bet", 0.000001), betGroessen: potAnteile("bet-groessen"), raiseGroessen: potAnteile("raise-groessen"),
      minImmer: $("minimum-zusaetzlich").checked, allIn: $("allin-zusaetzlich").checked, raises: true,
      rake: { prozent: nummer("rake-prozent"), cap: $("rake-cap").value.trim() ? nummer("rake-cap") : null,
        rundung: $("rake-rundung").value, verteilung: $("rake-verteilung").value },
      historie: $("river-historie").value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean),
      iterationen: nummer("iterationen", 100), toleranz: nummer("toleranz"),
      zeitlimitMs: nummer("solver-zeit", 100), seed: nummer("solver-seed"),
      chanceModus: "exakt", waehrung: $("solver-waehrung").value
    };
  }

  function solverBeispiel() {
    invalidieren("solver-form");
    $("spielerzahl").value = "3"; spielerZeilen(3, standardSpieler);
    $("river-board").value = "Ah 7d 4c 2s 9h";
    $("river-pot").value = "6"; $("min-bet").value = "1"; $("chip-einheit").value = "0.01";
    $("bet-groessen").value = "50 100"; $("raise-groessen").value = "50 100";
    $("rake-prozent").value = "5"; $("rake-cap").value = "1";
    $("rake-rundung").value = "ab"; $("rake-verteilung").value = "hauptpot";
    $("minimum-zusaetzlich").checked = false; $("allin-zusaetzlich").checked = true;
    $("sidepots").value = ""; $("river-historie").value = ""; $("solver-seed").value = "20261130";
    $("iterationen").value = "100000"; $("toleranz").value = "0.002"; $("solver-zeit").value = String(LIMITS.laufzeitStandardMs); $("solver-waehrung").value = "BB";
  }
  $("solver-beispiel").addEventListener("click", () => {
    solverBeispiel(); melden("Drei-Spieler-Beispiel mit frei gewählten Rake-Werten geladen. Strategien werden neu berechnet.");
  });
  function riverStart(training = false) {
    try {
      invalidieren("solver-form");
      const input = solverEingabeLesen();
      rechnen("river", input, "solver-form", "Multiway-Strategien werden gelernt, danach Gegenstrategien geprüft …", (r) => {
        letzteLoesung = r; solverEingaben = input; solverZeigen(r); quizNaechstes();
        if (training) zeigeTab("training");
      });
    } catch (fehler) { melden(fehler.message, true); }
  }
  $("solver-form").addEventListener("submit", (event) => { event.preventDefault(); riverStart(); });

  function solverZeigen(r) {
    const box = $("solver-ergebnis"); box.replaceChildren();
    box.append(titelZeile("Berechnete Mehrspielerstrategie", r.zielErreicht ? "Abweichungsziel erreicht" : "Ziel noch offen"));
    box.append(kartenZeigen(solverEingaben.board));
    box.append(statistikBlock([
      ["Max. einseitige Verbesserung / Pot", prozent(r.maxVerbesserungPot, 3)], ["Iterationen", format(r.iterationen, 0)],
      ["Rechenzeit", format(r.laufzeitMs / 1000, 2) + " s"], ["Spieler / private Kartenfälle", r.spieler + " / " + format(r.szenarien, 0)],
      ["Spielbaumknoten", format(r.knotenAnzahl, 0)], ["Erwarteter Rake", format(r.erwarteterRake, 3) + " " + solverEingaben.waehrung]
    ]));
    const rootTabelle = el("table"), kopf = el("thead"), kopfZeile = el("tr");
    ["Spieler", "Root-EV", "Beste Gegenstrategie", "Verbesserung"].forEach((x) => kopfZeile.append(el("th", x)));
    kopf.append(kopfZeile); rootTabelle.append(kopf);
    const koerper = el("tbody");
    r.rootEV.forEach((ev, i) => {
      const tr = el("tr"); ["S" + (i + 1), format(ev, 3), format(r.besteEV[i], 3), format(r.verbesserungen[i], 3)].forEach((x) => tr.append(el("td", x)));
      koerper.append(tr);
    });
    rootTabelle.append(koerper); const rootScroll = el("div", undefined, "table-scroll"); rootScroll.id = "root-ev"; rootScroll.append(rootTabelle); box.append(rootScroll);
    if (!r.knoten.length) {
      box.append(el("p", "Die Setzrunde ist bereits abgeschlossen. Angezeigt wird die Abrechnung; es gibt keine weitere Entscheidung.", "result-note"));
      return;
    }
    const label = el("label", "Entscheidung im Spielbaum"), auswahl = el("select"); auswahl.id = "knoten-auswahl";
    r.knoten.forEach((k, i) => { const option = el("option", k.name); option.value = String(i); auswahl.append(option); });
    label.append(auswahl); box.append(label);
    const tabelle = el("div", undefined, "table-scroll"); tabelle.id = "strategie-tabelle"; box.append(tabelle);
    function tabelleZeigen(index) {
      const knoten = r.knoten[index], table = el("table"), head = el("thead"), row = el("tr");
      ["Hand", ...knoten.aktionen, ...knoten.aktionen.map((a) => "EV " + a)].forEach((x) => row.append(el("th", x)));
      head.append(row); table.append(head); const body = el("tbody");
      knoten.haende.forEach((hand) => {
        const tr = el("tr"); tr.append(el("td", hand.hand));
        for (const p of hand.haeufigkeiten) {
          const td = el("td"), feld = el("div", undefined, "freq"), balken = el("div", undefined, "freqbar"), anteil = el("span");
          anteil.style.width = hand.trainiert && hand.erreichbar ? (p * 100) + "%" : "0%"; balken.append(anteil);
          const text = !hand.trainiert ? "untrainiert" : hand.erreichbar ? prozent(p) : "unerreicht";
          feld.append(balken, el("span", text)); td.append(feld); tr.append(td);
        }
        hand.ev.forEach((ev) => tr.append(el("td", ev === null ? "—" : format(ev, 3)))); body.append(tr);
      });
      table.append(body); tabelle.replaceChildren(table);
    }
    auswahl.addEventListener("change", () => tabelleZeigen(Number(auswahl.value))); tabelleZeigen(0);
    box.append(el("p", "Aktions-EV in " + solverEingaben.waehrung + ", relativ zum Aufgeben am gewählten Entscheidungspunkt. Root-EVs beziehen sich auf den Analyse-Einstieg. Die Qualität ist die größte Verbesserung eines einzelnen Spielers gegen festgehaltene Gegnerstrategien.", "result-note"));
    box.append(el("p", r.kartenModus + ". Das Größenraster ist eine Modellierung; Multiway und Rake besitzen keine allgemeine CFR-Konvergenzgarantie.", "small"));
    if (r.angezeigteEntscheidungen < r.entscheidungen)
      box.append(el("p", "Anzeige: " + r.angezeigteEntscheidungen + " von " + r.entscheidungen + " Entscheidungen, bevorzugt nahe dem Einstieg. Training nutzt diese Auswahl. Der komplette Baum wird berechnet und geprüft.", "small"));
    if (!r.zielErreicht) box.append(el("p", "Das Abweichungsziel wurde noch nicht erreicht. Die angezeigte Gegenstrategie-Verbesserung beschreibt den verbleibenden Fehler im Modell.", "small"));
  }

  $("solver-export").addEventListener("click", () => {
    try { herunterladen("Poker-Labor-River.json", { schema: "poker-labor/river/1", abgeschlossen: true, version: VERSION, modell: solverEingabeLesen() }); }
    catch (fehler) { melden(fehler.message, true); }
  });
  $("solver-datei").addEventListener("change", async (event) => {
    const file = event.target.files[0]; if (!file) return;
    const generation = ++solverImportGeneration; event.target.value = "";
    try {
      if (file.size > LIMITS.dateiMaxBytes) throw new Error("Die Modelldatei darf höchstens 200 KB groß sein.");
      const text = await file.text(); if (generation !== solverImportGeneration) return;
      const daten = JSON.parse(text), m = daten?.modell;
      if (daten?.schema !== "poker-labor/river/1" || daten.abgeschlossen !== true || !m
        || !Array.isArray(m.spieler) || m.spieler.length < 2 || m.spieler.length > 9
        || m.spieler.some((s) => !s || typeof s.range !== "string" || s.range.length > 20000 || !Number.isFinite(s.stack) || s.stack < 0)
        || typeof m.board !== "string" || !Array.isArray(m.betGroessen) || !Array.isArray(m.raiseGroessen)
        || !Array.isArray(m.historie) || m.historie.length > LIMITS.multiwayTiefeMax || m.historie.some((s) => typeof s !== "string")
        || !m.rake || !["ab","naechste","auf"].includes(m.rake.rundung) || !["hauptpot","proportional"].includes(m.rake.verteilung))
        throw new Error("Ungültiges River-Modell.");
      const n = m.spieler.length;
      if ((m.chanceModus !== undefined && m.chanceModus !== "exakt")
        || (m.raises !== undefined && m.raises !== true)
        || (m.trainingModus !== undefined && m.trainingModus !== "sampling")
        || (m.oddStart !== undefined && m.oddStart !== 0)
        || typeof m.minImmer !== "boolean" || typeof m.allIn !== "boolean")
        throw new Error("Dieses River-Modell verwendet Optionen, die die Oberfläche nicht unverändert übernehmen kann.");
      if (m.toepfe && (!Array.isArray(m.toepfe) || m.toepfe.length < 1 || m.toepfe.length > n
        || m.toepfe.some((p) => !p || !Number.isFinite(p.betrag) || !Array.isArray(p.berechtigt)
          || p.berechtigt.some((i) => !Number.isInteger(i) || i < 0 || i >= n))))
        throw new Error("Ungültige bestehende Pots.");
      if (m.toepfe && (m.toepfe[0].betrag !== m.pot || m.toepfe[0].berechtigt.length !== n
        || !Array.from({length:n},(_,i)=>i).every(i=>m.toepfe[0].berechtigt.includes(i))))
        throw new Error("Die Modelldatei muss mit dem Hauptpot für alle Spieler beginnen.");
      if (m.rake.cap !== null && (!Number.isFinite(m.rake.cap) || m.rake.cap < 0))
        throw new Error("Ungültiger Rake-Cap.");
      if (!Number.isInteger(m.seed ?? 20261130) || (m.seed ?? 20261130) < 0 || (m.seed ?? 20261130) > 4294967295)
        throw new Error("Ungültiger Startwert.");
      if (m.iterationen !== undefined && (!Number.isInteger(m.iterationen) || m.iterationen < 100 || m.iterationen > LIMITS.multiwayIterationenMax))
        throw new Error("Ungültige Iterationengrenze.");
      if (m.toleranz !== undefined && (!Number.isFinite(m.toleranz) || m.toleranz < 0 || m.toleranz > 0.1))
        throw new Error("Ungültiges Abweichungsziel.");
      if (m.zeitlimitMs !== undefined && (!Number.isFinite(m.zeitlimitMs) || m.zeitlimitMs < 100 || m.zeitlimitMs > LIMITS.laufzeitMaxMs))
        throw new Error("Ungültiges Lernbudget.");
      const nummern = [m.pot,m.minBet,m.einheit,m.rake.prozent,...m.betGroessen,...m.raiseGroessen];
      if (nummern.some((x) => !Number.isFinite(x) || x < 0) || m.pot <= 0 || m.minBet <= 0 || m.einheit <= 0 || m.betGroessen.length < 1 || m.raiseGroessen.length < 1 || m.betGroessen.length > 5 || m.raiseGroessen.length > 5)
        throw new Error("Ungültige Zahlen im River-Modell.");
      invalidieren("solver-form"); $("spielerzahl").value = String(n); spielerZeilen(n,m.spieler);
      $("river-board").value=m.board; $("river-pot").value=String(m.pot); $("min-bet").value=String(m.minBet);
      $("chip-einheit").value=String(m.einheit); $("bet-groessen").value=m.betGroessen.map(x=>x*100).join(" ");
      $("raise-groessen").value=m.raiseGroessen.map(x=>x*100).join(" "); $("minimum-zusaetzlich").checked=!!m.minImmer;
      $("allin-zusaetzlich").checked=m.allIn!==false; $("rake-prozent").value=String(m.rake.prozent);
      $("rake-cap").value=m.rake.cap===null?"":String(m.rake.cap); $("rake-rundung").value=m.rake.rundung; $("rake-verteilung").value=m.rake.verteilung;
      $("sidepots").value=m.toepfe?.length>1?JSON.stringify(m.toepfe.slice(1).map(p=>({betrag:p.betrag,spieler:p.berechtigt.map(i=>i+1)}))):"";
      $("river-historie").value=m.historie.join("\n"); $("solver-seed").value=String(m.seed??20261130);
      $("solver-waehrung").value=["BB","€","$","Chips"].includes(m.waehrung)?m.waehrung:"BB";
      for (const [id,wert] of [["iterationen",m.iterationen??100000],["toleranz",m.toleranz??0.002]]) {
        if (![...$(id).options].some(o=>o.value===String(wert))) { const o=el("option",id==="iterationen"?String(wert):prozent(wert));o.value=String(wert);$(id).append(o); }
        $(id).value=String(wert);
      }
      $("solver-zeit").value=String(m.zeitlimitMs??LIMITS.laufzeitStandardMs);
      zeigeTab("solver"); melden("River-Modell geladen. Prüfe Ranges, Stacks, Größen und Rake vor der Berechnung.");
    } catch (fehler) { if (generation===solverImportGeneration) melden(fehler.message,true); }
  });

  const alleStandard = [
    { range: "AsKs,AcQc", stack: 400 }, { range: "AdKc,QdQh", stack: 10 }, { range: "AhKd,JsTs", stack: 100 },
    { range: "random", stack: 100 }, { range: "random", stack: 100 }, { range: "random", stack: 100 },
    { range: "random", stack: 100 }, { range: "random", stack: 100 }, { range: "random", stack: 100 }
  ];
  function alleZeilen(n, daten, hero) {
    const behalten = daten || Array.from({ length: n }, (_, i) => ({
      range: $("alle-range-" + i)?.value ?? alleStandard[i].range,
      stack: $("alle-stack-" + i)?.value ?? alleStandard[i].stack,
      gefoldet: $("alle-fold-" + i)?.checked ?? false
    }));
    const vorher = hero ?? Number($("alle-hero").value || (n === 2 ? 0 : n - 1));
    $("alle-spieler").replaceChildren(); $("alle-hero").replaceChildren();
    LIMITS.sitzNamen[n].forEach((name, i) => {
      const row = el("div", undefined, "fields alle-zeile");
      const rLabel = el("label", "Range " + name), range = el("input");
      range.id = "alle-range-" + i; range.value = behalten[i]?.range ?? "random"; range.spellcheck = false; range.required = true; rLabel.append(range);
      const sLabel = el("label", "Stack " + name), stack = el("input");
      stack.id = "alle-stack-" + i; stack.value = String(behalten[i]?.stack ?? 100); stack.inputMode = "decimal"; stack.required = true; sLabel.append(stack);
      const fLabel = el("label", undefined, "check"), fold = el("input");
      fold.type = "checkbox"; fold.id = "alle-fold-" + i; fold.checked = behalten[i]?.gefoldet === true;
      fLabel.append(fold, el("span", name + " hat bereits gefoldet")); row.append(rLabel, sLabel, fLabel); $("alle-spieler").append(row);
      const option = el("option", name); option.value = String(i); $("alle-hero").append(option);
    });
    $("alle-hero").value = String(vorher >= 0 && vorher < n ? vorher : n === 2 ? 0 : n - 1);
  }
  function allePhase() {
    const pre = $("alle-strasse").value === "preflop";
    $("alle-board").disabled = pre; $("alle-pot").disabled = pre; $("alle-sidepots").disabled = pre;
    $("alle-sb").disabled = !pre; $("alle-ante").disabled = !pre; $("alle-ante-modus").disabled = !pre;
    if (pre) { $("alle-board").value = ""; $("alle-sidepots").value = ""; $("alle-pot").value = ""; }
    $("alle-pot").placeholder = pre ? "Wird aus Blinds und Ante berechnet" : "Hauptpot vor Rake";
    $("alle-board").placeholder = pre ? "Preflop bleibt das Board leer" : { flop: "Drei Boardkarten", turn: "Vier Boardkarten", river: "Fünf Boardkarten" }[$("alle-strasse").value];
    $("alle-pot-hinweis").textContent = pre ? "Preflop berechnen sich Pot und offene Einsätze aus Blinds und Ante."
      : "Hauptpot vor Rake am Beginn dieser Street. Zusätzliche Sidepots werden darunter getrennt erfasst.";
  }
  $("alle-n").addEventListener("change", () => alleZeilen(Number($("alle-n").value)));
  $("alle-strasse").addEventListener("change", allePhase);

  function alleEingabeLesen() {
    const n = nummer("alle-n", 2), pre = $("alle-strasse").value === "preflop";
    const m = {
      strasse: $("alle-strasse").value, board: pre ? "" : $("alle-board").value.trim(), hero: nummer("alle-hero"), heroHand: $("alle-hand").value.trim(),
      spieler: Array.from({ length: n }, (_, i) => ({ range: $("alle-range-" + i).value.trim(), stack: nummer("alle-stack-" + i), gefoldet: $("alle-fold-" + i).checked })),
      bigBlind: nummer("alle-bb", .000001), smallBlind: nummer("alle-sb", .000001), ante: nummer("alle-ante"), anteModus: $("alle-ante-modus").value,
      einheit: nummer("alle-quantum", .000001), waehrung: $("alle-waehrung").value,
      openGroessen: $("alle-open").value.trim().split(/[;\s]+/).filter(Boolean).map((x) => Number(x.replace(",", "."))),
      betGroessen: potAnteile("alle-bet"), raiseGroessen: potAnteile("alle-raise"), allIn: $("alle-allin").checked, minImmer: $("alle-min").checked,
      rake: { prozent: nummer("alle-rake"), cap: $("alle-cap").value.trim() ? nummer("alle-cap") : null,
        rundung: $("alle-rundung").value, verteilung: $("alle-rakeverteilung").value },
      keinFlopKeinRake: $("alle-nfnr").checked, historie: $("alle-historie").value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean),
      episoden: nummer("alle-episoden", 100), auswertungen: nummer("alle-samples", 64), zeitlimitMs: nummer("alle-zeit", 100), seed: nummer("alle-seed")
    };
    if (!pre) {
      m.pot = nummer("alle-pot", .000001);
      if ($("alle-sidepots").value.trim()) {
        const side = JSON.parse($("alle-sidepots").value);
        if (!Array.isArray(side) || side.length >= n) throw new Error("Sidepots als Liste mit Betrag und Spielernummern eingeben.");
        m.toepfe = [{ betrag: m.pot, berechtigt: Array.from({ length: n }, (_, i) => i) }, ...side.map((p) => {
          if (!p || !Array.isArray(p.spieler)) throw new Error("Sidepot benötigt betrag und spieler.");
          return { betrag: p.betrag, berechtigt: p.spieler.map((i) => i - 1) };
        })];
      }
    }
    return m;
  }

  function alleSetzen(m) {
    invalidieren("alle-form");
    $("alle-n").value = String(m.spieler.length); alleZeilen(m.spieler.length, m.spieler, m.hero);
    const werte = {
      "alle-strasse": m.strasse, "alle-board": m.board || "", "alle-hand": m.heroHand, "alle-waehrung": m.waehrung ?? "BB",
      "alle-bb": m.bigBlind ?? 1, "alle-sb": m.smallBlind ?? (m.bigBlind ?? 1) / 2,
      "alle-ante": m.ante ?? 0, "alle-ante-modus": m.anteModus ?? "alle", "alle-quantum": m.einheit ?? .01,
      "alle-pot": m.pot ?? 6, "alle-open": (m.openGroessen ?? [2, 2.5, 3]).join(" "),
      "alle-bet": (m.betGroessen ?? [.5, 1]).map((x) => x * 100).join(" "), "alle-raise": (m.raiseGroessen ?? [.5, 1]).map((x) => x * 100).join(" "),
      "alle-rake": m.rake?.prozent ?? 0, "alle-cap": m.rake?.cap == null ? "" : m.rake.cap,
      "alle-rundung": m.rake?.rundung ?? "ab", "alle-rakeverteilung": m.rake?.verteilung ?? "hauptpot",
      "alle-historie": (m.historie ?? []).join("\n"), "alle-sidepots": m.toepfe?.length > 1 ? JSON.stringify(m.toepfe.slice(1).map((p) => ({ betrag: p.betrag, spieler: p.berechtigt.map((i) => i + 1) }))) : "",
      "alle-episoden": m.episoden ?? 100000, "alle-samples": m.auswertungen ?? 512,
      "alle-zeit": m.zeitlimitMs ?? LIMITS.laufzeitStandardMs, "alle-seed": m.seed ?? 20261130
    };
    for (const [id, wert] of Object.entries(werte)) {
      const feld = $(id);
      if (feld.tagName === "SELECT" && ![...feld.options].some((o) => o.value === String(wert))) {
        const option = el("option", String(wert)); option.value = String(wert); feld.append(option);
      }
      feld.value = String(wert);
    }
    $("alle-allin").checked = m.allIn !== false; $("alle-min").checked = m.minImmer !== false;
    $("alle-nfnr").checked = m.keinFlopKeinRake !== false; allePhase();
  }
  $("alle-beispiel").addEventListener("click", () => {
    const phase = $("alle-strasse").value, pre = phase === "preflop";
    alleSetzen({ strasse: phase, board: { preflop: "", flop: "2c 3d 4h", turn: "2c 3d 4h 8s", river: "2c 3d 4h 8s 9c" }[phase],
      spieler: alleStandard.slice(0, 3), hero: pre ? 2 : 0, heroHand: pre ? "Ah Kd" : "As Ks", pot: pre ? undefined : 6,
      minImmer: false, rake: { prozent: 5, cap: 3, rundung: "ab", verteilung: "hauptpot" } });
    melden("Synthetisches " + phase + "-Modell geladen: 400/10/100 BB. Ranges und Rake sind frei gewählte Annahmen.");
  });

  function alleZeigen(r, m) {
    const box = $("alle-ergebnis"); box.replaceChildren();
    const unit = m.waehrung || "BB";
    box.append(titelZeile(r.strasse[0].toUpperCase() + r.strasse.slice(1) + " · " + r.heroPosition, "Kein GTO-Nachweis"), kartenZeigen(r.heroHand + " " + m.board));
    box.append(el("p", r.hinweis, "notice quality-note"));
    box.append(statistikBlock([["Trajektorien", format(r.episoden, 0)], ["Lernbesuche deiner Hand", format(r.rootBesuche, 0)],
      ["Informationsmengen", format(r.infos, 0)], ["Gesamtrechenzeit", format(r.laufzeitMs / 1000, 2) + " s"],
      ["Untrainierte Fortsetzungen in EV-Probe", prozent(r.ungelerntAnteil)], ["Fortsetzungen mit unter 20 Besuchen", prozent(r.wenigGelerntAnteil)]]));
    box.append(el("p", "Modell enthält: " + r.modellStrassen.join(" → ") + ". Lernstopp: " + r.stopGrund + ".", "small"));
    if (r.rootBesuche < 20) box.append(el("p", "Deine konkrete Hand wurde bisher selten oder gar nicht gelernt. Die Frequenzen reichen für eine belastbare Entscheidung noch nicht aus.", "notice quality-note"));
    if (r.heroRangeKombos === 1) box.append(el("p", "Deine Modellrange enthält genau eine Kombination. Die modellierten Gegner wissen damit, welche Karten du hältst. Verwende für ein übliches Informationsspiel eine vollständige eigene Range.", "notice quality-note"));
    function tabelle(id, titel, koepfe, zeilen) {
      box.append(el("h2", titel)); const wrap = el("div", undefined, "table-scroll"), table = el("table"), head = el("thead"), hr = el("tr");
      wrap.id = id; koepfe.forEach((x) => hr.append(el("th", x))); head.append(hr); table.append(head); const body = el("tbody");
      zeilen.forEach((werte) => { const tr = el("tr"); werte.forEach((x) => tr.append(el("td", x))); body.append(tr); });
      table.append(body); wrap.append(table); box.append(wrap);
    }
    tabelle("alle-stacks", "Stacks und Positionen · " + unit, ["Position", "Rundenstart", "Rest am Einstieg", "Effektiv mit dir am Rundenstart"],
      r.stacks.map((s, i) => [s.position + (i === r.hero ? " (du)" : s.gefoldet ? " · gefoldet" : ""), format(s.rundenstart), format(s.rest), i === r.hero || s.gefoldet ? "—" : format(s.effektivMitHero)]));
    tabelle("alle-aktionswerte", "Deine Aktionen · " + unit, ["Aktion", "Modellfrequenz", "Geschätzter EV", "95%-EV-Samplingintervall"],
      r.aktionen.map((a) => [a.aktion, prozent(a.haeufigkeit), format(a.ev, 3), format(a.intervall95[0], 3) + " bis " + format(a.intervall95[1], 3)]));
    box.append(el("p", "Größter Stichproben-EV: " + r.hoechsterStichprobenEV + ". Das ist ein Modellvergleich ohne Nachweis für optimales Spiel. Überlappende Intervalle lassen keinen gesicherten EV-Vorsprung erkennen.", "result-note"));
    box.append(el("p", r.auswertungen + " frische EV-Stichproben je Aktion; konservative simultane 95-%-Hoeffding-Intervalle. Sie messen nur den Samplingfehler der festgehaltenen Durchschnittsstrategie. Lernfehler, untrainierte Situationen und Range-Annahmen sind darin nicht enthalten. Fold hat relativ zum Einstieg exakt EV 0.", "small"));
    box.append(el("p", "Vergangene Einsätze sind versunken. Einsatzgrößen bleiben ein Raster; individuelle Stacks, Blinds, Calls, Sidepots und spätere Setzrunden werden im Modell weitergeführt. ICM ist weiterhin separat.", "small"));
  }
  $("alle-form").addEventListener("submit", (event) => {
    event.preventDefault();
    try {
      invalidieren("alle-form"); const m = alleEingabeLesen();
      rechnen("holdem", m, "alle-form", "Strategien über alle verbleibenden Streets werden gelernt und per Stichprobe ausgewertet …", (r) => alleZeigen(r, m));
    } catch (fehler) { melden(fehler.message, true); }
  });
  $("alle-export").addEventListener("click", () => {
    try { herunterladen("Poker-Labor-Alle-Streets.json", { schema: "poker-labor/holdem/1", abgeschlossen: true, version: VERSION, modell: alleEingabeLesen() }); }
    catch (fehler) { melden(fehler.message, true); }
  });
  $("alle-datei").addEventListener("change", async (event) => {
    const file = event.target.files[0]; if (!file) return;
    const generation = ++alleImportGeneration; event.target.value = "";
    try {
      if (file.size > LIMITS.dateiMaxBytes) throw new Error("Die Modelldatei darf höchstens 200 KB groß sein.");
      const text = await file.text(); if (generation !== alleImportGeneration) return;
      const daten = JSON.parse(text);
      if (daten?.schema !== "poker-labor/holdem/1" || daten.abgeschlossen !== true || !daten.modell) throw new Error("Unbekanntes abgeschlossenes Hold'em-Modell.");
      const m = daten.modell;
      rechnen("holdemPruefen", m, "alle-form", "Karten, Positionen und Modellparameter werden geprüft …", () => {
        if (generation !== alleImportGeneration) return;
        alleSetzen(m); zeigeTab("alle"); melden("Hold'em-Modell geladen. Ranges und Stacks vor der Analyse prüfen.");
      });
    } catch (fehler) { if (generation === alleImportGeneration) melden(fehler.message, true); }
  });

  function statistikZeigen() {
    $("training-anzahl").textContent = format(statistik.anzahl, 0);
    $("training-verlust").textContent = statistik.anzahl ? prozent(statistik.verlust / statistik.anzahl, 3) + " Pot" : "—";
  }

  function quizNaechstes() {
    if (!letzteLoesung) return;
    const kandidaten = [];
    letzteLoesung.knoten.forEach((knoten) => knoten.haende.forEach((hand) => {
      if (knoten.aktionen.length >= 2 && hand.erreichbar && hand.trainiert !== false && hand.ev.every(Number.isFinite)) kandidaten.push({ knoten, hand });
    }));
    if (!kandidaten.length) { leer("training-frage", "Keine trainierbare Entscheidung.", "Die Runde ist abgeschlossen oder diese Entscheidungen wurden noch nicht trainiert."); return; }
    const gewaehlt = kandidaten[Math.floor(Math.random() * kandidaten.length)];
    quiz = { ...gewaehlt, beantwortet: false };
    const box = $("training-frage"); box.replaceChildren();
    box.append(titelZeile("Was würdest du tun?", quiz.knoten.name), kartenZeigen(solverEingaben.board));
    box.append(el("p", "Deine Hand", "stat-label"), kartenZeigen(quiz.hand.hand));
    box.append(el("p", "Analyse-Pot: " + format(letzteLoesung.pot) + " " + (solverEingaben.waehrung || "") + " · Spieler: " + letzteLoesung.spieler, "small"));
    const antworten = el("div", undefined, "answers"), feedback = el("div"); feedback.id = "training-feedback";
    quiz.knoten.aktionen.forEach((aktion, index) => {
      const button = el("button", aktion, "answer"); button.dataset.antwort = String(index);
      button.addEventListener("click", () => antwort(index, antworten, feedback)); antworten.append(button);
    });
    const weiter = el("button", "Nächste Entscheidung →", "text-button"); weiter.addEventListener("click", quizNaechstes);
    box.append(antworten, feedback, weiter);
  }

  function antwort(index, antworten, feedback) {
    if (!quiz || quiz.beantwortet) return;
    quiz.beantwortet = true;
    antworten.querySelectorAll("button").forEach((b) => { b.disabled = true; });
    const ev = quiz.hand.ev[index], best = Math.max(...quiz.hand.ev), verlust = Math.max(0, best - ev);
    statistik.anzahl++; statistik.verlust += verlust / letzteLoesung.pot;
    speichern(statistikKey, statistik); statistikZeigen();
    feedback.className = "feedback";
    feedback.append(el("strong", "Deine Aktion: " + quiz.knoten.aktionen[index]));
    feedback.append(el("p", "Modellhäufigkeit: " + prozent(quiz.hand.haeufigkeiten[index]) + " · Aktions-EV: " + format(ev, 3)));
    feedback.append(el("p", "Abstand zum besten Aktions-EV: " + format(verlust, 3) + " (" + prozent(verlust / letzteLoesung.pot, 3) + " des Pots)."));
    feedback.append(el("p", "Die berechnete Strategie ist eine Näherung. Bei gemischten Strategien liegen die Aktionswerte meist nahe beieinander."));
  }

  $("training-start").addEventListener("click", () => { solverBeispiel(); riverStart(true); });
  $("training-reset").addEventListener("click", () => {
    statistik = { anzahl: 0, verlust: 0 }; speichern(statistikKey, statistik); statistikZeigen();
  });

  function zahlenListe(id) {
    const werte = $(id).value.trim().split(/[;\s]+/).filter(Boolean).map((s) => Number(s.replace(",", ".")));
    if (!werte.length || werte.some((n) => !Number.isFinite(n))) throw new Error("Stacks und Auszahlungen zeilenweise als Zahlen eingeben.");
    return werte;
  }

  function profileZeigen(aktuell = "") {
    $("profile").replaceChildren();
    const neu = el("option", "Neues Profil"); neu.value = ""; $("profile").append(neu);
    profile.forEach((p, i) => { const opt = el("option", p.name); opt.value = String(i); $("profile").append(opt); });
    $("profile").value = aktuell;
  }

  $("profile").addEventListener("change", () => {
    invalidieren("icm-form");
    const p = profile[Number($("profile").value)];
    if ($("profile").value !== "" && p) { $("turnier-name").value = p.name; $("stacks").value = p.stacks; $("preise").value = p.preise; }
  });

  $("icm-form").addEventListener("submit", (event) => {
    event.preventDefault();
    try {
      const daten = { stacks: zahlenListe("stacks"), preise: zahlenListe("preise") };
      const profil = { name: $("turnier-name").value.trim(), stacks: $("stacks").value, preise: $("preise").value };
      rechnen("icm", daten, "icm-form", "Alle Platzierungswahrscheinlichkeiten werden berechnet …", (r) => {
        icmProfil = profil; $("profil-speichern").disabled = false;
        const box = $("icm-ergebnis"); box.replaceChildren();
        box.append(titelZeile("Erwartete Preisgeldanteile", "Exaktes ICM"));
        box.append(statistikBlock([["Verbleibende Spieler", String(r.spieler.length)], ["Restlicher Preispool", format(r.preispool)]]));
        const table = el("table"), head = el("thead"), row = el("tr");
        ["Spieler", "Stack", "Chips", "Preisgeld-EV", "Preisgeld"].forEach((x) => row.append(el("th", x)));
        head.append(row); table.append(head); const body = el("tbody");
        r.spieler.forEach((p, i) => {
          const tr = el("tr"); [String(i + 1), format(p.stack), prozent(p.chipAnteil), format(p.preisgeldEV, 3), prozent(p.preisgeldAnteil)].forEach((x) => tr.append(el("td", x))); body.append(tr);
        });
        table.append(body); const scroll = el("div", undefined, "table-scroll"); scroll.append(table); box.append(scroll);
        box.append(el("p", "Malmuth-Harville-Modell mit vollständigen Stacks. Preisgeld-EV hat dieselbe Einheit wie deine Auszahlungen. Bountys und strategische Spielstärkeunterschiede sind nicht enthalten.", "result-note"));
      });
    } catch (fehler) { melden(fehler.message, true); }
  });

  $("profil-speichern").addEventListener("click", () => {
    if (!icmProfil) return;
    if (!icmProfil.name) { melden("Bitte dem Turnierprofil einen Namen geben und erneut berechnen.", true); return; }
    const neu = profile.filter((p) => p.name !== icmProfil.name);
    if (neu.length >= 20) { melden("Maximal 20 Turnierprofile. Lösche zuerst ein altes Profil.", true); return; }
    neu.push(icmProfil);
    if (speichern(profileKey, neu)) { profile = neu; profileZeigen(String(profile.length - 1)); melden("Turnierprofil lokal gespeichert."); }
  });
  $("profil-loeschen").addEventListener("click", () => {
    const auswahl = $("profile").value;
    if (auswahl === "") { melden("Wähle zuerst ein gespeichertes Profil."); return; }
    const neu = profile.filter((_, i) => i !== Number(auswahl));
    if (speichern(profileKey, neu)) { profile = neu; profileZeigen(); melden("Turnierprofil gelöscht."); }
  });
  $("icm-beispiel").addEventListener("click", () => {
    invalidieren("icm-form"); $("turnier-name").value = "Finaltisch – Beispiel";
    $("stacks").value = "50000\n30000\n20000"; $("preise").value = "50\n30\n20"; $("profile").value = "";
  });

  
  $("sicherung-export").addEventListener("click", () => {
    herunterladen("Poker-Labor-Sicherung.json", { schema: "poker-labor/sicherung/1", version: VERSION,
      turniere: profile, training: statistik });
  });
  $("sicherung-import").addEventListener("change", async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    const generation = ++sicherungGeneration;
    event.target.value = "";
    try {
      if (file.size > LIMITS.dateiMaxBytes) throw new Error("Die Sicherung darf höchstens 200 KB groß sein.");
      const text = await file.text();
      if (generation !== sicherungGeneration) return;
      const daten = JSON.parse(text);
      if (!daten || daten.schema !== "poker-labor/sicherung/1" || !Array.isArray(daten.turniere)
        || daten.turniere.length > 20 || !daten.training) throw new Error("Unbekanntes Sicherungsformat.");
      const turniere = daten.turniere.map((p) => {
        if (!p || typeof p.name !== "string" || !p.name.trim() || p.name.length > 80
          || typeof p.stacks !== "string" || p.stacks.length > 20000
          || typeof p.preise !== "string" || p.preise.length > 20000) throw new Error("Turnierprofil in der Sicherung ist ungültig.");
        return { name: p.name, stacks: p.stacks, preise: p.preise };
      });
      const training = daten.training;
      if (!Number.isSafeInteger(training.anzahl) || training.anzahl < 0
        || !Number.isFinite(training.verlust) || training.verlust < 0) throw new Error("Trainingsstand ist ungültig.");
      const neuerStand = { anzahl: training.anzahl, verlust: training.verlust };
      // Ein einzelner Storage-Schreibvorgang: Fehler lassen den alten Bestand bestehen.
      localStorage.setItem(speicherKey, JSON.stringify({ turniere, training: neuerStand }));
      abbrechen(false); profile = turniere; statistik = neuerStand;
      profileZeigen(); statistikZeigen(); invalidieren("icm-form");
      melden("Sicherung wiederhergestellt. Vorhandene Profile und Trainingsstatistik wurden ersetzt.");
    } catch (fehler) { if (generation === sicherungGeneration) melden("Sicherung nicht übernommen: " + fehler.message, true); }
  });

  window.addEventListener("beforeunload", () => { if (worker) worker.terminate(); });
  spielerZeilen(3, standardSpieler); alleZeilen(3, alleStandard, 2); allePhase(); statistikZeigen(); profileZeigen(); zeigeTab(location.hash.slice(1) || "analyse");
})();
