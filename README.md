# Notentracker

Mobiler Schulplaner mit Stundenplan, Prüfungen, Notenverlauf und Notenrechner.

**Online:** https://notentracker-iota.vercel.app

## Stundenplan

Zwischen **Tag** und **Woche** wechseln. Kompakte Lektionen ersetzen das lange Stundenraster. Montag bis Freitag, jede Woche gleich. Auf dem Handy bleibt die Navigation unten sichtbar. Der rote Punkt markiert die aktuelle Position innerhalb einer Lektion; in Pausen erscheint eine Zeitmarkierung zwischen den Einträgen.

Beim Hinzufügen ein Fach auswählen. Ein eigener Titel ist optional. **Andere** legt ein neues Fach mit automatisch zugeteilter Farbe an. Startzeiten sind in Fünfminutenschritten auswählbar. Die Anzahl Lektionen berechnet das Ende automatisch: standardmässig 45, 90, 135 Minuten usw. Eigene Dauer ist ebenfalls möglich. Einträge über Mitternacht werden nicht gespeichert. Lehrperson, Zimmer und Notizen bleiben optional.

**Als neuen Eintrag übernehmen** kopiert Angaben in ein neues Formular. **An diesem Tag ausgefallen** betrifft nur ein Datum und lässt sich zurücknehmen. Änderungen einer Wochenlektion gelten für alle Wochen, auch vergangene.

## Kalender und Home

Der Kalender enthält **nur Prüfungen**, mit Tag-, Wochen- und Monatsansicht. Lektionen stehen ausschliesslich im Stundenplan und auf Home. Auf dem Handy zeigt die Kalenderwochenansicht einen auswählbaren einzelnen Tag, während die Stundenplanwochenansicht alle fünf Wochentage als kompakte Gruppen zeigt.

Home zeigt Uhrzeit, Datum, den nächsten laufenden oder kommenden Eintrag mit Raum und Lehrperson, den heutigen Plan, Kennzahlen und eine Notenübersicht. Alte allgemeine Termine bleiben gespeichert und erscheinen weiterhin auf Home, wenn sie zeitlich relevant sind. Neue Einträge im Kalender sind Prüfungen.

## Noten

Unter **Noten → Meine Noten** Fach wählen und Prüfungsnoten erfassen. Schweizer Skala 1 bis 6, Datum, Titel, Gewicht und Notizen. Direkte Note oder Standardumrechnung aus Punkten: `1 + 5 × Punkte / Maximum`. Die errechnete Note wird ungerundet gespeichert; die Punkte und der verwendete Schlüssel stehen bei einer Punkteingabe in den Notizen.

Der Verlauf zeigt Einzelnoten als Punkte, den fortlaufenden gewichteten Durchschnitt als Linie und das persönliche Notenziel gestrichelt. Die Einträge sind nach Datum sortiert; Prüfungen am selben Tag behalten ihre Erfassungsreihenfolge. Fachschnitte werden getrennt berechnet. Noten können bearbeitet und nach Bestätigung gelöscht werden.

**Noten → Notenrechner** arbeitet unabhängig von den gespeicherten Noten:

* Punkte zu Note mit anpassbarem linearem Schlüssel: Startnote, Endnote und Prozentschwelle für die volle Note. Auch umgekehrte Skalen oder Prozentwerte sind möglich.
* Einfacher oder gewichteter Durchschnitt. Fachnoten können in den Rechner geladen werden; dortige Änderungen verändern keine gespeicherten Noten.
* Benötigte nächste Note für einen Zielschnitt, mit dem Gewicht genau einer weiteren Prüfung. Nicht erreichbare Ziele auf der Skala 1 bis 6 werden angezeigt.

Beliebige nichtlineare Schulschlüssel und fachübergreifende Abschluss-/Promotionsregeln sind nicht enthalten. Dafür ist der konkrete Schlüssel der Schule nötig. Intern gibt es keine Zwischenrundung; die Anzeige ist einstellbar. Berechnet wird mit JavaScript Zahlen, nicht mit symbolisch exakten Brüchen.

## Einstellungen

Hell, dunkel oder Geräteinstellung; Fachnamen und Farben; Notenkarte und Kennzahlen auf Home ein-/ausblenden; ausgefallene Lektionen anzeigen; Animationen reduzieren; Standardansichten für Stundenplan und Kalender; Minuten pro neuer Lektion; Notenziel und angezeigte Dezimalstellen. Die Daueränderung verschiebt keine bestehenden Lektionen.

## Daten und Grenzen

Alle persönlichen Daten bleiben **in diesem Browser auf diesem Gerät**. Kein Konto, keine Cloud-Synchronisation. Browserdaten löschen bedeutet auch Planerdaten löschen. Regelmässig unter Einstellungen eine JSON Sicherung exportieren. Der Import ersetzt nach Bestätigung den ganzen Plan einschliesslich Noten und Einstellungen. Die Sicherung enthält persönliche Angaben im Klartext.

Bestehende Pläne und alte Sicherungen werden automatisch um leere Noten und Standardeinstellungen ergänzt. Der Speicherschlüssel bleibt unverändert. Unterschiedliche Browser, Geräte und Websiteadressen haben jeweils einen eigenen Speicher; möglichst immer dieselbe Onlineadresse verwenden.

Klassenverknüpfung, Einladungen und Konto sind weiterhin Vorschauen. Nur der lokale Klassenname funktioniert. Es gibt noch keine Ferien-/Semestergrenzen, A/B Wochen, mehrtägigen Termine oder automatische Benachrichtigungen. Die vorbereitete Supabase Migration wird nicht von der App verwendet und muss vor einer späteren Backendanbindung an das aktuelle Modell angepasst und mit mehreren Konten getestet werden.

## Entwicklung

Node.js 22 oder 24, npm und für die Browsertests Google Chrome. Keine Umgebungsvariablen erforderlich.

```sh
npm ci
npm run dev
npm test
npm run test:browser
npm run check
npm run build
npm start
```

Die Entwicklung läuft unter `http://localhost:3000`. Tests verwenden isolierte Browserprofile. Unter Windows für die Browsertests bevorzugt zuerst `npm run dev` in einem separaten Terminal starten. Der Testlauf verwendet den laufenden Server dann weiter. Einen lokalen Produktionsbuild erst nach Beenden des Entwicklungsservers starten.

| Pfad | Verantwortung |
| --- | --- |
| `components/planner-app.tsx` | Navigation, Home, Details |
| `components/calendar.tsx` | Prüfungsansichten und kompakter Stundenplan |
| `components/editor.tsx` | Fächerwahl, Fünfminutenzeiten, Dauer, Bearbeitung |
| `components/grades.tsx` | Noteneingabe, Diagramm, Rechner |
| `components/settings.tsx` | Einstellungen, Kategorien, Sicherungen |
| `lib/planner.ts` | Datenmodell, Migration, Validierung und Datumslogik |
| `lib/grades.ts` | Reine Berechnungsfunktionen |
| `lib/use-planner.ts` | Lokaler Speicher und Fehlerbehandlung |
| `tests/` | Fachlogik, Migration und Browserabläufe |

Die Architektur hält Berechnung, Speicherung und Ansichten getrennt. Neue Funktionen lassen sich ergänzen, ohne die vorhandenen Browserdaten zu ersetzen. Infrastruktur und Freigabestand stehen in [docs/Stand.md](docs/Stand.md). `Designentwurf.html` ist nur die historische Gestaltungsvorschau.


## Designreferenz

Figma ist künftig die Gestaltungsgrundlage. Datei und Zuordnung zum Code stehen in [docs/Figma.md](docs/Figma.md). Der Kontozugriff ist verbunden; der aktuelle Designabruf war wegen des ausgeschöpften Starter-Limits blockiert. Eine automatische Figma-zu-Website-Synchronisation besteht nicht.
