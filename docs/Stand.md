# Stand und Übergabe

Stand: 2. Dezember 2026.

## Bereitgestellt

| Bereich | Stand |
| --- | --- |
| Webanwendung | https://notentracker-iota.vercel.app |
| Quellcode | https://github.com/Vittischmidi/Notentracker |
| Ausgelieferter App Commit | `8e0dca0f5e7191e77720e0de4a4341415158b501` |
| Vercel Projekt | `notentracker`, `prj_T2PYAHm2pKUdAJRgSBaz1rtcRpEj` |
| Vercel Team | `vittischmidis-projects`, `team_fDH8XOcamy3ZuH0Y25HwPYyh` |
| Deployment | `dpl_9MRUip94t7PQyPZK4jX68AiUAdRy`, Production, READY |
| Build auf Vercel | Erfolgreich, 31 Sekunden |
| Supabase | Separates Projekt `Notentracker`, Referenz `tkgdkpiawkqsawmupgzc`, Organisation Vittorio; von der App nicht verwendet |

Die erste Testversion liegt auf der stabilen Produktionsadresse. Persönliche Daten bleiben lokal. Die zusätzliche technische Deploymentadresse hat einen eigenen Browserspeicher.

Die Bereitstellung erfolgte direkt aus denselben Quelldateien wie der App Commit. Vercel konnte das GitHub Repository wegen einer fehlenden GitHub Login Connection noch nicht verbinden. **Änderungen auf GitHub lösen deshalb aktuell keine automatische Bereitstellung aus.** Für die spätere Automatisierung GitHub im Vercel Konto verbinden und das bestehende Projekt mit dem Repository verknüpfen. Bis dahin sind direkte Bereitstellungen möglich. Keine kostenpflichtigen Erweiterungen wurden aktiviert.

## Geprüft

* Fünf Fachtests erfolgreich: wöchentliche Wiederholung, datumsbezogene Ausfälle, Monats-/Jahreswechsel, Schaltjahre, Überschneidungen und Importvalidierung.
* Acht Browsertests erfolgreich in Chrome: Anlegen, Bearbeiten, Kopieren, Persistenz nach Neuladen, Ausfälle, Theme, Farben, Sicherungen, Klassenvorschau, Speicherfehler sowie vier Bildschirmbreiten.
* Layouts bei 320, 390, 820 und 1366 Pixel Breite mit langen Titeln und gleichzeitigen Terminen geprüft. Kein horizontaler Seitenüberlauf; mobile Navigation bleibt sichtbar.
* TypeScript Prüfung erfolgreich. Produktionsbuild auf Vercel erfolgreich. Online HTML über den Vercel Zugriff mit HTTP 200 bestätigt.
* In der abgefragten ersten Fünfminutenperiode keine Error-/Fatal-Einträge in Vercel Runtime Logs. Das ist kein Ersatz für Tests im Browser; die App führt ihre Planerlogik auf dem Gerät aus.

Die automatisierten Interaktionstests liefen lokal. Ein direkter Browserzugriff auf die Onlineadresse aus der Testumgebung wurde durch deren Netzwerkfreigaben blockiert. Reale Handy-, Safari- und iPad Tests sind noch offen. Unter Windows gab es beim parallelen beziehungsweise erneuten lokalen Build Dateizugriffsfehler in generierten `.next` Unterordnern. Die Quelldateien bestanden die Typprüfung und den sauberen Vercel Build.

## Entscheidungen für die Weiterarbeit

* Design 1 bleibt: dunkles Grün, helle Flächen, Fachfarben. Mobile zuerst. Nur kleine Klick- und Ansichtswechselanimationen; reduzierte Bewegung wird respektiert.
* Keine Anmeldung und keine Notenberechnung in dieser Phase. Konto und Klassenfunktionen sind deutlich als Vorschau gekennzeichnet.
* Wochenplan Montag bis Freitag. Jede Woche gleich. Farben gelten pro Kategorie. Lehrer, Zimmer und Notizen sind optional.
* Ausfälle betreffen genau eine Lektion an einem Datum. Änderungen der Wochenlektion gelten dagegen für alle Wochen. Es gibt noch keine Semester- oder Feriengrenzen.
* Lokale Speicherung ist hinter `lib/use-planner.ts` getrennt. Fachlogik und Validierung liegen in `lib/planner.ts`. Diese Trennung für eine spätere sichere Backendanbindung beibehalten.
* Die bestehende Supabase Migration ist ein früher Entwurf. Vor Anschluss an die App das vollständige aktuelle Modell abbilden und RLS mit mehreren Konten testen. Keine anonym frei beschreibbaren gemeinsamen Tabellen aktivieren.
* Alle Klassenmitglieder sollen später den gemeinsamen Stundenplan ändern dürfen. Private Ergänzungen bleiben getrennt. Einladung und Synchronisation erst nach sicheren Konten beziehungsweise geklärter Geräteidentität.
* Regelmässige JSON Sicherung bleibt nötig, solange nur im Browser gespeichert wird.

Das lokale Git Verzeichnis konnte initialisiert werden; weitere Schreibzugriffe auf `.git` waren in dieser Arbeitsumgebung gesperrt. Die versionierten Änderungen wurden deshalb über den verbundenen GitHub Zugriff gespeichert. Vor einer späteren Arbeit mit GitHub Desktop den lokalen Git Zustand prüfen oder das vollständige Repository in einen neuen Ordner klonen. Vorhandene Quelldateien dabei nicht überschreiben.

## Nächster sinnvoller Schritt

Vittorio trägt einen echten Wochenplan ein und prüft Hinzufügen, Kopieren, Tageswechsel und Ausfälle auf dem Handy. Danach gezielt die Bedienung nachbessern. Erst anschliessend die Konten-/Klassenphase beginnen. Bedienung und lokale Startbefehle stehen in README.md.
