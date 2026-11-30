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
