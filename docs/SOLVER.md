# Mathematischer Kern

## River-Spiel

Zwei gewichtete private Ranges, fünf gemeinsame Karten, bestehender Pot P und feste Bet B. Gegenseitige Kartenkonflikte werden entfernt. Für gültige private Handpaare gilt die Chance-Verteilung proportional zum Produkt der Range-Gewichte, anschließend gemeinsam normalisiert. Zur numerischen Stabilität werden gültige gemeinsame Gewichte im Log-Raum gebildet und relativ zum größten gültigen gemeinsamen Log-Gewicht normalisiert. Das erhält auch sehr kleine, durch Blocker bedingte Handpaare. Monte-Carlo skaliert jede einzelne Range vor der Zufallsziehung relativ zu ihrem größten Gewicht.

Vier Informationsmengen pro zugehöriger privater Hand:
1. OOP am Anfang: Check / Bet.
2. IP nach Check: Check / Bet.
3. IP gegen Bet: Fold / Call.
4. OOP nach Check / Bet: Fold / Call.

Keine Raises, keine weiteren Karten, keine Rake und keine Turnierauszahlungen. Der Reststack begrenzt die zulässige Bet; weitere Stackhöhe verändert diesen Spielbaum nicht.

## Eigene CFR-Implementierung

In jedem Durchlauf wird zunächst das aktuelle Regret-Matching-Profil vollständig eingefroren. Alle gültigen privaten Handpaare und der gesamte kleine Spielbaum werden traversiert. Regret-Updates verwenden Chance- und gegnerische Erreichungswahrscheinlichkeiten; eigene Erreichung wird dabei ausgeschlossen.

Die Durchschnittsstrategie wird mit der eigenen Erreichungswahrscheinlichkeit gewichtet. Besonders die zweite OOP-Entscheidung benötigt den eigenen vorherigen Check-Anteil. Aktualisierung und Mittelung verwenden dasselbe eingefrorene Profil.

Das Verfahren wurde eigenständig implementiert. Es wird kein fremder Solver aufgerufen.

## Nutzen und EV-Konvention

Intern wird ein symmetrischer Nullsummen-Nutzen verwendet:
- Showdown ohne Bet: Vorzeichen des Handvergleichs mal P/2.
- Bet/Call: Vorzeichen mal (P/2 + B).
- Bet/Fold: Gewinner +P/2, Verlierer −P/2.
- Geteilter Pot im Heads-up: Nutzen 0.

Die Oberfläche addiert P/2. Dadurch ist der EV relativ zum Aufgeben des vorhandenen Pots angegeben. Fold hat EV 0; schon zuvor investierte Beträge sind versunken. Die Summe beider Root-EVs ist P.

Aktions-EVs an späteren Informationsmengen werden nach gegnerischer Erreichung und den gültigen privaten Handpaaren gewichtet. Unerreichbare Mengen haben EV null als technischen Fehlwert und werden als „—“ angezeigt, nicht als Zahlenwert 0.

## Exakte Best Response im Modell

Der optimale Gegenspieler darf seine Entscheidung nur von eigener Hand und öffentlicher Historie abhängig machen. Deshalb erfolgt jede Maximierung erst **nach** der gewichteten Summation über unbekannte gegnerische Hände.

Die OOP-Best-Response optimiert rückwärts seine Antwort auf eine IP-Bet und anschließend die erste Entscheidung. IP optimiert seine beiden durch OOPs öffentliche Aktion getrennten Informationsmengen.

Mit den in der Oberfläche verwendeten EVs:

Ausnutzbarkeit = (BR_OOP + BR_IP − P) / 2.

Das ist die mittlere Verbesserung beider optimalen Gegenstrategien. Sie wird exakt im kleinen Modell berechnet und als Anteil von P angezeigt. Sie ist keine Aussage über das vollständige No-Limit-Spiel.

Die Tests vergleichen Best Responses unabhängig mit der vollständigen Enumeration deterministischer Strategien in einer kleinen Range-Situation mit Gewichten und Kartenkonflikten.

## Kartenbewertung und Equity

Eigenständige Bewertung von fünf bis sieben Karten: Straight Flush, Vierling, Full House, Flush, Straße, Drilling, zwei Paare, ein Paar, High Card; nur relevante Kicker zählen. Asse werden auch für die niedrigste Straße verwendet.

Die vollständige Fünf-Karten-Prüfung enumeriert alle 2.598.960 Hände. Weitere Tests vergleichen Sieben-Karten-Werte gegen die beste der 21 Fünfer-Auswahlen.

River-Equity wird bei einem Range-Größenprodukt bis 100.000 exakt berechnet. Sonst erfolgt Monte-Carlo. Gegnerranges werden unabhängig gezogen und die gesamte Ziehung bei Kartenkonflikten verworfen. Damit entsteht die gemeinsame Produktverteilung, bedingt auf konsistente Karten. Zukünftige Boardkarten werden ohne Zurücklegen gezogen. Bei zu vielen zurückgewiesenen Ziehungen bricht die Simulation mit verständlicher Meldung ab; extrem konfliktlastige Ranges benötigen gegebenenfalls eine engere Modellierung. Mehrere Sieger teilen den Pot gleichmäßig.

Das Monte-Carlo-Intervall nutzt die Hoeffding-Schranke für unabhängige Potanteile in [0,1]. Bei alpha = 0,05 ist der Radius sqrt(log(2/alpha)/(2*n)); das Intervall wird auf [0,1] begrenzt. Es ist konservativ, unterstützt Multiway-Splits und kollabiert bei null beobachteter Varianz nicht zu einem einzelnen Wert. Die Aussage setzt die im Monte-Carlo-Modell angenommene unabhängige Stichprobe voraus; Range- und Modellfehler sind nicht enthalten.

## ICM

Exakte Malmuth-Harville-Bewertung durch dynamische Programmierung über Teilmengen bereits vergebener Plätze. Die Wahrscheinlichkeit des nächsten Platzes ist der Stack geteilt durch die Summe verbleibender Stacks.

Maximal zwölf Spieler, vollständige positive Stacks, absteigende Auszahlungen. Kein Bounty- oder Skill-Modell. Der verbleibende Stacktotal wird direkt summiert, um Auslöschung bei stark unterschiedlichen Stackgrößen zu vermeiden. Zuerst wird das Stackverhältnis berechnet und danach die Zustandswahrscheinlichkeit multipliziert; so unterläuft das Zwischenprodukt gleich kleiner subnormaler Stacks nicht.

## Grenzen und nächste fachliche Schritte

- Frühere Setzrunden benötigen Chance-Knoten, deutlich größere Spielbäume und zusätzliche Validierung.
- Weitere Betgrößen und Raises benötigen eine erweiterte Best-Response-Prüfung.
- Rake und Turnierauszahlungen verändern das Nutzenmodell; die bisherige Nullsummen-Qualitätsaussage darf dabei nicht pauschal übernommen werden.
- Multiway-Konvergenz und Qualitätsmetriken sind separat zu untersuchen.
- Range-Annahmen sind Modelleingaben; der Solver rekonstruiert keine versteckten Gegnerkarten.
- Laufzeiten dieser Entwicklung sind nicht auf dem Laptop des Nutzers gemessen.

## Primärquellen

- Zinkevich, Johanson, Bowling, Piccione: [Regret Minimization in Games with Incomplete Information](https://poker.cs.ualberta.ca/publications/NIPS07-cfr.pdf).
- [Stanford: Concentration Inequalities, Hoeffding](https://ai.stanford.edu/~gwthomas/notes/concentration.html).
- [ICMIZER: Basic ICM Calculator](https://support.icmpoker.com/en/articles/3699959-basic-icm-calculator).

Die Implementierung und Tests stammen aus diesem Projekt. Quellen erläutern die zugrunde liegenden Verfahren.
