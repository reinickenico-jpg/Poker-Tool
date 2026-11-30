# Review und Verifikation

Stand: 30.11.2026. Anwendungsversion aus VERSION. Geprüfter Quellstand: `2b097f56ed6440434e800ffd9db599986eb87934` auf Branch `feature/multiway-rake`. Kein Release-Tag veröffentlicht.

## Umfang und Status

Der eigene River-Solver wurde auf 2–9 Spieler mit mehreren Bet-/Raisegrößen, All-ins, Sidepots und Rake erweitert. Die Oberfläche verwendet vollständige private Kartenfälle. Größe und Anzahl der Fälle unterliegen ausgewiesenen Ressourcenlimits. Frühere Setzrunden und ICM-Terminalwerte sind weiterhin nicht enthalten.

**Merge-Empfehlung: ja, für die dokumentierte River-Abdeckung.** Der unabhängige KI-Nachreview hat keine offenen fachlichen Befunde. Der abschließende CI-Check **Tests** ist grün.

## Tatsächlich ausgeführte Prüfungen

[GitHub-Actions-Lauf des geprüften Quellstands](https://github.com/reinickenico-jpg/Poker-Tool/actions/runs/46413495858):

- **48 Fach- und Pakettests** unter Node 22 auf Windows und Linux: 48 bestanden, 0 fehlgeschlagen.
- Syntaxprüfung und reproduzierbarer HTML-Build erfolgreich; CRLF-/LF-Quellen erzeugen dasselbe Paket.
- Vollständige Enumeration aller **2.598.960 Fünf-Karten-Hände** auf beiden Plattformen; alle Kategorien entsprechen den kombinatorischen Sollzahlen. Sieben-Karten-Werte sind zusätzlich gegen die beste Fünfer-Auswahl abgesichert.
- **19 Chromium-Bedienprüfungen** bestanden. Zusätzlich zum Grundstand: mehrere Aktionsgrößen, Rake und drei Spieler-EVs, vollständiger River-Modellimport/-export, Ablehnung nicht darstellbarer Modelloptionen, beliebige legale Historienbeträge, fehlerhafte Historie und Abrechnung mit neun bereits all-in befindlichen Spielern.
- Der Browserlauf beobachtete keine Netzwerkanfragen und keine unbehandelten Browserfehler. Bildschirmabbild der Mehrspieler-Ergebnisse zusätzlich visuell geprüft.
- Worker-Abbruch, Trainingsstatistik, Sicherung, ICM-Profile, Navigation und kleine dunkle Anzeige bleiben geprüft.
- Build-Pakete, Benchmarks, Browserprotokoll und Screenshots liegen als CI-Artefakte vor.

Lokal wurden Syntaxprüfung, alle 48 Fach-/Pakettests, reproduzierbare Buildprüfung und Benchmarks ebenfalls erfolgreich ausgeführt. Der unabhängige Reviewer führte die 22 Mehrspieler-Tests sowie nach der Plattformkorrektur alle 5 Pakettests und die Buildprüfung selbst aus. Eine eigene gerenderte Browserprüfung des Reviewers wurde nicht behauptet. Ein KI-Review ersetzt keine menschliche fachliche Abnahme.

## Fachliche Referenzen und unabhängiger Review

- Setzlogik: reguläre Mindestbets, Minimum-Raises, kurze All-ins und spielerbezogene Wiedereröffnung, auch durch kumulierte kurze Raises.
- Potlogik: Haupt- und Sidepots, gefoldete Beiträge, Rückgabe ungerufener Einsätze und Odd Chips.
- Rake: exakte ganzzahlige Rundung, globales Cap pro Hand, Hauptpot zuerst oder proportionale Verteilung; keine Abzüge auf zurückgegebene Chips.
- CFR: generisches Zweispieler-Referenzspiel gegen den bisherigen geprüften Ein-Bet-Kern; EV und Ausnutzbarkeit stimmen innerhalb 1e-6 überein.
- Best Response: drei einzelne Gegenstrategien unabhängig durch vollständige Enumeration von jeweils 256 deterministischen Strategien in einem gewichteten Drei-Spieler-Spiel mit Blockern und Rake überprüft. Die Referenz berechnet Auszahlungen selbst.
- Erhaltung der EV-Masse inklusive erwarteten Rakes; historisch bereits investierte Beträge gelten am Analyse-Einstieg als versunken.
- Numerik: sehr kleine gemeinsame Range-Gewichte werden im Log-Raum normalisiert.

Ein separater KI-Review-Agent hat Setzlogik, Auszahlung und Best-Response-Algorithmus unabhängig geprüft und eigene Referenzrechnungen ausgeführt. Sein Befund zu physisch unmöglichen, sich überkreuzenden Anfangspots wurde behoben: Berechtigungsmengen müssen geschachtelt sein und ein Hauptpot muss alle zu Beginn lebenden Spieler enthalten. Eine Regression deckt beide Fälle ab. Der unabhängige Nachreview fand keine verbleibenden fachlichen Merge-Blocker und empfiehlt den Merge vorbehaltlich erfolgreicher Gesamt- und Browserprüfungen. Alle 22 Tests des Mehrspieler-Moduls hat der Reviewer selbst ausgeführt; eine eigene gerenderte Browserprüfung hat er nicht durchgeführt.

Die erste CI-Runde fand eine Plattformabweichung im HTML-Build durch gemischte Windows-Zeilenenden. Kanonische LF-Zeilenenden in Git und Normalisierung im Paketbauer beheben sie; ein CRLF/LF-Vergleich sichert dies ab. Eine falsche Browser-Testannahme zur bewussten Ergebnisinvalidierung bei Datei-Auswahl wurde korrigiert. Der erneute Lauf bestätigt die Korrekturen unter Windows, Linux und Chromium. Der gezielte unabhängige Nachreview der Korrekturen fand ebenfalls keine neuen Befunde.

## Datenintegrität und Betrieb

- Mathematische Module ohne Oberfläche, Speicher und Netzwerkzugriffe.
- Abbrechbarer Worker und Auftrags-/Importgenerationen verhindern veraltete Ergebnisse.
- Der River-Import erhält die Modellparameter; in der Oberfläche nicht darstellbare Optionen werden vor Änderungen abgelehnt.
- Exakte Kartenverteilung in der Oberfläche; kein stiller Wechsel auf eine Szenarienstichprobe.
- Größen- und Speicherüberschreitungen liefern Fehler statt abgeschnittener Spielbäume.
- HTML-Ausgaben verwenden Textknoten; private Hände, Screenshots und Zugangsdaten wurden nicht ins Repository aufgenommen.
- VERSION bleibt einzige Versionsquelle. Der neue Funktionsumfang wird erst in einem Release-PR versioniert.

## Leistungsprüfung und Grenzen

Lokaler Entwicklungsrechner: Linux, Node 24.22.3, AMD EPYC 9V74. Das kleine synthetische Drei-Spieler-Beispiel mit 106 Spielbaumknoten, zwei Größen, Raises und Rake benötigte für 100.000 Iterationen einschließlich Prüfung rund 0,57 Sekunden; die größte einseitige Verbesserung betrug rund 0,228 % des Pots. Das Standardziel von 0,2 % wurde dabei nicht erreicht und wird entsprechend als offen angezeigt. Die gesamte Benchmark-Ausführung lag bei rund 59 MB maximalem RSS.

Diese Werte sind keine Messung auf dem HP-Laptop. Das Lernzeitbudget begrenzt die Iterationsphase; Aufbau und Gegenstrategieprüfung kommen hinzu. Für Multiway und variablen Rake gibt es keine allgemeine CFR-Konvergenzgarantie. Die gemessene einseitige Verbesserung gilt nur innerhalb des vollständigen angegebenen Karten- und Größenmodells.

Die Kern-API enthält ein ausdrücklich als experimentell markiertes Szenariensampling. Diese endliche Stichprobe kann künstliche Korrelationen privater Karten erzeugen; die Oberfläche bietet sie daher nicht an und akzeptiert solche Modelle nicht beim Import.

Eine manuelle Abnahme auf dem Nutzer-Laptop, Edge und Firefox sowie eine tatsächliche Release-Veröffentlichung sind offen. Jackpot-/Promo-Abzüge und Bounty-/Turnierstrategien sind nicht enthalten. Der separate ICM-Rechner unterstützt vollständige Felder mit 2–12 Spielern.

## Bereits abgesicherter Grundstand

Der vorangegangene Stand wurde im [GitHub-Actions-Lauf](https://github.com/reinickenico-jpg/Poker-Tool/actions/runs/46363722347) unter Windows und Linux mit 25 Fach-/Pakettests, vollständiger Enumeration aller 2.598.960 Fünf-Karten-Hände und 14 Chromium-Abläufen geprüft. Frühere Befunde zu Vierling-Kickern, Zehner-Normalisierung in Range-Gewichten, Hoeffding-Intervallen, ICM-Unterlauf und gültigen blockierten Handpaaren bleiben durch Regressionen abgesichert.
