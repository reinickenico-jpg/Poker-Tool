# Änderungen

## Unveröffentlicht

### Neu
- Offline-Anwendung als einzelne HTML-Datei für Windows-Browser.
- Eigener Full-tree-CFR-Solver für ein begrenztes Heads-up-River-Spiel mit exakter Best-Response-Prüfung.
- Eigenständige Kartenbewertung und gewichtete Equity für Preflop bis River, einschließlich Multiway-Splits.
- Exaktes ICM für 2–12 Spieler.
- Training aus selbst berechneten Strategien.
- Import abgeschlossener Hände als JSON oder PokerStars-ähnlicher Text.
- Lokale Turnierprofile, Trainingsstatistik, Sicherung und Wiederherstellung.
- Fachtests, vollständige Fünf-Karten-Prüfung, reproduzierbarer Build und Browserprüfungen.
- Dokumentierter Git-, Versions- und Senior-Review-Prozess.

### Grenzen
- Der Solver umfasst eine feste Betgröße ohne Raises oder Rake. Frühere Setzrunden, Multiway-Strategien und Turnierstrategien sind noch nicht enthalten.
- ICM ist ein separater Rechner ohne Bountys.

### Behoben
- Überholte asynchrone Dateiimporte werden verworfen.
- Navigation über das Markenlogo aktualisiert den sichtbaren Bereich.
- Zehner-Kartennotation verändert numerische Range-Gewichte nicht mehr.
- Konservatives Hoeffding-Intervall verhindert trügerische Sicherheit bei seltenen Ergebnissen und unterstützt Multiway-Splits.
- ICM und Range-Verteilungen bleiben bei gemeinsam sehr kleinen positiven Eingaben numerisch stabil.
- Durch Blocker bedingte, extrem kleine gültige Handpaare bleiben bei Solver und exakter Equity erhalten.
