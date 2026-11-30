# Hold'em über alle vier Setzrunden

## Tatsächlicher Umfang

Der Bereich **Alle Setzrunden** berechnet eine experimentelle Strategienäherung für Preflop, Flop, Turn oder River mit 2–9 Sitzen. Ab dem eingegebenen Entscheidungspunkt werden alle späteren Streets einschließlich aller legalen Fortsetzungen des gewählten Größenrasters bis zum Fold-Ende oder Showdown simuliert. Es gibt keine Equity-Heuristik als Ersatz für spätere Entscheidungen.

Das ist **kein nachgewiesener GTO-Solver für vollständiges No-Limit-Hold'em**. Eine vollständige Best-Response-Prüfung des großen Spiels fehlt. Die vorhandene exakte River-Prüfung bleibt ein eigener Bereich. ICM ist weiterhin ein separater Rechner; der neue Lerner benutzt Chip-/Cash-EVs.

## Position, Blinds und Stacks

Die Sitze beginnen bei SB und BB, danach folgen die übrigen Positionen bis BTN. Heads-up ist BTN gleichzeitig SB. Preflop beginnt die Aktion links vom BB, im Heads-up beim BTN/SB; Postflop beginnt sie links vom Button. Gefoldete oder all-in befindliche Sitze werden beim Handeln übersprungen.

Stacks werden am Anfang der eingegebenen Street angegeben, Preflop vor Blinds und Ante. Blinds sind Live-Beiträge; der BB behält seine Option, wenn alle anderen nur callen. Antes sind Dead Money und verändern weder Callhöhe noch Mindest-Raise. Die Big-Blind-Ante verwendet hier die Regel **Live-Big-Blind zuerst, dann Ante**. Nicht vollständig gedeckte individuelle Antes werden ausdrücklich abgelehnt; sie werden nicht als voller gemeinsamer Hauptpot geraten.

Jeder Spieler behält seinen eigenen Reststack und die Potberechtigungen. Beim Streetwechsel werden nur die Live-Beiträge und Aktionsrechte zurückgesetzt. Gerufene Beiträge werden ohne Rake in bestehende Pots übertragen; ungerufene Beträge gehen zurück in den Reststack. Der Rake wird am Handende einmal mit dem konfigurierten Cap berechnet. **Kein Flop, kein Rake** ist wählbar.

Beispiel: BTN 100 BB, SB 400 BB, BB 10 BB. Die effektiven Stacks am Rundenanfang sind 100 BB gegen SB und 10 BB gegen BB. Bei vollständigen All-ins entstehen ohne weiteres Geld 30 BB Hauptpot und 180 BB Sidepot; SB erhält 300 BB zurück. Ein einziges pauschales Minimum von 10 BB wäre hier falsch.

Odd Chips beginnen beim ersten Sitz links vom Button; das gilt auch im Heads-up.

## Historie und Größenraster

Die Historie enthält die bereits erfolgten Aktionen der **aktuellen** Street. Sie beginnt beim regulären ersten aktiven Sitz und muss vor der Hero-Entscheidung enden. Historische Beträge dürfen außerhalb des Zukunftsrasters liegen. Frühere Streets sind im Anfangspot, in den Reststacks und in den ausdrücklich eingegebenen Range-Annahmen zusammengefasst.

Preflop-Opens werden als Gesamtbetrag in Big Blinds eingegeben, z.B. 2 / 2,5 / 3 BB. Limps sind Calls. Nach einer Eröffnung und Postflop beziehen sich Raise-Anteile auf den Pot nach Call. Postflop-Bets beziehen sich auf den aktuellen Pot. Dasselbe gewählte Postflop-Bet-/Raise-Raster gilt auf den späteren Streets. All-in und zusätzliche Minimum-Größen sind zuschaltbar.

Das ist eine explizite Action-Abstraktion. Es gibt keine strategische Raise-Anzahlgrenze. Das technische Pfadlimit liefert bei Überschreitung einen Fehler; es erzeugt keinen künstlichen Endwert.

## Eigener Outcome-Sampling-Kern

src/mccfr.mjs entwickelt eine gleichzeitige Outcome-Sampling-MCCFR-Variante. Alle Spieler samplen mit einer positiven Exploration:

xi(a) = (1 − epsilon) sigma(a) + epsilon / Anzahl(Aktionen).

epsilon beträgt 0,6. Zielstrategie sigma und Samplingstrategie xi werden getrennt geführt. Eine Episode spielt einen vollständigen Pfad aus. Die Strategien bleiben innerhalb der Episode unverändert; erst nach einem vollständigen Terminal werden alle besuchten Informationsmengen aktualisiert.

Für einen Knoten eines Spielers i verwendet das Regret-Update die Ziel-Erreichung aller anderen Spieler vor dem Knoten und die importance-gewichteten nachfolgenden Werte. Die Durchschnittsstrategie wird mit eigener Ziel-Erreichung geteilt durch die Sampling-Erreichung des gesamten Prefixes gewichtet. Bloße Besuchshäufigkeiten werden nicht als Durchschnittsstrategie verwendet.

Chance wird aus derselben echten Verteilung für Ziel und Sampling gezogen. Ihre Faktoren kürzen sich im Regret-Schätzer; beim Average bleibt je Informationsmenge eine zeitlich konstante Chance-Masse, die beim Normalisieren wegfällt. Alle Spieler einschließlich Hero werden aus ihren vollständigen Modellranges gezogen. Erst die nachträgliche Abfrage und EV-Auswertung werden auf Heros konkrete Hand bedingt.

Informationsmengen enthalten ausschließlich eigene Holecards, das bereits sichtbare Board und die öffentliche Aktionshistorie. Fremde Holecards und ungesehene Runoutkarten kommen dort nicht vor. Der Simulator darf diese für die spätere Abrechnung kennen. Gefoldete Holecards bleiben Kartenblocker. Es gibt keine verdeckte Handstärke- oder Board-Abstraktion.

Gültige private Fälle werden bei kleinen Range-Produkten im Log-Raum gewichtet. Bei großen Produkten wird die unabhängige Range-Ziehung bei Kartenkonflikten vollständig verworfen und neu gezogen; die Zahl der Versuche ist begrenzt. Jede Episode zieht einen neuen Fall und einen neuen Runout. Eine feste endliche gemeinsame Szenarienstichprobe wird nicht als ursprüngliches Spiel ausgegeben.

## Ausgabe und Unsicherheit

Die Oberfläche zeigt Modellfrequenzen, Lernbesuche für die konkrete Hand, Episoden und Informationsmengen sowie den Anteil untrainierter oder selten besuchter Entscheidungen in den nachfolgenden EV-Pfaden. Noch unbekannte Informationsmengen verwenden ausdrücklich eine uniforme Strategie; sie werden als untrainiert gezählt. Große Anteile können eine Strategie stark verzerren.

Für jede aktuelle Aktion werden nach dem Lernen frische vollständige Pfade unter der festgehaltenen Durchschnittsstrategie gezogen. Hero hat dabei seine eingegebene konkrete Hand; die Gegner entscheiden weiter nur mit ihren eigenen Informationen. Die EV-Basis ist das Aufgeben am Analyse-Einstieg: vergangene Einsätze sind versunken; Fold hat exakt EV 0.

Die simultanen 95-%-Intervalle sind konservative Hoeffding-Schranken mit einer Union-Schranke über die aktuellen Aktionen. Die Nutzenbreite wird durch Anfangspot und verfügbare Stacks begrenzt. Gemeinsame Zufallszahlen zwischen Aktionen ändern die einzelnen Stichprobenmittel nicht; Unabhängigkeit zwischen Aktionen wird für die Union-Schranke nicht benötigt.

Diese Intervalle messen **nur den Auswertungsfehler der festgehaltenen Strategie**. Sie messen weder die Entfernung zu GTO noch den Lernfehler noch falsche Range-Annahmen. Auch ein hoher Root-Besuchszähler ersetzt keine Qualitätsprüfung späterer Entscheidungen. Das Resultat hat deshalb immer `gtoNachweis: false`. Der größte Stichproben-EV ist ein experimenteller Modellvergleich.

## Ressourcen und Speicherung

Zentrale Grenzen in REGELN: 100.000 Informationsmengen, 256 Aktionen pro Pfad, maximal 500.000 Episoden, 64–5000 EV-Stichproben pro Aktion und 100–15.000 ms Lernbudget. Aufbau und EV-Auswertung kommen zum Lernbudget hinzu. Speicher-/Zeitgrenzen stoppen das Lernen sichtbar; keine Fortsetzung wird still durch einen Ersatznutzen abgeschnitten. Beim Speicherabbruch bleiben Updates der unvollständigen Episode unberücksichtigt.

Gleicher Seed und gleiche Episodenzahl ergeben bei nicht vorzeitigem Zeitabbruch dieselben Resultate. Zeitabbrüche können je Rechner zu verschiedenen Episodenzahlen führen. Modelle lassen sich als `poker-labor/holdem/1` exportieren. Vor Importübernahme prüft der Worker Karten, Positionen, Beträge, Ranges, Optionen und konsistente Haupt-/Sidepots. Private Hände werden nicht automatisch gespeichert.

## Verifikation und Quellen

- Unabhängige vollständige Enumeration eines Drei-Spieler-Spiels: Erwartete produktive Outcome-Updates entsprechen Vollbaum-CFR auch bei 0/1-Profilen.
- Kuhn-Poker mit 500.000 Episoden gegen alle 64 deterministischen Strategien je Spieler; zusätzlich analytisches Nash-Profil als Kontrolle des unabhängigen Evaluators.
- Regressionen für Blinds, BB-Option, Heads-up, Positionen, mehrere Streets, 100/400/10-BB-Pots, Rake, Odd Chips und Informationsgrenzen.
- Diese Referenzen prüfen den Algorithmus; sie beweisen keine Multiway-NLHE-Konvergenz.

Primärquellen: [Lanctot et al. 2009, MCCFR](https://papers.neurips.cc/paper_files/paper/2009/file/00411460f7c92d2124a67ea0f4cb5f85-Paper.pdf), [Gibson 2013, Mehrspieler-Regret](https://arxiv.org/abs/1305.0034), [Poker TDA 2026](https://www.pokertda.com/view-poker-tda-rules/). OpenSpiels [Outcome-Sampling-Implementierung](https://github.com/google-deepmind/open_spiel/blob/master/open_spiel/python/algorithms/outcome_sampling_mccfr.py) wurde als fachliche Referenz gelesen; Laufzeit und eigener Kern verwenden keine OpenSpiel-Abhängigkeit.
