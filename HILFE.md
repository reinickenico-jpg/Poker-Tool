# Poker-Labor benutzen

## Starten

Unter GitHub **Releases** das Windows-ZIP herunterladen, vollständig entpacken und **Poker-Labor.html** doppelklicken. **START_HIER.txt** enthält eine kurze Startanleitung. Falls Windows einen anderen Dateityp öffnet: Rechtsklick → Öffnen mit → Edge, Chrome oder Firefox.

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

## Alle Setzrunden: Preflop, Flop, Turn und River

1. **Alle Setzrunden** öffnen und die damals aktuelle Street wählen.
2. Die Zahl der Sitze und deine Position einstellen. Die Sitze laufen ab SB über BB bis BTN; Heads-up ist BTN zugleich SB.
3. Eigene konkrete Hand sowie die zu diesem Entscheidungspunkt angenommenen Ranges aller Spieler eingeben, einschließlich einer ganzen eigenen Range. Eine einzelne eigene Kombination bedeutet, dass auch die modellierten Gegner deine Hand kennen.
4. Jeden Stack am Anfang dieser Street angeben; Preflop vor Blinds und Ante. Bereits gefoldete Sitze markieren. Ihre Karten bleiben im Modell unbekannte Blocker.
5. Preflop: SB/BB und gegebenenfalls Ante einstellen. Der Anfangspot entsteht daraus automatisch. Postflop: nur die damals sichtbaren Boardkarten sowie den Hauptpot und bestehende Sidepots vor Rake angeben.
6. Unter den erweiterten Angaben bisherige Aktionen **dieser** Street ergänzen. Sie müssen bei deiner Entscheidung enden. Beträge sind in derselben Einheit; Raise nennt den Gesamtbetrag dieser Street.
7. Preflop-Open-Größen in BB, Postflop-Bets als Potprozente und Raises als Prozente des Pots nach Call wählen. All-in und Minimum-Größen sind zuschaltbar.
8. **Alle verbleibenden Streets berechnen** wählen. Nach dem Lernen werden alle aktuellen Aktionen unter der Durchschnittsstrategie per frischen Stichproben ausgewertet.

**Beispiel:** BTN 100 BB, SB 400 BB und BB 10 BB. Gegen SB sind 100 BB effektiv, gegen BB 10 BB. Bei vollständigen All-ins entstehen 30 BB Hauptpot und 180 BB Sidepot, und SB erhält 300 BB zurück. Das synthetische Beispiel im Programm verwendet bewusst kleine Ranges und frei gewählte Rake-Werte; es ist kein Anbieterprofil.

Rake wird einmal am Ende erhoben. Kein Flop/kein Rake ist optional. Bei Big-Blind-Ante wird hier zuerst der Live-Big-Blind reserviert. Nicht vollständig gedeckte individuelle Antes werden als noch nicht unterstützt abgelehnt.

Die Ausgabe ist **experimentell und hat keinen GTO-Nachweis**. Prüfe Lernbesuche deiner konkreten Hand sowie untrainierte/selten besuchte nachfolgende Entscheidungen. Die angezeigten 95-%-EV-Intervalle messen nur Stichprobenfehler einer bereits festgehaltenen Strategie. Sie beweisen weder optimalen Open/Fold noch eine bestimmte Solver-Genauigkeit. Der größte geschätzte EV kann bei breiten oder überlappenden Intervallen unsicher sein.

Das Modell benutzt ein gewähltes Größenraster, bis zu 100.000 Informationsmengen und 256 Aktionen pro Pfad. Die Lernphase endet spätestens beim gewählten Zeit-/Episoden-/Speicherbudget; der Grund wird angezeigt. Aufbau und EV-Auswertung benötigen zusätzlich Zeit. Gleicher Seed ist nur bei gleicher tatsächlich ausgeführter Episodenzahl reproduzierbar. Es gibt keine Kartenabstraktion und keinen Equity-Endwert anstelle künftiger Streets; große Spiele können deshalb auf dem Laptop überwiegend untrainiert bleiben.

Modelle können als **poker-labor/holdem/1** exportiert und wieder geladen werden. Der Import wird vor Feldübernahme im Worker geprüft. Ein vollständiges Beispiel liegt in **beispiel/button-100-sb-400-bb-10.json**. ICM wird durch diesen Lerner noch nicht in Handstrategien integriert. Weitere Details: **docs/ALLE_STREETS.md**.

## River-Solver: Multiway, Größen und Rake

Ein vollständiges synthetisches Eingabebeispiel liegt in **beispiel/river-multiway.json**. Über **Modell laden** kann es übernommen werden.

1. Fünf Boardkarten eintragen.
2. Die Anzahl der noch an der Hand beteiligten Spieler wählen: 2–9.
3. Sitze im Uhrzeigersinn ab dem ersten Sitz links vom Button eintragen, je eine Range und den Reststack **am River-Anfang**. Stack 0 bedeutet bereits all-in.
4. Den Hauptpot **am River-Anfang vor Rake** angeben.
5. Bet- und Raisegrößen, Rake und Chipeinheit einstellen.
6. Bei Bedarf bestehende Sidepots und die bereits erfolgten River-Aktionen ergänzen.
7. Strategie berechnen.

Alle Beträge müssen dieselbe Einheit haben. Wählst du BB, sind auch Stack, Pot, Cap und Chipeinheit in BB. Bei 0,02/0,05 Dollar entspricht beispielsweise ein Cent einer Chipeinheit von 0,2 BB.

Ranges werden als bereits auf den betrachteten Entscheidungspunkt bedingte Modellannahmen verwendet. Der Solver rekonstruiert diese Annahmen nicht aus der Historie.

### Einsatzgrößen

Schreibe Prozentwerte mit Leerzeichen: **33,3 50 100**. Bis zu fünf Größen je Gruppe sind möglich.
- Bets beziehen sich auf den aktuellen Pot.
- Raises beziehen sich auf den Pot **nach einem gedachten Call**. Der Raise-Gesamtbetrag ist die bisherige Einsatzhöhe plus der gewählte Anteil dieses Pots.
- All-in und die legalen Minimum-Größen können zusätzlich aktiviert werden.
- Unterminimum-Einsätze sind nur als tatsächliches All-in erlaubt.
- Kurze All-ins eröffnen die Erhöhung spielerbezogen erneut; mehrere kurze All-ins können sich dafür aufsummieren.

Beispiel: Pot 10, Gegner setzt 5. Vor deiner Aktion liegen 15 im Pot. Nach einem Call wären es 20. Ein Pot-Raise erhöht deshalb **auf insgesamt 25**.

Es gibt keine strategische Obergrenze für die Zahl der Raises. Der vollständige Baum des gewählten Größenrasters wird gebaut. Wird das Ressourcenbudget überschritten, gibt es eine Erklärung statt einer stillen Beschneidung. Das Größenraster bleibt eine Abstraktion; es enthält nicht automatisch jeden möglichen Centbetrag.

### Rake

- Prozentwert mit höchstens vier Nachkommastellen.
- Cap in derselben Einheit wie die Beträge. **Leer = unbegrenzt**, **0 = kein Abzug**.
- Chipeinheit bestimmt die erlaubten Beträge und die Abzugsrundung.
- Abrunden, kaufmännisch zur nächsten Einheit oder Aufrunden sind wählbar.
- Der einmal pro Hand berechnete Rake wird entweder zuerst aus dem Hauptpot oder proportional aus den Pots entnommen.
- Ungerufene Einsätze werden zuerst zurückgegeben und nicht geraked.
- Der Cap wird nicht pro Sidepot neu angewandt.

Die frei gewählten Beispielwerte sind kein verifiziertes Anbieterprofil. Trage den für Anbieter, Limit und maßgebliche Spielerzahl geltenden Cap ein. Alle Potwerte werden **vor Rake** benötigt; bereits abgezogenen Rake nicht nochmals als Teil des Brutto-Pots modellieren.

Der Solver startet auf dem River, daher ist bereits ein Flop vorhanden. Zusätzliche Jackpot-, Promo- oder sonstige Gebühren sind nicht Bestandteil dieses Rake-Modells. Turniergebühren werden nicht als Cashgame-Rake angesetzt.

### Sidepots und bisherige Aktionen

Unter den erweiterten Einstellungen können zusätzliche bestehende Sidepots eingegeben werden:

~~~json
[{"betrag":12,"spieler":[2,3]}]
~~~

Das bedeutet: Ein zusätzlicher Pot von 12 gehört ausschließlich S2 und S3. Er darf nicht nochmals im Hauptpot enthalten sein. Spieler, die von einem bestehenden Pot ausgeschlossen sind, müssen am River-Anfang bereits all-in sein. Die Berechtigungsmengen müssen geschachtelt sein; der Hauptpot umfasst alle lebenden Startspieler.

Neue Sidepots und ungerufene Rückgaben berechnet der Solver aus den River-Einsätzen selbst. Gefoldete Beiträge bleiben im Pot. Bei geteilten Pots gehen unteilbare Restchips in Sitzreihenfolge, beginnend links vom Button, an die ersten berechtigten Gewinner.

Die River-Historie beginnt bei S1, überspringt bereits all-in befindliche Spieler und enthält eine Aktion je Zeile:
- check
- fold
- call
- bet 2.37
- raise 9

Bets und Raises geben jeweils den **Gesamtbetrag des aktuellen River-Einsatzes** an. Historische legale Beträge dürfen außerhalb des gewählten Zukunftsrasters liegen. Anfangspot und Stacks beziehen sich auf den Stand **vor** diesen Aktionen; Root-EVs beziehen sich auf den Entscheidungspunkt **danach**.

### Aktionshäufigkeit und EV

60 % Bet bedeutet: Die berechnete Strategie wählt diese Aktion für diese Hand mit Häufigkeit 60 %. Das ist keine Gewinnwahrscheinlichkeit.

Es werden alle Aktionen des gewählten Informationspunkts nebeneinander mit Frequenzen und EV angezeigt. Unerreichbare oder noch untrainierte Hände sind gekennzeichnet.

Aktions-EVs beziehen sich auf den gewählten späteren Entscheidungspunkt: Frühere Einsätze sind versunken, Fold hat EV 0. Root-EVs beziehen sich auf den Analyse-Einstieg und werden für jeden Spieler zusammen mit dem EV seiner besten einseitigen Antwort angezeigt.

### Qualität und Rechenbudget

Die private Kartenverteilung wird in der Oberfläche vollständig enumeriert. Maximal 1326 Kombinationen je Range, 4096 gültige private Kartenfälle und 12.000 öffentliche Baumknoten sind Obergrenzen. Das zusätzliche Arbeitsbudget kann diese Grenzen bei großen Kombinationen weiter einschränken. Solche Fälle werden abgelehnt und nicht automatisch gesampelt.

Die Lernschleife verwendet Chance-Sampling-CFR. Jede Iteration zieht private Karten aus der angegebenen echten Modellverteilung; ihre Wahrscheinlichkeit wird nicht nochmals als Gewicht multipliziert. Die Durchschnittsstrategie berücksichtigt eigene Erreichung.

Anschließend werden die einseitigen Best Responses **über alle gültigen privaten Fälle des Modells** berechnet. Für jeden Spieler werden die anderen Strategien festgehalten. Das Ziel ist die größte dadurch mögliche Verbesserung als Anteil des Einstiegspots.

Für Multiway und variablen Rake gibt es keine pauschale CFR-Konvergenzgarantie. Deshalb wird die tatsächlich gemessene Verbesserung angezeigt. Ein erreichtes Ziel gilt nur für die angegebenen Ranges und Größen.

Bis zu 500.000 Lerniterationen sind wählbar. Das Lernbudget beträgt standardmäßig acht Sekunden und kann in den erweiterten Einstellungen bis auf 15 Sekunden geändert werden. Aufbau und abschließende Qualitätsmessung kommen hinzu; die Oberfläche zeigt die gesamte gemessene Rechenzeit. Bei gleichen Seed- und Iterationsangaben sind Berechnungen reproduzierbar, solange kein maschinenabhängiges Zeitlimit die Schleife vorzeitig beendet.

Die Anzeige priorisiert bis zu 128 Entscheidungen nahe dem Einstieg. Gerechnet und geprüft wird der gesamte Baum; das Training nutzt die angezeigte Auswahl.

### Modelle sichern

**Modell exportieren** speichert die gesamte River-Konfiguration als JSON. **Modell laden** stellt Spieler, Größen, Rake und Historie wieder her. Dieses Format ist unabhängig von Handdateien und Turnierprofil-Sicherungen.


## Training

Berechne eine River-Strategie oder klicke auf **Beispiel berechnen**. Das Training wählt gleichmäßig aus erreichbaren Modellentscheidungen aus.

Nach deiner Wahl zeigt es:
- Die Häufigkeit deiner Aktion in der berechneten Strategie.
- Den Aktions-EV.
- Den Abstand zum besten Aktions-EV dieser Durchschnittsstrategie.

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

Der Referenzsolver berechnet den River mit exakter Qualitätsprüfung. Der neue Alle-Streets-Lerner bietet einen experimentellen Strategieentwurf für Preflop, Flop, Turn und River mit vollständigen späteren Entscheidungen, aber ohne vollständigen NLHE-GTO-Nachweis. Beide verwenden ein gewähltes Größenraster. Unvollständig gedeckte Einzelantes, ICM-Terminalwerte und Bounty-Modelle bleiben offen. Equity ist separat verfügbar.

Die Anwendung hat keine automatische Bild-Erkennung oder Verbindung zu laufenden Pokertischen.
