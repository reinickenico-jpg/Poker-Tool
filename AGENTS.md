# Arbeitsregeln

Lies CLAUDE.md und Prompt_Anweisung_Senior_Entwickler.md. Auftrag: lokale Offline-Analyse abgeschlossener Hände und Training mit eigenem mathematischen Solver.

- Keine privaten Hände, Bilder oder Zugangsdaten ins Repository.
- Fachlogik in src/kern.mjs, src/spiel.mjs, src/mccfr.mjs und src/holdem.mjs, Oberfläche getrennt.
- VERSION ist die einzige Versionsquelle.
- Poker-Labor.html ist ein generiertes, für Nutzer direkt startbares Paket. Nach Quelländerungen neu bauen.
- Nach funktionalen Änderungen Hilfe, README und Changelog im selben PR aktualisieren.
- Prüfen: npm run check, npm test, npm run build:check. Nach mathematischen Änderungen relevante Referenzen; nach UI-Änderungen Browserprüfung.
- Senior-Review mit konkreten Befunden und tatsächlich ausgeführten Prüfungen. Unabhängigkeit nicht behaupten, wenn sie nicht gegeben ist.
- Arbeitsbranch, deutsche Commits, PR nach main; Merge-Commit erst bei grünem Check Tests.
