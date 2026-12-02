# Stand und Übergabe

Stand: 2. Dezember 2026, Version 0.3.0.

## Infrastruktur

* Anwendung: https://notentracker-iota.vercel.app
* Repository: https://github.com/Vittischmidi/Notentracker
* Vercel Projekt: `prj_T2PYAHm2pKUdAJRgSBaz1rtcRpEj`, Name `notentracker`.
* Team: `team_fDH8XOcamy3ZuH0Y25HwPYyh`, `vittischmidis-projects`.
* Separates Supabase Projekt: `tkgdkpiawkqsawmupgzc`, Organisation Vittorio. Die App nutzt es noch nicht.

Bereitstellungen erfolgen aus den geprüften Quelldateien direkt über Vercel. Die GitHub Login Connection fehlt dort noch; ein GitHub Push löst aktuell **kein automatisches Deployment** aus. Das bestehende Projekt später mit GitHub verbinden. Keine kostenpflichtigen Erweiterungen wurden aktiviert.

Das lokale `.git` ist in dieser Arbeitsumgebung nicht vollständig beschreibbar. Änderungen werden über den verbundenen GitHub Zugriff versioniert. Vor GitHub Desktop Nutzung den lokalen Git Zustand prüfen oder das Repository in einen neuen Ordner klonen; vorhandene Quelldateien nicht überschreiben.

## Aktuelle Umsetzung

* Kompakter Stundenplan mit Tag-/Wochenwechsel, fünf Schultagen und Zeitmarkierung am linken Rand. Balkenhöhen und Abstände sind proportional zur Zeit, mit zusätzlichem Detailzugriff für kurze Einträge. Mobil ganze Woche in Tagesgruppen; ab 380 Pixeln zwei Gruppen nebeneinander.
* Start-/Endzeiten in Fünfminutenschritten. Anzahl Lektionen × Standarddauer ergibt das Ende. Standard 45 Minuten. Historische Zeiten bleiben beim Bearbeiten verfügbar.
* Fachauswahl statt Pflichtnamen, neue Fächer mit automatischer Farbe. Optionales Thema, Lehrperson, Zimmer und Notizen. Kopieren und datumsbezogene Ausfälle.
* Kalender zeigt ausschliesslich Prüfungen. Eine Prüfung kann mit einer Lektion an ihrem Datum verknüpft werden. Sie übernimmt Zeit, Fach, Lehrperson und Zimmer und ersetzt die normale Lektion in den gemeinsamen Ansichten. Home zeigt nur laufende und kommende, nicht ausgefallene Einträge.
* Schweizer Noten von 1 bis 6 pro Fach mit Datum, Gewicht, Verlauf, Bearbeiten und Löschen. Alle Fachschnitte oben, alle Verläufe darunter, einzelne Noten durch Antippen ausklappen. Gewichtete Durchschnitte ohne Zwischenrundung. Separater Rechner mit anpassbarem linearem Punkteschlüssel, Durchschnitt und benötigter nächster Note.
* Zusätzliche funktionierende Einstellungen für Dashboard, Standardansichten, Lektionsdauer, Notenziel, Dezimalstellen, Ausfälle und reduzierte Bewegung.

## Datenmodell und Migration

`notentracker.planner.v1` und die Datenversion bleiben unverändert. `validateData` ergänzt in alten Plänen fehlende `grades` und `preferences`; vorhandene Lektionen, Termine, Ausfälle, Kategorien und Klassenname bleiben erhalten. JSON Sicherungen enthalten jetzt auch Noten und Einstellungen. Keine Cloud-Synchronisation und keine Konten. Klassenfunktionen bleiben Vorschau.

Prüfungen besitzen optional `lessonId`. Die Validierung verlangt eine vorhandene Lektion am passenden Wochentag und höchstens eine Verknüpfung pro Lektion/Datum. `occursOn` ersetzt die normale Lektion durch die Prüfung und übernimmt ihren Ausfallstatus. `remainingToday` filtert vergangene und ausgefallene Einträge. `updateLesson` aktualisiert Prüfungsangaben bei Änderungen und löst die Verknüpfung beim Löschen oder Wochentagwechsel, ohne Prüfungen zu verlieren. Unverknüpfte ältere Prüfungen bleiben unverändert; eine Zuordnung wird nicht aus ähnlichen Titeln geraten.

Berechnung: `lib/grades.ts`. Fachlogik/Migration: `lib/planner.ts`. Speicherung: `lib/use-planner.ts`. Ansichten: `components/`. Diese Trennung bei künftigen Erweiterungen beibehalten.

Der Punkteschlüssel ist standardmässig `1 + 5 × erreichte Punkte / maximale Punkte`. Der separate Rechner unterstützt andere lineare sowie umgekehrte Skalen und eine Schwelle für die volle Note. Nichtlineare Schulschlüssel, Semestergewichtungen und Abschluss-/Promotionsregeln benötigen eine eigene fachliche Definition. Die Notenliste selbst verwendet die Schweizer Skala 1 bis 6. Es wird mit JavaScript Zahlen gerechnet; nur die Ausgabe wird formatiert.

## Verifikation

Zehn Fachtests und dreizehn Chrome Browsertests prüfen alte Datenmigration, ungültige Importe, Notenberechnungen, Datum/Wiederholungen/Ausfälle, Speicherung, Zeitwahl, automatische Dauer, neue Kategorien, Kalenderfilterung, Noteneingabe/-bearbeitung/-löschung, Rechner, Einstellungen und Sicherungen. Neue Fälle decken Prüfungsverknüpfung, Weitergabe von Änderungen und Ausfällen, Loslösen ohne Datenverlust, zeitabhängige Home-Filterung, exakte Balkenhöhen (5/45/90 Pixel) und das Aufklappen von Fachverläufen ab. Layouts werden mit langen Titeln und Überschneidungen bei 320, 390, 820 und 1366 Pixeln geprüft. Mobile Zeitleiste und Notenübersicht wurden zusätzlich visuell geprüft.

Die Interaktionstests laufen lokal in isolierten Browserprofilen. Reale Safari-/iPad Tests sind noch offen. Direkte externe Browserzugriffe aus der Testumgebung sind eingeschränkt; den Online HTML Status kann der Vercel Zugriff prüfen. Unter Windows für Tests zuerst einen separaten Entwicklungsserver starten. Lokale Builds können bei gesperrten generierten `.next` Ordnern scheitern; ein sauberer Vercel Build ist der Freigabecheck.

## Nächste Phase

Zuerst echte Wochenpläne und Noten mit Vittorio erproben. Danach konkrete Schulschlüssel, Semester- und Feriengrenzen definieren. Für Konten/Klassen die vorbereitete Supabase Migration an das vollständige Modell anpassen und die Zugriffsrechte mit zwei Klassenmitgliedern sowie einer fremden Person prüfen. Alle Klassenmitglieder sollen den gemeinsamen Stundenplan bearbeiten können; persönliche Ergänzungen bleiben getrennt. Keine anonym frei beschreibbare gemeinsame Datenbank aktivieren.


## Designreferenz

Figma ist künftig die Gestaltungsgrundlage. Datei und Zuordnung zum Code stehen in [Figma.md](Figma.md). Der Kontozugriff ist verbunden; der aktuelle Designabruf war wegen des ausgeschöpften Starter-Limits blockiert. Eine automatische Figma-zu-Website-Synchronisation besteht nicht.
