# Erweiterter mathematischer River-Kern

## Abdeckung und Eingaben

src/spiel.mjs entwickelt das River-Spiel für 2–9 Spieler. Fünf Boardkarten, gewichtete private Ranges, variable Reststacks, bestehende Pots, diskrete Bet-/Raisegrößen und Rake bilden das Modell. Alle Chips werden intern ganzzahlig dargestellt. Die erlaubte Chipeinheit ist ausdrücklich Teil der Eingabe.

Die Spieler stehen im Uhrzeigersinn ab dem ersten Sitz links vom Button. Stack 0 bedeutet vor dem River all-in. Bereits bestehende Sidepots benötigen geschachtelte Berechtigungsmengen. Alle nicht all-in befindlichen Spieler müssen an allen bestehenden Pots beteiligt sein.

Eine feste River-Historie kann legale Beträge außerhalb des Zukunftsrasters enthalten. Die Startbeträge liegen vor dieser Historie; Ranges sind als auf den Analyse-Einstieg bedingte Annahmen einzugeben.

## Setzlogik und Potabrechnung

Ein Spieler kann nur bei offenem Einsatz folden oder callen. Eine Erhöhung setzt eigenes Raise-Recht und einen anderen noch zahlungsfähigen Gegner voraus. Die Mindest-Raisegröße bleibt bei kurzen All-ins unverändert. Für die Wiedereröffnung wird pro Spieler die aktuelle Gesamthöhe mit der Höhe seiner letzten eigenen Aktion verglichen. Auch ein vorheriger Check wird berücksichtigt.

Es gibt keine strategische Raise-Obergrenze. Ressourcenüberschreitungen brechen den vollständigen Baumaufbau ab, statt Aktionen oder Fortsetzungen still zu entfernen.

Terminale River-Beiträge werden in Stufen zerlegt. Einzelne nicht gedeckte Anteile werden zurückgegeben. Andere Beiträge bilden Pots; gefoldete Spieler zahlen weiter mit, sind aber nicht gewinnberechtigt. Gleiche Berechtigungen werden zusammengeführt.

Rake wird einmal auf die Summe gerufener Potbeträge angewandt. Prozentrechnung, Rundung und proportionale Verteilung verwenden ganzzahlige beziehungsweise BigInt-Rechnung. Cap, Rundung und Verteilung auf die Pots sind explizite Parameter. Restchips beim Split werden in der angegebenen Reihenfolge verteilt.

## Nutzenkonvention

Für Spieler i gilt am Analyse-Einstieg:

U_i = Auszahlung_i einschließlich Rückgaben − terminaler River-Beitrag_i + River-Beitrag_i am Einstieg.

Frühere Beiträge sind versunken. Die Summe der Root-EVs ist daher Einstiegspot vor Rake minus erwarteter Rake.

Für die später angezeigten Aktions-EVs wird der seit dem Einstieg bereits investierte Betrag dieses Spielers wieder addiert. Damit ist die Vergleichsbasis der jeweils angezeigte Entscheidungspunkt, und Fold hat EV 0.

## Eigenes Chance-Sampling-CFR

Der öffentliche Spielbaum wird einmal vollständig für das Größenraster aufgebaut. Informationsmengen bestehen aus öffentlicher Historie und eigener privater Hand; fremde Karten fließen nicht in die Wahl der Strategie ein.

Bei Chance-Sampling zieht jede Iteration einen gültigen privaten Fall aus der Modellverteilung. Der Ziehung wird Gewicht 1 gegeben: Die Chance-Wahrscheinlichkeit ist bereits durch die Ziehung enthalten. Gegenspieler-Erreichung gewichtet Regrets; eigene Erreichung gewichtet die Durchschnittsstrategie.

Innerhalb jeder Iteration bleibt die Strategie einer Informationsmenge eingefroren. Das verhindert Änderungen während eines vollständigen Chance-Durchlaufs. Ein zusätzlicher API-Modus enumeriert alle Chance-Fälle pro Iteration und wird für Referenztests benutzt.

Vollständige und sampled CFR-Ergebnisse sind bei gleicher Iterationszahl unterschiedliche Näherungen. Die Auswahl wird nicht mit einer pauschalen GTO-Qualitätszusage gleichgesetzt.

## Exakte einseitige Best Responses

Nach dem Lernen wird die Durchschnittsstrategie festgehalten.

Für jeden Zielspieler:
1. Chance-Wahrscheinlichkeit und gegnerische Erreichung werden nach vorne propagiert; eigene Erreichung wird ausgeschlossen.
2. Werte werden rückwärts ausgewertet.
3. An gegnerischen Knoten bleibt deren Strategie fest.
4. Am eigenen Knoten werden Aktionswerte erst über unbekannte gegnerische Hände mit derselben eigenen Hand aggregiert, dann maximiert.

Damit werden keine hellsichtigen Gegenspieler und keine gemeinsam optimierende Gegnerkoalition modelliert.

Delta_i = BR_i − V_i.
NashConv = Summe der nichtnegativen Delta_i.
Das Oberflächenziel ist max_i Delta_i geteilt durch den Einstiegspot.

Die klassische halbe NashConv wird nur für Heads-up ohne Rake als Ausnutzbarkeit ausgewiesen. Multiway und variabler Rake verwenden die einzelnen Verbesserungen. Eine allgemeine CFR-Konvergenzgarantie wird nicht behauptet.

Ein unabhängiger Review hat die Messung gegen je 256 deterministische Strategien dreier Spieler in einem gewichteten Spiel mit Blockern und Rake geprüft; diese Enumeration ist jetzt eine dauerhafte Regression.

## Chance-Verteilung und numerische Stabilität

Gültige gemeinsame private Fälle werden mit Kartenmasken ermittelt. Gewichte werden im Log-Raum relativ zum größten gültigen gemeinsamen Gewicht normalisiert. Blocker können dadurch auch extrem kleine, aber einzig gültige Kombinationen übrig lassen.

Die Oberfläche benutzt ausschließlich die vollständige private Verteilung. Große Range-Produkte und zu große Arbeitsmengen werden mit verständlichem Fehler abgelehnt.

Die reine Entwickler-API enthält zusätzlich ein ausdrücklich ausgewähltes experimentelles Szenarienmodell. Dessen Qualitätswerte gelten nur für seine Szenarien. Insbesondere können kleine gemeinsame Stichproben künstliche Kartenkorrelationen erzeugen; sie sind kein Nachweis für GTO im ursprünglichen Spiel. Dieser Modus wird in der Benutzeroberfläche nicht angeboten.

## Ressourcen und Darstellung

Zentrale Limits stehen in REGELN:
- 12.000 öffentliche Knoten.
- 256 Aktionen Tiefe als technisches Abbruchlimit.
- 50.000 Range-Größenprodukt für volle private Enumeration.
- 4096 private Fälle, zusätzlich durch das gemeinsame Zellenbudget begrenzt.
- 6.000.000 Arbeitszellen und 120.000 Informationsmengen.
- 128 angezeigte Entscheidungspunkte, nach Nähe zum Einstieg priorisiert.

Die Anzeigegrenze beschneidet weder Training des Solvers noch Qualitätsmessung; das nutzerseitige Quiz verwendet die angezeigten Entscheidungen. Noch nicht trainierte private Hände und unerreichbare Situationen sind gekennzeichnet.

Das Zeitbudget begrenzt die Lernschleife. Aufbau und exakte Qualitätsmessung gehören zur separat gemessenen Gesamtzeit.

## Referenzkern und übrige Berechnungen

src/kern.mjs enthält weiterhin die zuvor geprüfte One-Bet-Heads-up-Implementierung. Ein Regressionstest bestätigt die Übereinstimmung von EV und Ausnutzbarkeit des generischen Full-Enumeration-CFR im identischen Referenzspiel.

Kartenbewertung, Equity und ICM bleiben eigenständige Berechnungen. Die vollständige Fünf-Karten-Prüfung enumeriert 2.598.960 Hände. Monte-Carlo-Equity nutzt das konservative Hoeffding-Intervall für [0,1]-Potanteile. ICM bewertet 2–12 Spieler nach Malmuth-Harville, ohne Bounty- oder Skill-Modell.

## Offene Abdeckung

Der hier beschriebene Referenzsolver startet auf dem River. Der neue Bereich [Alle Setzrunden](ALLE_STREETS.md) enthält zusätzlich einen experimentellen Online-Outcome-Sampling-Lerner für Preflop, Flop und Turn einschließlich aller späteren Streets, ohne vollständigen NLHE-Best-Response-Nachweis. ICM-/Bounty-Terminalwerte fehlen weiterhin. Ein diskretes Zukunftsraster ist kein vollständig ausgeschöpftes No-Limit-Größenkontinuum. Jackpot- und Promo-Abzüge sind nicht Teil des Rake-Modells.

## Primärquellen

- [Poker TDA 2026 v1.1](https://www.pokertda.com/view-poker-tda-rules/), insbesondere Mindest-Raise und Wiedereröffnung.
- [Offizielle TDA-Erläuterung kurzer Öffnungs-All-ins](https://www.pokertda.com/forum/index.php?topic=279.0).
- Zinkevich et al.: [Regret Minimization in Games with Incomplete Information](https://poker.cs.ualberta.ca/publications/NIPS07-cfr.pdf).
- Gibson: [Regret Minimization in Non-Zero-Sum Games](https://arxiv.org/abs/1305.0034).
- [Stanford: Hoeffding-Schranken](https://ai.stanford.edu/~gwthomas/notes/concentration.html).
- [ICMIZER: Basic ICM Calculator](https://support.icmpoker.com/en/articles/3699959-basic-icm-calculator).
