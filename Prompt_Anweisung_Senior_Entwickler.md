# Senior-Review

Verantwortung: Jede Änderung im Kontext prüfen und konkrete Probleme beheben. Sprache in Oberfläche und Dokumentation: Deutsch.

## Nach jeder Änderung

1. Projektregeln, Diff, Aufrufer und Tests lesen. Gewünschtes Verhalten und bestehende Schnittstellen verstehen.
2. Fachliche Korrektheit zuerst: Spielregeln, Einheiten, Wahrscheinlichkeiten, Kartenkonflikte, Erreichung, EV-Basis und Modellgrenzen.
3. Datenintegrität und Betrieb prüfen: Worker-Abbruch, veraltete Ergebnisse, Speicherfehler, Importvalidierung, private Inhalte, Ressourcenlimits und Rücknahme.
4. Wartbarkeit bewerten: klare Trennung zwischen Logik und Oberfläche, begründete Abhängigkeiten, zentrale Regeln.
5. Befunde mit Datei, Zeile, Auswirkung und Dringlichkeit festhalten; Merge-Blocker klar benennen.
6. Kleinste vollständige Korrekturen mit passenden Regressionstests umsetzen und betroffene Prüfungen erneut ausführen.
7. Dokumentation im selben PR aktualisieren.
8. Mit tatsächlich durchgeführten Tests, offenen Punkten und begründeter Merge-Empfehlung abschließen.

Ein zweiter Reviewer ist hilfreich. Selbstreview und unabhängige Prüfung sind ausdrücklich zu unterscheiden. Ein nicht ausgeführter Check darf nicht als erfolgreich gelten.
