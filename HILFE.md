# Poker-Labor benutzen

## Starten

Die ZIP entpacken und **Poker-Labor.html** doppelklicken. Falls Windows einen anderen Dateityp öffnet: Rechtsklick → Öffnen mit → Edge, Chrome oder Firefox.

Die Anwendung benötigt keine Internetverbindung. Die mathematischen Berechnungen laufen in einem Hintergrund-Worker, damit die Oberfläche bedienbar bleibt. **Abbrechen** beendet eine laufende Berechnung.

## Handanalyse

1. Eine bereits abgeschlossene Hand eingeben oder importieren.
2. Eigene Karten eintragen, etwa **Kc Qd**.
3. Die am betrachteten Zeitpunkt bekannten Boardkarten eintragen: leer für Preflop, drei für Flop, vier für Turn, fünf für River.
4. Eine gegnerische Range pro Zeile eingeben.
5. Den Abschluss der Hand bestätigen und **Equity berechnen** wählen.

Ein importierter Text zeigt zunächst das **finale Board**. Für eine frühere Entscheidung müssen die damals noch unbekannten Karten entfernt werden.

**random** nimmt alle möglichen gegnerischen Hände an. Das ist eine Annahme, keine automatisch erkannte Gegnerstrategie.

### Karten und Ranges

| Eingabe | Bedeutung |
|---|---|
| As / A♠ | Pik-Ass |
| Kd / K♦ | Karo-König |
| Qh / Q♥ | Herz-Dame |
| Tc / 10c / T♣ | Kreuz-Zehn |
| AA | Alle möglichen Ass-Paare |
| AKs | Ass-König mit gleicher Farbe |
| KQo | König-Dame mit unterschiedlichen Farben |
| AK | Alle Ass-König-Kombinationen |
| QQ+ | Damen, Könige und Asse |
| AJs+ | AJs, AQs und AKs |
| AsKd:0.5 | Diese Kombination mit relativem Gewicht 0,5 |
| random | Alle möglichen Zwei-Karten-Hände |

Gewichte benötigen einen Dezimalpunkt. Trenne Range-Einträge mit Kommas, Semikolon oder Leerzeichen. Überlappende Einträge wie **AA,AA** werden abgelehnt. Bindestrich-Bereiche wie **77-TT** sind nicht implementiert; schreibe **77,88,99,TT**.

Bekannte Karten werden aus den Ranges entfernt. Widersprechen sich gegnerische Hände, werden unmögliche gemeinsame Kombinationen ausgeschlossen.

### Ergebnisse verstehen

- **Equity:** Erwarteter eigener Anteil am Showdown-Pot gegen die eingegebenen Ranges. Bei einem geteilten Pot zählt der eigene Bruchteil.
- **Alleiniger Sieg:** Wahrscheinlichkeit, den Showdown alleine zu gewinnen.
- **Geteilter Pot:** Wahrscheinlichkeit, am besten Blatt beteiligt zu sein und den Pot zu teilen.
- **95-%-Stichprobenintervall:** Konservatives Hoeffding-Intervall für Potanteile zwischen 0 und 1. Es bleibt auch bei seltenen, in der Stichprobe nicht beobachteten Ergebnissen und bei geteilten Pots sinnvoll. Falsche Range-Annahmen und zukünftiges Spiel sind darin nicht enthalten.
- **Preis des Calls:** Call geteilt durch Pot plus Call. Der eingegebene Pot enthält den gegnerischen Einsatz bereits. Diese Kostenquote entscheidet allein nicht über einen profitablen Call.

Auf dem River werden kleine Range-Produkte bis 100.000 vollständig enumeriert. Sonst läuft Monte-Carlo mit dem angegebenen Startwert. Gleiche Eingaben und gleicher Startwert liefern dieselben Simulationsergebnisse. Höchstens 50.000 Samples, insgesamt 2–9 Spieler.

### Import und Export

**Hand importieren** akzeptiert:
- Das eigene JSON-Format, siehe **beispiel/hand-beispiel.json**.
- Genau eine PokerStars-ähnliche Text-Hand mit **Dealt to ... [Karten]** und **\*\*\* SUMMARY \*\*\***.

Mehrere zusammengefügte Hände werden abgelehnt. Universelle Parser für alle Anbieter sind nicht enthalten. Der Gegner erhält beim Textimport zunächst **random**; passe diese Annahme an.

**Eingaben exportieren** speichert die Angaben als JSON. Der Import führt noch keine strategische Bewertung durch.

## River-Solver

1. Fünf Boardkarten eingeben.
2. Eine vollständige Modellrange für OOP und IP eingeben.
3. Pot, feste Betgröße und verfügbaren effektiven Reststack in derselben Einheit eingeben.
4. Iterationengrenze und Qualitätsziel wählen.
5. **Strategie berechnen** starten.

OOP handelt zuerst. Sein Check erlaubt IP einen Check oder eine Bet. Gegen jede Bet gibt es Fold oder Call. Das Modell enthält **eine Betgröße, keine Raises und keinen Rake**. Die Bet darf den Reststack nicht übersteigen. Maximal 64 Kombinationen je Range.

Das Zeitbudget ist auf acht Sekunden begrenzt. Ein nicht erreichtes Qualitätsziel wird ausdrücklich angezeigt.

### Aktionshäufigkeit

**60 % Bet** heißt: Die berechnete Strategie setzt diese konkrete Hand in 60 % dieser Modellentscheidungen. Das ist keine Gewinnwahrscheinlichkeit.

Über die Auswahl über der Tabelle wechselst du zwischen den vier Entscheidungspunkten. Nicht erreichbare Situationen erhalten keinen Aktions-EV.

### Erwartungswert und Qualität

Der Aktions-EV ist der erwartete Ertrag relativ zum Aufgeben des bestehenden Pots. Frühere Beiträge sind versunken. Pot und EV behalten die von dir gewählte Einheit, etwa BB.

Der Solver lernt mit Full-tree CFR. Anschließend berechnet er für beide Spieler eine optimale Gegenstrategie gegen das jeweils feste gegnerische Profil. **Ausnutzbarkeit** ist die mittlere dadurch mögliche EV-Verbesserung. Das Qualitätsziel ist ein Anteil des Pots und keine Wahrscheinlichkeit, dass die Empfehlung richtig ist.

Diese Kennzahl gilt ausschließlich im angegebenen River-Modell.

## Training

Berechne eine River-Strategie oder klicke auf **Beispiel berechnen**. Das Training wählt gleichmäßig aus erreichbaren Modellentscheidungen aus.

Nach deiner Wahl zeigt es:
- Die Häufigkeit deiner Aktion in der berechneten Strategie.
- Den Aktions-EV.
- Den Abstand zum höheren Aktions-EV dieser Durchschnittsstrategie.

Bei Mischstrategien können beide Aktionswerte nahe beieinanderliegen. Kleine Differenzen können auf die verbleibende Solver-Näherung zurückgehen. Die Statistik ist keine Gewinnprognose.

## Turnier und ICM

Trage alle **2–12 verbleibenden Spieler** mit ihren positiven Stacks und die restlichen Auszahlungen absteigend ein. Nicht aufgeführte hintere Plätze bekommen 0.

Das exakte Malmuth-Harville-Modell berechnet erwartete Preisgeldanteile. Es enthält keine Bountys, Spielstärkeunterschiede oder automatische Schätzung anderer Tische.

Ein Turnierprofil speichert Stacks und Auszahlungen einmalig. Veränderte Stacks müssen vor einer späteren Analyse aktualisiert werden. Der ICM-Rechner ist separat vom River-Solver.

## Speichern, Sicherung und Update

Turnierprofile und Trainingsstand liegen im lokalen Browserspeicher. **Hilfe → Sicherung herunterladen** sichert beides als JSON. Eigene Hände werden separat exportiert.

Vor einem Update oder Browserwechsel eine Sicherung erstellen. Nach dem Öffnen der neuen Datei bei Bedarf **Sicherung laden** wählen. Eine gültige Sicherung ersetzt Profile und Trainingsstatistik gemeinsam. Ungültige Dateien werden nicht übernommen.

Behalte frühere HTML-Versionen und Sicherungen, wenn du einen alten Stand wiederherstellen möchtest. Je nach Browser ist der Speicher einer lokalen Datei nicht dauerhaft verfügbar; die Anwendung meldet fehlgeschlagene Speichervorgänge.

## Grenzen dieser Version

Der Solver unterstützt das beschriebene Heads-up-River-Spiel. Preflop-/Flop-/Turn-Solving, Multiway-Solving, Rake, ICM-Terminalwerte und Bounty-Modelle sind weitere Entwicklungsaufgaben. Equity für frühere Setzrunden ist bereits verfügbar.

Die Anwendung hat keine automatische Bild-Erkennung oder Verbindung zu laufenden Pokertischen.
