# Änderungen

## Unveröffentlicht

## [0.2.0] - 2026-11-30

Erste Vorabversion zum lokalen Ausprobieren.

### Neu
- Windows-ZIP mit direkt startbarer HTML-Anwendung, Startanleitung und synthetischen Beispielmodellen.
- Geprüfter Release-Ablauf: grüner Tests-Lauf des Release-Merge-Commits, annotierter Tag und Veröffentlichung als Vorabversion.
- Experimentelles eigenes Outcome-Sampling-MCCFR für Preflop, Flop, Turn und River mit vollständigen Fortsetzungen.
- Positionen, Heads-up-Reihenfolge, Live-Blinds, BB-Option, Antes, gefoldete Sitze und individuelle effektive Stacks.
- Eigene Modellrange und separate konkrete Hero-Hand, frische gemeinsame Deals und Runouts ohne Kartenleck.
- Aktionsfrequenzen, Stichproben-EVs, konservative Samplingintervalle und sichtbare Angaben zu untrainierten Fortsetzungen; kein NLHE-GTO-Nachweis.
- Geprüfter Import/Export vollständiger Hold'em-Modelle sowie synthetisches 100/400/10-BB-Beispiel.
- Unabhängige Drei-Spieler-Update-Enumeration und Kuhn-Referenz gegen alle Pure Policies.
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
- Der geprüfte River-Solver behält seine exakte Qualitätsmessung. Der neue Alle-Streets-Lerner bietet eine Näherung ohne vollständige NLHE-Best-Response-Prüfung. Nicht vollständig gedeckte Einzelantes sowie Turnier-/Bounty-Strategien fehlen weiterhin.
- ICM ist ein separater Rechner ohne Bountys.

### Behoben
- Gemeinsame Kartenkonflikte und unmögliche konkrete Hero-Hände werden vor Übernahme eines Hold'em-Modells abgelehnt.
- Heads-up-Odd-Chips beginnen auch im neuen Street-Modell links vom Button.
- Einziger zahlungsfähiger Spieler muss gegen untervolle All-in-Blinds keine ungedeckten Zusatzchips setzen.
- Reproduzierbarer HTML-Build bleibt bei Windows-Zeilenenden identisch.
- Überholte asynchrone Dateiimporte werden verworfen.
- Navigation über das Markenlogo aktualisiert den sichtbaren Bereich.
- Zehner-Kartennotation verändert numerische Range-Gewichte nicht mehr.
- Konservatives Hoeffding-Intervall verhindert trügerische Sicherheit bei seltenen Ergebnissen und unterstützt Multiway-Splits.
- ICM und Range-Verteilungen bleiben bei gemeinsam sehr kleinen positiven Eingaben numerisch stabil.
- Durch Blocker bedingte, extrem kleine gültige Handpaare bleiben bei Solver und exakter Equity erhalten.
