# Projektanweisungen

Poker-Labor ist eine kostenlose lokale Anwendung für Offline-Training und nachträgliche Handanalyse. Der River-Solver und der experimentelle Lerner für alle Setzrunden werden in diesem Repository eigenständig entwickelt.

## Herkunft und Technologiewahl

Allgemeine Regeln aus QT-Tool/CLAUDE.md und QT-Tool/Prompt_Anweisung_Senior_Entwickler.md sind übernommen. Die neue Anwendung verwendet JavaScript und Node-Standardbibliotheken für Entwicklung und Tests, damit die Benutzeroberfläche als einzelne HTML-Datei ohne Installation ausgeliefert werden kann. Python-spezifische Regeln wie Ruff/Pytest werden durch die tatsächlich passenden JavaScript- und Fachprüfungen ersetzt.

## Code und Daten

- Fachlogik in src/kern.mjs, src/spiel.mjs, src/mccfr.mjs und src/holdem.mjs ohne DOM-, Speicher- oder Netzwerkzugriffe.
- Modellgrenzen und Einheiten explizit dokumentieren.
- Keine stillen Fallbacks von Solver-Ergebnissen zu Heuristiken.
- Fremde und private Daten nicht committen; synthetische Beispiele verwenden.
- Fehler gezielt und verständlich melden.
- Ressourcenlimits zentral in REGELN halten.
- Oberfläche mit zentralen CSS-Variablen, Hell-/Dunkelmodus und Zuständen mit Text.
- README.md, HILFE.md, CHANGELOG.md und relevante Fachbeschreibung aktuell halten.
- Abhängigkeiten begründen; der Benutzer benötigt keine Laufzeit-Abhängigkeiten.
- Grenzen und Quellen in docs/SOLVER.md, Review in docs/REVIEW.md.

## Prüfungen

- npm run check
- npm test
- npm run build:check
- npm run test:evaluator nach Kartenbewertungsänderungen
- npm run benchmark bei Leistungsänderungen
- npm run test:browser nach Oberflächenänderungen

Nur ausgeführte Prüfungen als bestanden nennen. Hardware und verbleibende Unsicherheiten dokumentieren.

## Git und Versionierung

- Zielbranch main; Änderungen über PRs.
- Branches feature/<zweck>, fix/<zweck>, docs/<zweck>, release/<version>.
- Deutsche Commit-Kurzzeilen bis 72 Zeichen; Fix: für Fehlerkorrekturen. Keine Conventional Commits.
- Zusammengehörige Änderungen und ihre Tests gemeinsam committen.
- Merge-Commits; kein Squash, keine Force-Pushes auf gemeinsam genutzte Branches.
- Merge nur bei grünem Check Tests.
- VERSION ist die einzige Quelle der Anwendungsversion.
- Semantic Versioning: während 0.x Funktionen und inkompatible Änderungen MINOR, Korrekturen PATCH.
- Changelog nach Keep a Changelog: Unveröffentlicht, Neu, Geändert, Behoben, Entfernt.
- 1.0 setzt eine dokumentierte stabile Offline-Abdeckung, passende Fachvalidierung und geprüfte Windows-Bedienung voraus; es bedeutet nicht automatisch vollständiges NLHE-GTO.

## Releases

Release-Branch von main, VERSION und Changelog im Release-PR aktualisieren, prüfen und bei grünem Tests-Check mergen. Bei geänderter VERSION auf main startet der Release-Workflow. Er baut das Offline-Paket, wartet auf den grünen Tests-Push-Lauf exakt dieses Merge-Commits und setzt erst danach einen annotierten Tag vX.Y.Z auf diesen Commit. Das Windows-ZIP wird vollständig in einen Draft geladen und danach als 0.x-Vorabversion veröffentlicht. Bereits gepushte passende annotierte Tags werden ebenfalls unterstützt. Vorhandene Tags und veröffentlichte Assets werden nicht überschrieben; Wiederholungen führen eigene unvollständige Drafts weiter. Stabile 1.x-Releases benötigen einen gesondert geprüften Ablauf.

Datenänderungen erhalten bestehende Felder; Schemaänderungen benötigen Sicherung, Migration und dokumentierten Rückweg.
