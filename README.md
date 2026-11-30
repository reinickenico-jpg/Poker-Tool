# Poker-Labor

Kostenloses **Offline-Training und nachträgliche Handanalyse** mit eigenem mathematischem Solver. Die Anwendung läuft vollständig im Browser auf deinem Rechner – ohne Konto, Server oder Laufzeit-Abhängigkeiten.

## Start unter Windows

1. Das Repository als ZIP herunterladen und entpacken.
2. **Poker-Labor.html** mit Edge, Chrome oder Firefox öffnen.
3. Unter **Handanalyse**, **River-Solver** oder **Turnier & ICM** ein Beispiel laden und berechnen.

Alternativ auf GitHub die Datei **Poker-Labor.html** öffnen und **Download raw file** verwenden. Diese eine HTML-Datei enthält die vollständige Anwendung. Eine Python-, Node- oder Solver-Installation ist für die Benutzung nicht erforderlich.

Aktuelle Erweiterung: Branch **feature/multiway-rake**. Version: [VERSION](VERSION). Anleitung: [HILFE.md](HILFE.md). Änderungen: [CHANGELOG.md](CHANGELOG.md).

## Was funktioniert?

| Bereich | Tatsächliche Abdeckung |
|---|---|
| Eigener Solver | Generisches Chance-Sampling-CFR für 2–9 River-Spieler, variable Bet-/Raisegrößen, All-ins, Sidepots und Rake; lokale Ressourcenlimits gelten |
| Qualitätsprüfung | Exakte einseitige Best Responses in der vollständigen privaten Modellverteilung; EVs und Verbesserung je Spieler, Iterationen und gesamte Rechenzeit |
| Equity | No-Limit Hold'em, Preflop bis River, 2–9 Spieler gegen selbst eingegebene gewichtete Ranges |
| Enumeration | Exakte River-Equity, wenn das Produkt der Range-Größen höchstens 100.000 ist; sonst reproduzierbares Monte-Carlo |
| Turnier | Exaktes Malmuth-Harville-ICM für 2–12 verbleibende Spieler mit vollständigen Stacks |
| Training | Erreichbare, trainierte Entscheidungen der zuletzt berechneten Mehrspieler-River-Strategie; Feedback über Frequenzen und Modell-EV |
| Abgeschlossene Hände | Manuelle Eingabe, eigenes JSON-Format oder genau eine PokerStars-ähnliche Text-Hand mit SUMMARY |
| Lokale Daten | Turnierprofile und Trainingsstatistik im Browser; Sicherung und Wiederherstellung als JSON |

Die Oberfläche zeigt **Aktionshäufigkeit**, **Equity** und **Ausnutzbarkeit** getrennt. Es werden keine Zahlen von einem Sprachmodell erzeugt.

## Grenzen

Das Zukunftsraster der Einsatzgrößen ist eine dokumentierte Abstraktion. Der Solver hat keine strategische Raise-Obergrenze; zu große Spielbäume werden abgelehnt. Die Oberfläche verwendet eine vollständige private Kartenverteilung und bietet kein automatisches Szenariensampling an. Eine allgemeine CFR-Konvergenzgarantie für Multiway oder variablen Rake besteht nicht; deshalb werden tatsächliche einseitige Verbesserungen gemessen.

Der Strategie-Solver startet weiterhin auf dem River. Preflop-/Flop-/Turn-Strategien sowie ICM- und Bounty-Terminalwerte sind noch nicht enthalten. ICM ist separat. Jackpot- und Promo-Abzüge sind nicht Bestandteil des Rake-Modells.

Eine Equity ist keine GTO-Strategie. Für mehrere Gegner wird die gemeinsame Range-Verteilung unter Ausschluss widersprüchlicher Karten verwendet. Das konservative 95-%-Intervall nach Hoeffding betrifft die Monte-Carlo-Stichprobe und erfasst keine fehlerhaften Range-Annahmen.

Der Import setzt eine abgeschlossene Hand voraus. Anbieterübergreifende vollständige Handparser und Bild-OCR sind noch nicht enthalten. Die Anwendung liest keine laufenden Tische.

## Daten und Updates

Die HTML-Datei stellt keine Netzwerkverbindung her; die Content Security Policy blockiert Netzwerkzugriffe. Roh-Handverläufe werden nur für den Import gelesen und nicht automatisch gespeichert.

Vor einem Update oder Browserwechsel unter **Hilfe → Sicherung herunterladen** Profile und Trainingsstand sichern. Anschließend die neue HTML-Datei öffnen und bei Bedarf die Sicherung laden. Das Laden ersetzt die gespeicherten Profile und Trainingsstatistik; Hände werden separat als JSON exportiert.

Lokale Dateien werden von Browsern unterschiedlich behandelt. Falls ein Browser dauerhafte Speicherung verhindert, zeigt die Anwendung einen Fehler. Eigene Dateien und private Handdaten gehören in den ignorierten Ordner **privat/**.

## Entwickeln und prüfen

Benötigt wird Node.js 22 oder neuer. Laufzeit und mathematische Tests verwenden ausschließlich Standardbibliotheken.

~~~sh
npm run check
npm test
npm run test:evaluator
npm run build:check
npm run benchmark
npm run build
~~~

**npm run build** erzeugt das verteilbare Paket im Ordner **dist/**. Die Datei **VERSION** ist die einzige Versionsquelle; der Build erzeugt daraus die Anzeigen in der Anwendung.

Optionale Browserprüfung für Entwickler:

~~~sh
npm install --no-save --ignore-scripts playwright@1.65.1
npx playwright install chromium
npm run test:browser
~~~

GitHub Actions prüft Mathematik, Syntax und Paket auf Linux und Windows. Eine separate Chromium-Prüfung öffnet die Anwendung direkt als lokale Datei, prüft Bedienabläufe und erstellt Screenshots. Der abschließende Check **Tests** wird nur bei erfolgreichen Teilprüfungen grün.

## Aufbau

| Datei | Aufgabe |
|---|---|
| src/kern.mjs | Karten, Ranges, Equity, ICM, Handtextimport und geprüfter Referenzsolver |
| src/spiel.mjs | Mehrspieler-Setzlogik, Sidepots, Rake, generischer CFR-Solver und Best Responses |
| src/app.js | Bedienoberfläche und Worker-Steuerung |
| src/style.css | Zentrales Theme einschließlich Dunkelmodus und kleinen Displays |
| src/index.template.html | Oberfläche, Hilfe und Offline-Worker-Vorlage |
| src/paket.mjs | Reproduzierbare reine HTML-Paketfunktion |
| scripts/ | Build, Syntaxprüfung, vollständige Evaluatorprüfung und Benchmarks |
| tests/ | Fachliche Tests und Browserprüfung |
| beispiel/ | Ausschließlich erfundene Eingabedaten |
| docs/SOLVER.md | Algorithmus, EV-Konvention und Grenzen |
| docs/REVIEW.md | Review-Befunde und tatsächlich durchgeführte Prüfungen |

Arbeitsweise: [CLAUDE.md](CLAUDE.md) und [Prompt_Anweisung_Senior_Entwickler.md](Prompt_Anweisung_Senior_Entwickler.md). Lizenz: [MIT](LICENSE).

## Neu: Multiway, Einsatzgrößen und Rake

Im River-Solver Spielerzahl, eigene Ranges und Reststacks wählen. Betgrößen werden als Potprozente eingegeben; Raises beziehen sich auf den Pot nach Call. All-in und zusätzliche Minimum-Größen sind zuschaltbar. Eine River-Historie erlaubt den Einstieg nach beliebigen legalen bisherigen Beträgen.

Rake ist mit Prozent, Cap pro Hand, Chipeinheit, Rundung und Verteilung auf Pots frei konfigurierbar. Ungerufene Beiträge werden vor Rake zurückgegeben. Beispielwerte sind keine Anbieterprofile. Hauptpot und zusätzliche bereits bestehende Sidepots sind getrennt vor Rake einzugeben.

Die gesamte Konfiguration kann als River-Modell exportiert und später wieder geladen werden. Ein synthetisches Beispiel liegt in [beispiel/river-multiway.json](beispiel/river-multiway.json). Details: HILFE.md und docs/SOLVER.md. Als nächster Minor-Release ist 0.2.0 vorgesehen; VERSION wird im Release-PR aktualisiert.
