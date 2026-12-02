# Notentracker

Ein persönlicher Schulplaner mit Home, Kalender und Stundenplan. Die Oberfläche ist zuerst für das Handy gestaltet und passt sich an Tablet und Laptop an.

**Online:** https://notentracker-iota.vercel.app

Verwende möglichst immer diese Adresse, damit du im selben lokalen Browserspeicher bleibst. Aktueller Stand und technische Übergabe: [docs/Stand.md](docs/Stand.md).

## Benutzen

1. Im **Stundenplan** eine Lektion hinzufügen. Wochentag, Zeit, Fachfarbe, Lehrperson, Zimmer und Notizen festlegen. Der Wochenplan wiederholt sich von Montag bis Freitag.
2. Eine Lektion öffnen und bei Bedarf **An diesem Tag ausgefallen** wählen. Das betrifft nur dieses Datum und lässt sich zurücknehmen.
3. Im **Kalender** zwischen Tag, Woche und Monat wechseln. Termine und Prüfungen hinzufügen, öffnen, bearbeiten oder löschen. Der Kalender enthält automatisch die Wochenlektionen.
4. Unter **Einstellungen** Fächer, Farben und das helle oder dunkle Erscheinungsbild anpassen. **Sicherung exportieren** speichert den Plan als JSON. Ein Import ersetzt nach Bestätigung den aktuellen Plan.

Die mobile Wochenansicht zeigt einen ausgewählten Tag mit einer Tagesauswahl darüber. Die Navigation bleibt unten sichtbar. Auf grösseren Bildschirmen erscheinen die Tage nebeneinander. Der rote Zeitzeiger markiert die aktuelle Uhrzeit ausschliesslich am heutigen Tag und aktualisiert sich alle 15 Sekunden. Der Zeitbereich wächst bei frühen oder späten Terminen mit.

**Als neuen Eintrag übernehmen** kopiert die Angaben einer Lektion oder eines Termins in ein neues Formular. Nur noch Tag und Zeit anpassen und speichern. Der ursprüngliche Eintrag bleibt erhalten. Beim Wechsel über die Navigation beginnt die neue Ansicht wieder oben. Kleine Übergänge und Rückmeldungen beim Drücken erleichtern die Orientierung; die Einstellung für reduzierte Bewegung wird berücksichtigt.

## Umfang und Grenzen

Die App speichert auf diesem Gerät in diesem Browser (`localStorage`). Sie benötigt kein Konto und überträgt die Planerdaten nicht an Supabase. Andere Browser, Geräte oder Websiteadressen haben jeweils einen eigenen Speicher. Gelöschte Browserdaten löschen auch den Plan; deshalb regelmässig eine Sicherung exportieren. Eine JSON Sicherung enthält die eingegebenen Informationen im Klartext.

Home zeigt heute, morgen, die nächste Prüfung und zwei Kennzahlen. Kategorien und Farben gelten in allen Ansichten. Überlappende Termine erhalten getrennte Spalten. Ausfälle bleiben erkennbar. Ungültige Zeiträume und beschädigte Importe werden abgefangen. Bei einem Speicherfehler bleibt die Eingabe geöffnet.

Konto, Synchronisation, Klassenbeitritt und Einladungen sind **Vorschauen**. Nur der lokale Klassenname lässt sich speichern. Notenberechnung, A/B Wochen, Ferienregeln, Stundenplanimport, mehrtägige oder ganztägige Termine und wiederkehrende Kalendertermine sind noch nicht enthalten. Der Wochenplan gilt ohne Semestergrenzen. Änderungen einer Wochenlektion gelten auch für vergangene Kalenderwochen.

## Entwicklung

Voraussetzungen: Node.js 22 oder 24, npm und für die Browsertests Google Chrome.

```sh
npm ci
npm run dev
```

Dann `http://localhost:3000` öffnen. Es sind keine Umgebungsvariablen oder Datenbankschlüssel nötig.

```sh
npm test
npm run test:browser
npm run check
npm run build
npm start
```

Die Browsertests starten bei Bedarf einen Entwicklungsserver auf Port 3000. Sie verwenden isolierte Browserprofile mit Testdaten; der persönliche Plan wird nicht verändert.

## Aufbau

| Pfad | Verantwortung |
| --- | --- |
| `app/` | Next.js Einstieg, Metadaten und responsives Design |
| `components/planner-app.tsx` | Home, Navigation und Detailansicht |
| `components/calendar.tsx` | Kalenderansichten und Zeitzeiger |
| `components/editor.tsx` | Eingaben und Bearbeitung |
| `components/settings.tsx` | Kategorien, Theme, Sicherung und Klassenvorschau |
| `lib/planner.ts` | Datenmodell, Datumslogik, Wiederholungen, Überlappungen, Validierung |
| `lib/use-planner.ts` | Lokale Speicherung, Fehlerbehandlung und Abgleich zwischen Browsertabs |
| `tests/` | Fachlogik und vollständige Bedienabläufe |
| `supabase/migrations/` | Vorbereiteter Entwurf für die spätere Konten- und Klassenphase |

Technik: Next.js, React, TypeScript und Tailwind CSS. Versionen sind in `package.json` und `package-lock.json` festgelegt. `Designentwurf.html` ist die frühere Gestaltungsvorschau, nicht die funktionale App.

## Spätere Backendanbindung

Ein separates Supabase Projekt und eine erste SQL Migration sind vorbereitet. Diese Version verwendet sie noch nicht. Vor Aktivierung müssen das lokale Modell, Migrationen und Zugriffsregeln vereinheitlicht werden. Datumsbezogene Ausfälle, Kategorien und Lehrer-/Zimmerfelder müssen im endgültigen Schema abgebildet sein.

Konten oder eine andere sichere Geräteidentität sind nötig, bevor persönliche Pläne online gespeichert werden. Anschliessend die Rechte mit zwei Klassenmitgliedern und einer klassenfremden Person testen. Vorgabe: Alle Klassenmitglieder dürfen den gemeinsamen Stundenplan bearbeiten; persönliche Ergänzungen bleiben getrennt. Erst danach Synchronisation und Einladungen aktivieren. Es gibt derzeit keine frei beschreibbare öffentliche Datenbank.

## Prüfung

Fachtests prüfen Datumswechsel, Wiederholungen, Ausfälle, Überschneidungen und ungültige Daten. Browsertests prüfen Erstellen, Bearbeiten, Speicherung nach Neuladen, Sicherung und Wiederherstellung, Farben, Theme, Klassenvorschau und Speicherfehler. Layoutprüfungen verwenden 320, 390, 820 und 1366 Pixel Breite, lange Texte und gleichzeitige Termine. Reale iOS/Safari Geräte sind noch separat zu testen.
