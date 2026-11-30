# Review und Verifikation

Stand: erster Implementierungs-PR, Version aus VERSION. Kein Release veröffentlicht.

## Auftrag und Abdeckung

Umgesetzt ist ein Offline-Labor mit eigenem begrenztem Heads-up-River-Solver, Hand-/Range-Equity, separatem ICM, Training und Import abgeschlossener Hände. Die Grenzen sind in Oberfläche, Hilfe und README angegeben.

## Durchgeführter Selbstreview

- Kartenbewertung: Ein Vierling darf nur seinen höchsten Kicker berücksichtigen. Der während der Entwicklung gefundene zusätzliche Kicker-Vergleich wurde korrigiert; Regressionstest enthalten.
- ICM: Verbleibende Stacks werden direkt summiert, damit stark unterschiedliche Größen nicht durch Subtraktion ausgelöscht werden. Regressionstest enthalten.
- Range-Import: Exakte Hände dürfen auch mit Leerzeichen zwischen den Karten angegeben werden. Gewichtete Einträge und Kartenkonflikte sind geprüft.
- Best Response: Maximierung nach Summation über unbekannte Hände; unabhängig gegen alle deterministischen Strategien eines kleinen gewichteten Spiels mit Blockern geprüft.
- CFR: Eingefrorenes Iterationsprofil; korrekte eigene Erreichung bei der Durchschnittsbildung der zweiten OOP-Entscheidung.
- UI: Worker beendet beziehungsweise Ergebnisse verworfen, wenn passende Eingaben geändert oder Berechnungen abgebrochen werden.
- Import und Speicherung: Ausgabe über textContent; begrenzte Dateigrößen; Sicherungswiederherstellung validiert zuerst und ersetzt Daten mit einem einzelnen Storage-Schreibvorgang.
- Dokumentation und generiertes HTML aus der zentralen VERSION.

## Tatsächlich bereits ausgeführt

- JavaScript-Syntax von Kern, Worker und Oberfläche im verfügbaren V8-Laufzeitkontext geprüft.
- 16 fachliche Tests erfolgreich: Karten, Ranges, Equity, Multiway-Splits, ICM, Solver und Handimport.
- Vollständige Enumeration aller 2.598.960 Fünf-Karten-Hände: Kategorien entsprechen den kombinatorischen Sollzahlen.
- Reproduzierbare Monte-Carlo-Referenz AA gegen KK mit 20.000 Samples: Equity 0,824625 bei Seed 12.
- Kleiner River-Benchmark mit vier Kombinationen je Spieler: 5.000 Iterationen; gemessene Ausnutzbarkeit etwa 0,1014 % des Pots.

Diese Laufzeiten wurden nicht auf dem Laptop des Nutzers gemessen.

## Noch zu bestätigen

GitHub-Actions-Prüfungen unter Linux/Windows und Chromium-Bedienprüfung stehen zum Zeitpunkt dieses ersten Dokuments noch aus. Ein unabhängiger Review ist noch nicht erfolgt. Bis zu erfolgreichen Prüfungen keine Merge-Empfehlung.

## Zusätzliche UI-Befunde

- Asynchrone Dateilesevorgänge werden generationenweise zugeordnet. Ein älterer Import darf weder eine neuere Datei noch zwischenzeitliche manuelle Eingaben überschreiben. Regressionstest mit absichtlich verzögerter Datei hinzugefügt.
- Navigation über das Markenlogo reagiert auf Hash-Änderungen; eigener Bediencheck ergänzt.

## Unabhängiger Senior-Review

Ein separater Review-Agent hat die Mathematik und Datenflüsse gelesen und zwei fachliche P2-Befunde reproduziert:

1. Globale Ersetzung von `10` veränderte Range-Gewichte wie `0.10`, `10` und `1000000`. Normalisierung ist jetzt auf Karten-Zehner vor einer Farbe begrenzt; Gewichtsregressionen ergänzt.
2. Das Normalintervall konnte bei null beobachteter Varianz auf [1,1] kollabieren, obwohl seltene Verluste möglich waren. Jetzt wird eine konservative Hoeffding-Schranke für Potanteile in [0,1] verwendet; der seltene-Verlust-Fall ist als Regression enthalten. Hilfe und Fachbeschreibung sind angepasst.

Die unabhängige Prüfung ist ein KI-Code-Review, kein menschliches Gutachten. GitHub Actions des vorherigen UI-Fix-Stands war erfolgreich; die mathematischen Korrekturen werden erneut geprüft.

3. Zusätzlich reproduzierter P3-Randwert: ICM verlor Preisgeldmasse bei subnormalen Stacks durch die Reihenfolge von Multiplikation und Division. Die Reihenfolge ist korrigiert und getestet. Der zugehörige numerische Selbstreview fand auch unterlaufende Range-Produkte und verzerrte subnormale Zufallsgrenzen; eine relative Skalierung pro Range behebt dies. Regressionen vergleichen winzige mit normalen Gewichten.

4. Der Nachreview fand einen weiteren P3-Randfall: Nur extrem schwach gewichtete, gültige gemeinsame Handpaare konnten nach Blocker-Ausschluss unterlaufen. River-Solver und exakte Equity normalisieren gültige gemeinsame Gewichte jetzt im Log-Raum. Eine Regression prüft beide Wege. Die Monte-Carlo-Zurückweisung bleibt begrenzt und liefert bei zu vielen Konflikten eine Fehlermeldung statt eines Zahlenersatzes.
