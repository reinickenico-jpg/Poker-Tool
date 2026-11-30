# Änderungen

## Unveröffentlicht

### Neu
- Mehrspieler-River-Solver mit variablen Bet-/Raisegrößen und All-ins.
- Ganzzahlige Setzlogik mit spielerbezogener Wiedereröffnung, Sidepots, Rückgaben und Odd Chips.
- Konfigurierbarer Rake mit Cap pro Hand, Rundung und Potverteilung.
- Exakte einseitige Best Responses pro Spieler, gegen vollständige private Modellverteilung.
- River-Historien, bestehende Sidepots und Export/Import kompletter River-Modelle.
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
- Der erweiterte Solver umfasst den River mit gewähltem Größenraster und Ressourcenbudget. Frühere Setzrunden und Turnierstrategien sind noch nicht enthalten.
- ICM ist ein separater Rechner ohne Bountys.

### Behoben
- Reproduzierbarer HTML-Build bleibt bei Windows-Zeilenenden identisch.
- Überholte asynchrone Dateiimporte werden verworfen.
- Navigation über das Markenlogo aktualisiert den sichtbaren Bereich.
- Zehner-Kartennotation verändert numerische Range-Gewichte nicht mehr.
- Konservatives Hoeffding-Intervall verhindert trügerische Sicherheit bei seltenen Ergebnissen und unterstützt Multiway-Splits.
- ICM und Range-Verteilungen bleiben bei gemeinsam sehr kleinen positiven Eingaben numerisch stabil.
- Durch Blocker bedingte, extrem kleine gültige Handpaare bleiben bei Solver und exakter Equity erhalten.
