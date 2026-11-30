# Review und Verifikation

## Erste Vorabversion

Release-Branch `release/0.2.0`: VERSION und Changelog wurden für die erste Veröffentlichung vorbereitet. Der Spielkern bleibt gegenüber dem geprüften Alle-Streets-Stand unverändert. Das Windows-ZIP erhält Startanleitung, Hilfe und synthetische Beispiele.

Der Release-Ablauf wartet nach dem Merge auf den grünen Tests-Lauf exakt dieses Commit-SHAs, prüft den annotierten Tag und lädt das ZIP vor Veröffentlichung vollständig in einen Draft. Vorhandene Tags und veröffentlichte Dateien werden nie verschoben oder ersetzt; eigene unvollständige Drafts können weitergeführt werden. Die 0.x-Veröffentlichung bleibt ausdrücklich eine Vorabversion und wird nicht als Latest-Stable gesetzt.

Alle 81 Fach-/Pakettests sowie Syntax- und reproduzierbare Buildprüfung bestehen lokal. Darunter sind 16 zusätzliche Release-Regressionen: Metadaten, exakter grüner Commit, fehlgeschlagene neuere Prüfungen, Tag-Identität und Ref-Rennen, API-Fehler, Draft-/Upload-Reihenfolge, Wiederholungen und fehlerhafte Uploads. Ein unabhängiger P2 zu einem beim Wiederholen erneut verwendeten fehlerhaften Upload wurde durch eine dauerhaft im Draft gespeicherte ZIP-Identität korrigiert; Zweipass-Regressionsfälle prüfen erneute Ablehnung und neue Identität vor erneutem Upload. Der unabhängige Nachreview hat alle 81 Tests, Syntax-/Buildprüfung und eigene Zweipass-Gegenfälle selbst ausgeführt und keine verbleibenden Befunde gefunden. Merge-Empfehlung: ja, sobald der abschließende CI-Check Tests grün ist. Die tatsächliche erste Veröffentlichung wird erst nach erfolgreichem Release-Workflow als ausgeführt berichtet. Der öffentliche Workflow und die Release-Seite sind der Nachweis der erfolgten Veröffentlichung.

## Aktuelle Erweiterung: alle Setzrunden

Stand: 30.11.2026, Branch `feature/alle-strassen`. VERSION bleibt bis zum Release-PR unverändert. Die Erweiterung enthält einen eigenständigen experimentellen Outcome-Sampling-Lerner für Preflop, Flop, Turn und River; sie behauptet keinen vollständigen NLHE-GTO-Nachweis. Die exakte River-Prüfung bleibt separat.

**Merge-Empfehlung: ja, für die ausdrücklich experimentelle Abdeckung.** Der unabhängige KI-Nachreview hat keine verbleibenden Befunde. Geprüfter Funktionsstand: `6cf6c158a45b50de8d2c23f7bb425951f41ba293`.

[Erfolgreicher CI-Lauf des korrigierten Stands](https://github.com/reinickenico-jpg/Poker-Tool/actions/runs/46422106760):

- **65 Fach-/Pakettests unter Node 22 auf Windows und Linux bestanden**, einschließlich aller neuen Referenz- und Importregressionen.
- **24 Chromium-Abläufe bestanden**: Preflop/Flop/Turn/River, getrennte effektive Stacks, sechs Sitze mit gefoldeten Positionen, Historie vor Hero, Modellimport/-export einschließlich Ablehnung gemeinsamer Kartenkonflikte, Worker-Abbruch und kleine Anzeige; bisherige River-, Equity-, ICM-, Trainings- und Sicherungsabläufe bleiben geprüft.
- Syntaxprüfung und reproduzierbarer HTML-Build erfolgreich; vollständige Enumeration aller **2.598.960 Fünf-Karten-Hände** auf beiden Plattformen bestanden.
- Browserlauf ohne beobachtete Netzwerkanfragen und unbehandelte Browserfehler. Bildschirmabbilder für Preflop, weiteren Street-Einstieg und kleine Anzeige zusätzlich visuell geprüft.
- Build-Pakete, Benchmarks, Browserprotokoll und Bilder sind CI-Artefakte.

Lokal bestehen dieselben 65 Tests, Syntax- und Buildprüfung. Der [erste CI-Lauf](https://github.com/reinickenico-jpg/Poker-Tool/actions/runs/46419270769) hatte zuvor bereits 64 Tests und 24 Browserabläufe bestätigt. Der unabhängige Reviewer führte den damaligen vollständigen Lauf selbst aus und nach der abschließenden Importkorrektur nochmals die 17 betroffenen Fach-/Referenztests sowie die Buildprüfung. Er verglich Frequenzen, EVs, Lernbesuche und untrainierten Anteil mit dem vorherigen Stand: exakt unverändert. Eine eigene neue Windows- oder gerenderte Browserprüfung des Reviewers wird nicht behauptet; der KI-Review ersetzt keine menschliche Abnahme.

Fachliche Absicherung:

- Vollständige unabhängige Drei-Spieler-Enumeration vergleicht erwartete produktive Outcome-Updates mit direktem Vollbaum-CFR, einschließlich Zielstrategien mit Wahrscheinlichkeiten 0 und 1.
- Kuhn-Poker: 500.000 produktive Episoden; unabhängige Enumeration aller 64 deterministischen Strategien je Spieler. Spielwert nahe −1/18 und NashConv unter 0,02. Der unabhängige Evaluator wird zuvor gegen ein analytisches Nash-Profil kontrolliert.
- Aktionsrechte, Live-Blinds, BB-Option, Heads-up-Reihenfolge, kurze Blinds, Ante, alle vier Streets, NFNR und individuelle Stacks sind durch Regressionen abgesichert.
- Beispiel 100/400/10 BB: 30 BB Hauptpot, 180 BB Sidepot, 300 BB Rückgabe; Rake einmalig am Handende.
- Öffentliche Informationen enthalten weder gegnerische Karten noch unbekannte Runoutkarten. Hero wird aus seiner vollständigen Range trainiert; konkrete Hand erst danach abgefragt und bei der EV-Auswertung bedingt.
- Importvalidierung verlangt konsistente Haupt-/Sidepots und lehnt nicht unterstützte Optionen vor Übernahme ab. Worker-Abbruch und Importgenerationen gehören zur Browserprüfung.

Ein unabhängiger KI-Reviewer hat die neuen mathematischen Referenztests selbst ausgeführt. Zusätzlich rekonstruierte er bei 10.000 zufälligen vollständigen Händen mit 2–9 Spielern und 25.116 Streetwechseln die Abrechnung separat aus lebenslangen Nettobeiträgen, ohne weitere Potübertragungsbefunde. Sein P2 zu Heads-up-Odd-Chips wurde behoben: der erste Sitz links vom Button beginnt; eine ungerade Splitpot-Regression prüft [2,3] statt [3,2]. Der gemeldete Importfall mit einem vom pot-Feld abweichenden ersten Pot wird jetzt ausdrücklich abgelehnt. Ein weiterer P3 betraf gegenseitig kollidierende Ranges beziehungsweise eine unmögliche konkrete Hero-Hand: die Importprüfung fordert jetzt vor Feldübernahme einen gültigen Gesamtdeal und einen Hero-bedingten Deal mit separatem Prüfseed; Fach- und Browserregressionen sichern die Ablehnung ab. Der Lern- und EV-Seed bleiben unverändert. Der gezielte Nachreview bestätigte die vollständige Korrektur des P3 ohne neue Befunde. Der Reviewer hat außerdem einen historischen EV-Sonderfall unabhängig geprüft: Fold 0 und Call 20 bei bereits versunkenen früheren Beiträgen.

Lokal gemessener synthetischer Benchmark: Linux/Node 24.22.3/AMD EPYC 9V74, 20.000 Episoden, 512 EV-Proben je Aktion, rund 1,13 s, 13.748 Informationsmengen und 9979 Lernbesuche der konkreten Hand. Rund 14,4 % der späteren EV-Entscheidungen waren dabei untrainiert; das wird angezeigt. Gesamter Benchmark-Maximal-RSS rund 103 MB. Dies sind keine Messungen auf dem HP-Laptop und keine GTO-Qualitätswerte.

Offene Grenzen: Keine vollständige NLHE-Best-Response-Prüfung; der Stichproben-EV misst nur eine festgehaltene Durchschnittsstrategie. Große Spiele können untrainiert bleiben. Größenraster und Ressourcenbudget sind explizit. Einzelantes mit Unterdeckung werden abgelehnt; ICM-/Bounty-Terminalwerte und manuelle HP-/Edge-/Firefox-Abnahme sind weiterhin offen. Der Kuhn-Nachweis beweist keine Multiway-NLHE-Konvergenz.

## Archiv: geprüfter Multiway-River-Grundstand

Stand: 30.11.2026. Anwendungsversion aus VERSION. Geprüfter Quellstand: `2b097f56ed6440434e800ffd9db599986eb87934` auf Branch `feature/multiway-rake`. Kein Release-Tag veröffentlicht.

### Umfang und Status

Der eigene River-Solver wurde auf 2–9 Spieler mit mehreren Bet-/Raisegrößen, All-ins, Sidepots und Rake erweitert. Die Oberfläche verwendet vollständige private Kartenfälle. Größe und Anzahl der Fälle unterliegen ausgewiesenen Ressourcenlimits. Frühere Setzrunden und ICM-Terminalwerte sind weiterhin nicht enthalten.

**Merge-Empfehlung: ja, für die dokumentierte River-Abdeckung.** Der unabhängige KI-Nachreview hat keine offenen fachlichen Befunde. Der abschließende CI-Check **Tests** ist grün.

### Tatsächlich ausgeführte Prüfungen

[GitHub-Actions-Lauf des geprüften Quellstands](https://github.com/reinickenico-jpg/Poker-Tool/actions/runs/46413495858):

- **48 Fach- und Pakettests** unter Node 22 auf Windows und Linux: 48 bestanden, 0 fehlgeschlagen.
- Syntaxprüfung und reproduzierbarer HTML-Build erfolgreich; CRLF-/LF-Quellen erzeugen dasselbe Paket.
- Vollständige Enumeration aller **2.598.960 Fünf-Karten-Hände** auf beiden Plattformen; alle Kategorien entsprechen den kombinatorischen Sollzahlen. Sieben-Karten-Werte sind zusätzlich gegen die beste Fünfer-Auswahl abgesichert.
- **19 Chromium-Bedienprüfungen** bestanden. Zusätzlich zum Grundstand: mehrere Aktionsgrößen, Rake und drei Spieler-EVs, vollständiger River-Modellimport/-export, Ablehnung nicht darstellbarer Modelloptionen, beliebige legale Historienbeträge, fehlerhafte Historie und Abrechnung mit neun bereits all-in befindlichen Spielern.
- Der Browserlauf beobachtete keine Netzwerkanfragen und keine unbehandelten Browserfehler. Bildschirmabbild der Mehrspieler-Ergebnisse zusätzlich visuell geprüft.
- Worker-Abbruch, Trainingsstatistik, Sicherung, ICM-Profile, Navigation und kleine dunkle Anzeige bleiben geprüft.
- Build-Pakete, Benchmarks, Browserprotokoll und Screenshots liegen als CI-Artefakte vor.

Lokal wurden Syntaxprüfung, alle 48 Fach-/Pakettests, reproduzierbare Buildprüfung und Benchmarks ebenfalls erfolgreich ausgeführt. Der unabhängige Reviewer führte die 22 Mehrspieler-Tests sowie nach der Plattformkorrektur alle 5 Pakettests und die Buildprüfung selbst aus. Eine eigene gerenderte Browserprüfung des Reviewers wurde nicht behauptet. Ein KI-Review ersetzt keine menschliche fachliche Abnahme.

### Fachliche Referenzen und unabhängiger Review

- Setzlogik: reguläre Mindestbets, Minimum-Raises, kurze All-ins und spielerbezogene Wiedereröffnung, auch durch kumulierte kurze Raises.
- Potlogik: Haupt- und Sidepots, gefoldete Beiträge, Rückgabe ungerufener Einsätze und Odd Chips.
- Rake: exakte ganzzahlige Rundung, globales Cap pro Hand, Hauptpot zuerst oder proportionale Verteilung; keine Abzüge auf zurückgegebene Chips.
- CFR: generisches Zweispieler-Referenzspiel gegen den bisherigen geprüften Ein-Bet-Kern; EV und Ausnutzbarkeit stimmen innerhalb 1e-6 überein.
- Best Response: drei einzelne Gegenstrategien unabhängig durch vollständige Enumeration von jeweils 256 deterministischen Strategien in einem gewichteten Drei-Spieler-Spiel mit Blockern und Rake überprüft. Die Referenz berechnet Auszahlungen selbst.
- Erhaltung der EV-Masse inklusive erwarteten Rakes; historisch bereits investierte Beträge gelten am Analyse-Einstieg als versunken.
- Numerik: sehr kleine gemeinsame Range-Gewichte werden im Log-Raum normalisiert.

Ein separater KI-Review-Agent hat Setzlogik, Auszahlung und Best-Response-Algorithmus unabhängig geprüft und eigene Referenzrechnungen ausgeführt. Sein Befund zu physisch unmöglichen, sich überkreuzenden Anfangspots wurde behoben: Berechtigungsmengen müssen geschachtelt sein und ein Hauptpot muss alle zu Beginn lebenden Spieler enthalten. Eine Regression deckt beide Fälle ab. Der unabhängige Nachreview fand keine verbleibenden fachlichen Merge-Blocker und empfiehlt den Merge vorbehaltlich erfolgreicher Gesamt- und Browserprüfungen. Alle 22 Tests des Mehrspieler-Moduls hat der Reviewer selbst ausgeführt; eine eigene gerenderte Browserprüfung hat er nicht durchgeführt.

Die erste CI-Runde fand eine Plattformabweichung im HTML-Build durch gemischte Windows-Zeilenenden. Kanonische LF-Zeilenenden in Git und Normalisierung im Paketbauer beheben sie; ein CRLF/LF-Vergleich sichert dies ab. Eine falsche Browser-Testannahme zur bewussten Ergebnisinvalidierung bei Datei-Auswahl wurde korrigiert. Der erneute Lauf bestätigt die Korrekturen unter Windows, Linux und Chromium. Der gezielte unabhängige Nachreview der Korrekturen fand ebenfalls keine neuen Befunde.

### Datenintegrität und Betrieb

- Mathematische Module ohne Oberfläche, Speicher und Netzwerkzugriffe.
- Abbrechbarer Worker und Auftrags-/Importgenerationen verhindern veraltete Ergebnisse.
- Der River-Import erhält die Modellparameter; in der Oberfläche nicht darstellbare Optionen werden vor Änderungen abgelehnt.
- Exakte Kartenverteilung in der Oberfläche; kein stiller Wechsel auf eine Szenarienstichprobe.
- Größen- und Speicherüberschreitungen liefern Fehler statt abgeschnittener Spielbäume.
- HTML-Ausgaben verwenden Textknoten; private Hände, Screenshots und Zugangsdaten wurden nicht ins Repository aufgenommen.
- VERSION bleibt einzige Versionsquelle. Der neue Funktionsumfang wird erst in einem Release-PR versioniert.

### Leistungsprüfung und Grenzen

Lokaler Entwicklungsrechner: Linux, Node 24.22.3, AMD EPYC 9V74. Das kleine synthetische Drei-Spieler-Beispiel mit 106 Spielbaumknoten, zwei Größen, Raises und Rake benötigte für 100.000 Iterationen einschließlich Prüfung rund 0,57 Sekunden; die größte einseitige Verbesserung betrug rund 0,228 % des Pots. Das Standardziel von 0,2 % wurde dabei nicht erreicht und wird entsprechend als offen angezeigt. Die gesamte Benchmark-Ausführung lag bei rund 59 MB maximalem RSS.

Diese Werte sind keine Messung auf dem HP-Laptop. Das Lernzeitbudget begrenzt die Iterationsphase; Aufbau und Gegenstrategieprüfung kommen hinzu. Für Multiway und variablen Rake gibt es keine allgemeine CFR-Konvergenzgarantie. Die gemessene einseitige Verbesserung gilt nur innerhalb des vollständigen angegebenen Karten- und Größenmodells.

Die Kern-API enthält ein ausdrücklich als experimentell markiertes Szenariensampling. Diese endliche Stichprobe kann künstliche Korrelationen privater Karten erzeugen; die Oberfläche bietet sie daher nicht an und akzeptiert solche Modelle nicht beim Import.

Eine manuelle Abnahme auf dem Nutzer-Laptop, Edge und Firefox sowie eine tatsächliche Release-Veröffentlichung sind offen. Jackpot-/Promo-Abzüge und Bounty-/Turnierstrategien sind nicht enthalten. Der separate ICM-Rechner unterstützt vollständige Felder mit 2–12 Spielern.

### Bereits abgesicherter Grundstand

Der vorangegangene Stand wurde im [GitHub-Actions-Lauf](https://github.com/reinickenico-jpg/Poker-Tool/actions/runs/46363722347) unter Windows und Linux mit 25 Fach-/Pakettests, vollständiger Enumeration aller 2.598.960 Fünf-Karten-Hände und 14 Chromium-Abläufen geprüft. Frühere Befunde zu Vierling-Kickern, Zehner-Normalisierung in Range-Gewichten, Hoeffding-Intervallen, ICM-Unterlauf und gültigen blockierten Handpaaren bleiben durch Regressionen abgesichert.
