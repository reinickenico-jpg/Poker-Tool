# Review und Verifikation

Stand: 30.11.2026. Anwendungsversion aus VERSION. Geprüfter Quellstand: `5cdccbe1d432d54cc96621d3b881aa9575ba8719`. Kein Release-Tag veröffentlicht.

## Ergebnis

**Merge-Empfehlung: ja, für die dokumentierte begrenzte Offline-Abdeckung.** Die Fach- und Bedienprüfungen sind erfolgreich. Der unabhängige KI-Nachreview hat keine offenen fachlichen Befunde im geprüften mathematischen Diff.

Die Anwendung ist ein Offline-Labor für abgeschlossene Hände. Der eigene Solver berechnet ein Heads-up-River-Spiel mit einer festen Betgröße, ohne Raises und Rake. Equity und ICM sind separate Rechner; das Programm ist kein vollständiger NLHE-GTO-Solver.

## Tatsächlich ausgeführte Prüfungen

[GitHub-Actions-Lauf des geprüften Quellstands](https://github.com/reinickenico-jpg/Poker-Tool/actions/runs/46363722347):

- JavaScript-Syntaxprüfung erfolgreich.
- **25 Fach- und Pakettests** unter Node 22 auf Windows und Linux: 25 bestanden, 0 fehlgeschlagen.
- Vollständige Enumeration aller **2.598.960 Fünf-Karten-Hände** auf beiden Plattformen; Kategorien entsprechen den kombinatorischen Sollzahlen.
- Sieben-Karten-Werte gegen die beste von 21 Fünfer-Auswahlen geprüft.
- Best Response unabhängig gegen alle deterministischen Strategien eines kleinen gewichteten Spiels mit Blockern geprüft.
- Reproduzierbarer HTML-Build aus VERSION und Quellen erfolgreich.
- **14 Chromium-Bedienprüfungen** bestanden: Offline-Start, Abschlussbestätigung, Equity, Import, fehlerhafte Daten, HTML als Text, asynchrone Importreihenfolge, Solver, Training, Worker-Abbruch, ICM/Profile, Sicherung, Navigation, kleine Anzeige und Dunkelmodus.
- Der Browserlauf hat keine Netzwerkanfragen und keine unbehandelten Browserfehler beobachtet.
- Build-Pakete, Benchmarks, Browserprotokoll und Screenshots sind als CI-Artefakte verfügbar.

Ein separater Review-Agent hat alle **21 mathematischen Tests** zusätzlich mit dem tatsächlich abgerufenen Quellcode im V8-Laufzeitkontext ausgeführt. Dieser KI-Code-Review ist kein menschliches Gutachten und ersetzt keine eigene Bedienprüfung auf dem Nutzer-Laptop.

## Befunde und Korrekturen

| Befund | Stelle im geprüften Stand | Korrektur und Absicherung |
|---|---|---|
| Zusätzliche Kicker bei Vierlingen beeinflussten den Wert | src/kern.mjs, wertIntern | Nur höchsten Kicker verwenden; Regression für identische beste Fünferhand |
| Globale Zehner-Normalisierung beschädigte Gewichte wie 0.10 und 10 | src/kern.mjs:48 / bereichLesen | Zehner nur vor Kartenfarben normalisieren; Tests mit 0.10, 10 und 1000000 |
| Null beobachtete Varianz ließ ein Monte-Carlo-Intervall auf [1,1] kollabieren | src/kern.mjs:266 | Konservative Hoeffding-Schranke für Potanteile in [0,1]; seltener-Verlust-Regression |
| ICM verlor bei subnormalen Stacks Preisgeldmasse | src/kern.mjs:298 | Stackverhältnis vor Multiplikation berechnen; MIN_VALUE-Regression |
| Durch Blocker nur extrem schwach gewichtete gültige Paare unterliefen | src/kern.mjs:347 sowie exakte Equity | Gültige gemeinsame Gewichte im Log-Raum normalisieren; beide Wege gegen das Review-Beispiel geprüft |
| Alter asynchroner Dateiimport konnte neue Eingaben überschreiben | src/app.js / hand-datei | Importgenerationen; Browserregression mit absichtlich verzögerter Datei |
| Navigation über Markenlogo aktualisierte nur den URL-Hash | src/app.js / hashchange | Hash-Navigation aktualisiert sichtbaren Bereich; Browsercheck |

Die drei ursprünglichen unabhängigen Befunde und der spätere Blocker-Randfall wurden im gezielten Nachreview als behoben bestätigt.

## Betrieb und Datenintegrität

- Fachlogik ohne Oberfläche, Speicher und Netzwerkzugriffe.
- Berechnungen in einem abbrechbaren Worker; Ergebnisse gehören zu einem konkreten Auftrag.
- Änderungen passender Eingaben und Abbruch verhindern die Übernahme veralteter Ergebnisse.
- Importe werden vor Verarbeitung begrenzt und Ausgaben über textContent dargestellt.
- Sicherungen werden vor Übernahme geprüft. Ein einzelner Storage-Schreibvorgang ersetzt Profile und Trainingsstand gemeinsam.
- VERSION ist die einzige Versionsquelle; das verteilbare HTML wird reproduzierbar erzeugt.
- Private Hände und Screenshots wurden nicht verwendet oder veröffentlicht.

## Verbleibende Grenzen

- Keine manuelle Bedienprüfung auf dem konkreten HP-Laptop. CI-Laufzeiten sind keine Laptop-Benchmarks.
- Chromium wurde automatisiert geprüft; eine separate manuelle Edge-/Firefox-Abnahme ist offen.
- Der Release-Workflow wurde eingerichtet, aber ohne Release-Tag nicht als tatsächliche Veröffentlichung ausgeführt.
- Frühere Setzrunden, Multiway, Rake, ICM und Bountys sind keine Bestandteile dieses River-Solvers.
- Der separate ICM-Rechner unterstützt vollständige Felder mit 2–12 Spielern und keine Bountys.
- Monte-Carlo kann bei extrem konfliktlastigen Ranges nach begrenzten Versuchen abbrechen und zeigt dann einen Fehler.
