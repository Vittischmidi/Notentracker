# Notentracker: Projektstand

Stand: 2. Dezember 2026. Massgeblich ist der zuletzt vereinbarte Umfang: Home, Kalender und Stundenplan funktionieren zunächst ohne Konto. Der Notenrechner folgt später.

## Umgesetzt

Design 1 mit dunkelgrüner Navigation, hellen Karten und Fachfarben. Die Handyansicht hat eine feste untere Navigation. Tablet und Laptop nutzen eine seitliche Navigation. Lange Inhalte können innerhalb der betreffenden Ansichten scrollen.

Stundenplan von Montag bis Freitag mit wöchentlichen Lektionen, Kategorien, Farben, Lehrperson, Zimmer und Notizen. Ausfälle betreffen ein bestimmtes Datum. Der Kalender zeigt dieselben Lektionen zusammen mit persönlichen Terminen und Prüfungen. Ansichten: Tag, Woche und Monat. Einträge lassen sich öffnen und bearbeiten. Die aktuelle Zeit wird am heutigen Tag markiert.

Home zeigt heute, morgen, die nächste Prüfung und Kennzahlen. Einstellungen enthalten Theme, Fachfarben und JSON Sicherungen. Konto und Klasse sind Vorschauen. Der Klassenname lässt sich lokal speichern.

## Speicherung

Diese Version speichert ausschliesslich im Browser. Es gibt keine geräteübergreifende Synchronisation und kein gemeinsames Bearbeiten. Die vorbereitete Supabase Datenbank wird von der App noch nicht verwendet. GitHub und Vercel dienen der Verwaltung und Bereitstellung des Quellcodes, nicht der Speicherung persönlicher Termine.

## Nächste gemeinsame Schritte

1. Einen echten Wochenplan und Prüfungen auf Handy und Laptop eintragen und die Bedienung beurteilen.
2. Feedback zu Schrift, Abständen, Tageswechsel und Eingabegeschwindigkeit einarbeiten. Reale Safari/iPad Tests ergänzen.
3. Ferien, Semestergrenzen und gegebenenfalls ganztägige oder wiederkehrende Termine festlegen.
4. Konten und sichere Synchronisation als eigene Phase umsetzen. Datenbankmigration an das finale Modell anpassen und Rechte mit mehreren Konten prüfen.
5. Klassen erstellen, wechseln und einladen. Alle Klassenmitglieder dürfen den gemeinsamen Stundenplan bearbeiten. Persönliche Ergänzungen bleiben getrennt.
6. Notenberechnung danach ergänzen: direkte Note oder Punkte, Gewichtungen und abgestimmte Bewertungsschlüssel. Intern keine Rundung des Durchschnitts.

Einrichtung, Bedienung, Architektur, Tests und Grenzen stehen in README.md.
