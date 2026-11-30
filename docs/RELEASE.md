# Vorabversion veröffentlichen

1. Release-Branch von main anlegen, z.B. release/0.2.0.
2. VERSION und den datierten Changelog-Abschnitt pflegen. VERSION ist die einzige Versionsquelle der Anwendung und der Paketnamen.
3. npm run build, npm run check, npm test und npm run build:check ausführen. Der unabhängige Nachreview und die CI-Prüfungen gehören in denselben Release-PR.
4. Release-PR bei grünem Check Tests per Merge-Commit nach main übernehmen.
5. Die Änderung an VERSION startet den Release-Workflow automatisch. Er baut und prüft das Windows-Paket und wartet zusätzlich auf den vollständigen grünen Tests-Push-Lauf exakt des Release-Merge-Commits.
6. Erst danach erzeugt er den annotierten Tag und die Vorabversion. Nach vollständigem ZIP-Upload wird der Draft veröffentlicht. Es gibt keine Latest-Stable-Umschaltung.
7. Auf GitHub Releases das Windows-ZIP herunterladen, entpacken und Poker-Labor.html öffnen. START_HIER.txt und HILFE.md sind enthalten.

Globale Concurrency mit queue:max verhindert parallele Veröffentlichung und erhält wartende Runs. Vom GITHUB_TOKEN erzeugte Tags starten keinen weiteren Push-Workflow; die Veröffentlichung erfolgt deshalb im selben Lauf. Vorhandene annotierte Tags werden nur mit passender Version und identischem Commit wiederverwendet. Leichtgewichtige oder verschobene Tags werden abgelehnt, nie korrigierend überschrieben.

Wiederholungen finden eigene Drafts auch über die authentifizierte Release-Liste und setzen sie fort. Vor dem Upload stehen Dateiname, Größe und SHA256 dauerhaft im Draft. Jedes vorhandene Asset wird gegen diese gespeicherte Identität geprüft; ein zuvor abgelehnter Upload kann dadurch auch beim Wiederholen nicht veröffentlicht werden. Bereits vollständige geprüfte Uploads bleiben erhalten; nur unvollständige Uploadreste im eigenen Draft werden entfernt. Veröffentlichte Dateien werden niemals ersetzt. ZIP-Zeitstempel dürfen beim Neubau abweichen; ein vollständiger Upload wird deshalb gegen seine ursprüngliche gespeicherte Identität geprüft. Fehlt noch ein vollständiges Asset, muss eine abweichende neue Identität vor dem erneuten Upload gespeichert sein.

Der aktuelle Ablauf ist ausschließlich für 0.x-Vorabversionen freigegeben. Stabile 1.x-Releases benötigen eine gesonderte Prüfung. Die Spielmodellgrenzen bleiben in der Oberfläche und in docs/ALLE_STREETS.md beschrieben.
