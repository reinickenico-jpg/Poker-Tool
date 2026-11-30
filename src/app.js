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
  let handImportGeneration = 0, sicherungGeneration = 0;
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
    const gueltig = ["analyse", "solver", "training", "icm", "hilfe"];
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
      letzteLoesung = null; solverEingaben = null; quiz = null;
      leer("solver-ergebnis", "Spielmodell geändert.", "Berechne die Strategie für diese Angaben erneut.");
      leer("training-frage", "Trainingsgrundlage geändert.", "Berechne zuerst eine neue River-Strategie.");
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

  function solverBeispiel() {
    invalidieren("solver-form");
    $("river-board").value = "Ah 7d 4c 2s 9h";
    $("oop").value = "AsKd,AcQc,KsQd,8c6c"; $("ip").value = "AdJc,KcQh,8d6d,9s9d";
    $("river-pot").value = "10"; $("river-bet").value = "5"; $("river-stack").value = "20";
    $("iterationen").value = "5000"; $("toleranz").value = "0.002";
  }

  $("solver-beispiel").addEventListener("click", () => { solverBeispiel(); melden("Synthetisches River-Beispiel geladen. Alle Strategiezahlen werden neu berechnet."); });

  function riverStart(training = false) {
    try {
      invalidieren("solver-form");
      const input = { board: $("river-board").value, oop: $("oop").value, ip: $("ip").value,
        pot: nummer("river-pot", 0.01), bet: nummer("river-bet", 0.01), stack: nummer("river-stack", 0.01),
        iterationen: nummer("iterationen", 100), toleranz: nummer("toleranz"), zeitlimitMs: LIMITS.laufzeitStandardMs };
      rechnen("river", input, "solver-form", "Der eigene River-Solver lernt und prüft seine Strategie …", (r) => {
        letzteLoesung = r; solverEingaben = input;
        solverZeigen(r); quizNaechstes();
        if (training) zeigeTab("training");
      });
    } catch (fehler) { melden(fehler.message, true); }
  }
  $("solver-form").addEventListener("submit", (event) => { event.preventDefault(); riverStart(); });

  function solverZeigen(r) {
    const box = $("solver-ergebnis"); box.replaceChildren();
    box.append(titelZeile("Berechnete Durchschnittsstrategie", r.zielErreicht ? "Qualitätsziel erreicht" : "Ziel noch offen"));
    box.append(kartenZeigen(solverEingaben.board));
    box.append(statistikBlock([["Ausnutzbarkeit / Pot", prozent(r.exploitabilityPot, 3)], ["Iterationen", format(r.iterationen, 0)],
      ["Rechenzeit", format(r.laufzeitMs / 1000, 2) + " s"], ["Gültige Handpaare", format(r.kombinationsPaare, 0)]]));
    const label = el("label", "Entscheidung im Spielbaum"), auswahl = el("select");
    auswahl.id = "knoten-auswahl";
    r.knoten.forEach((knoten, i) => { const option = el("option", knoten.name); option.value = String(i); auswahl.append(option); });
    label.append(auswahl); box.append(label);
    const tabelle = el("div", undefined, "table-scroll"); box.append(tabelle);
    function tabelleZeigen(index) {
      const knoten = r.knoten[index], table = el("table"), head = el("thead"), row = el("tr");
      ["Hand", knoten.aktionen[0], knoten.aktionen[1], "EV " + knoten.aktionen[0], "EV " + knoten.aktionen[1]].forEach((x) => row.append(el("th", x)));
      head.append(row); table.append(head);
      const body = el("tbody");
      knoten.haende.forEach((hand) => {
        const tr = el("tr"); tr.append(el("td", hand.hand));
        for (const p of hand.haeufigkeiten) {
          const td = el("td"), feld = el("div", undefined, "freq"), balken = el("div", undefined, "freqbar"), anteil = el("span");
          anteil.style.width = (p * 100) + "%"; balken.append(anteil);
          feld.append(balken, el("span", hand.erreichbar ? prozent(p) : "unerreicht")); td.append(feld); tr.append(td);
        }
        hand.ev.forEach((ev) => tr.append(el("td", ev === null ? "—" : format(ev, 3))));
        body.append(tr);
      });
      table.append(body); tabelle.replaceChildren(table);
    }
    auswahl.addEventListener("change", () => tabelleZeigen(Number(auswahl.value))); tabelleZeigen(0);
    box.append(el("p", "EV in deiner Eingabeeinheit, relativ zum Aufgeben des bestehenden Pots. Ausnutzbarkeit = mittlere Best-Response-Verbesserung. Das Qualitätsziel ist keine Prozentangabe zur Zuverlässigkeit.", "result-note"));
    if (!r.zielErreicht) box.append(el("p", "Iterationengrenze oder Zeitbudget erreicht. Die Näherung hat das gewählte Qualitätsziel noch nicht erreicht.", "small"));
  }

  function statistikZeigen() {
    $("training-anzahl").textContent = format(statistik.anzahl, 0);
    $("training-verlust").textContent = statistik.anzahl ? prozent(statistik.verlust / statistik.anzahl, 3) + " Pot" : "—";
  }

  function quizNaechstes() {
    if (!letzteLoesung) return;
    const kandidaten = [];
    letzteLoesung.knoten.forEach((knoten) => knoten.haende.forEach((hand) => {
      if (hand.erreichbar && hand.ev.every(Number.isFinite)) kandidaten.push({ knoten, hand });
    }));
    if (!kandidaten.length) return;
    const gewaehlt = kandidaten[Math.floor(Math.random() * kandidaten.length)];
    quiz = { ...gewaehlt, beantwortet: false };
    const box = $("training-frage"); box.replaceChildren();
    box.append(titelZeile("Was würdest du tun?", quiz.knoten.name), kartenZeigen(solverEingaben.board));
    box.append(el("p", "Deine Hand", "stat-label"), kartenZeigen(quiz.hand.hand));
    box.append(el("p", "Pot: " + format(letzteLoesung.pot) + " · Betgröße: " + format(letzteLoesung.bet), "small"));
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
    feedback.append(el("p", "Abstand zum höheren Aktions-EV: " + format(verlust, 3) + " (" + prozent(verlust / letzteLoesung.pot, 3) + " des Pots)."));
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
  statistikZeigen(); profileZeigen(); zeigeTab(location.hash.slice(1) || "analyse");
})();
