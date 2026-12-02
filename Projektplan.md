# Notentracker: Projektstand

Stand: 2. Dezember 2026. Der aktuelle Umfang umfasst Home, Stundenplan, Prüfungskalender, Noten und Notenrechner ohne Konto.

## Umgesetzt

Design 1 bleibt die Grundlage: dunkles Grün, helle Karten und Fachfarben. Mobile Navigation mit Home, Kalender, Stundenplan, Noten und Einstellungen.

Der Stundenplan ist als kompakte Tages- oder Wochenübersicht umgesetzt. Fächerwahl statt Pflichtnamen, neue Kategorie über Andere mit automatischer Farbe, Zeitwahl in Fünfminutenschritten und automatische Dauer anhand der Lektionsanzahl. Raum, Lehrperson, Notizen, Kopieren und datumsbezogene Ausfälle bleiben verfügbar.

Der Kalender zeigt nur Prüfungen, die mit einer Lektion verknüpft oder eigenständig erfasst werden können. Verknüpfte Prüfungen übernehmen die Lektionsangaben und erscheinen am jeweiligen Datum anstelle der normalen Lektion. Home zeigt Uhrzeit, Datum, den nächsten Eintrag samt Raum, nur noch laufende und kommende Einträge ohne Ausfälle und eine ausblendbare Notenübersicht. Die Einstellungen enthalten weitere echte Anzeige- und Planungsvorgaben.

Noten pro Fach mit Gewicht, Datum, Bearbeitung, Verlauf und Durchschnitt. Alle Fachschnitte oben, darunter alle Verläufe mit antippbaren Details. Rechner für Punkte, anpassbare lineare Schlüssel, gewichteten Durchschnitt und Zielnote. Stundenplanbalken und Abstände entsprechen der tatsächlichen Dauer; kurze Einträge haben zusätzlich einen gut antippbaren Detailzugriff. Bestehende Browserdaten und Sicherungen bleiben kompatibel.

## Nächste gemeinsame Schritte

1. Einen echten Wochenplan, Prüfungen und mehrere Noten erfassen und auf dem Handy prüfen.
2. Bei abweichenden schulischen Bewertungsschlüsseln konkrete Beispiele sammeln. Nichtlineare Schlüssel oder Abschlussregeln gezielt ergänzen.
3. Ferien, Semestergrenzen und gegebenenfalls Import eines vorhandenen Stundenplans planen.
4. Konten und sichere Synchronisation als eigene Phase umsetzen. Bestehenden SQL Entwurf an das finale Modell anpassen und Rechte mit mehreren Konten testen.
5. Klassen erstellen, wechseln und einladen. Alle Klassenmitglieder dürfen den gemeinsamen Stundenplan bearbeiten. Private Ergänzungen bleiben getrennt.

Die Speicherung ist weiterhin lokal; keine gemeinsame Bearbeitung oder Synchronisation. Bedienung, Berechnungen und Grenzen stehen in README.md.


## Designreferenz

Figma ist künftig die Gestaltungsgrundlage. Datei und Zuordnung zum Code stehen in [docs/Figma.md](docs/Figma.md). Der Kontozugriff ist verbunden; der aktuelle Designabruf war wegen des ausgeschöpften Starter-Limits blockiert. Eine automatische Figma-zu-Website-Synchronisation besteht nicht.
