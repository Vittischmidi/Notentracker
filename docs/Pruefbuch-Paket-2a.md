# Paket 2a · Semester im Stundenplan

Der geprüfte Code auf `preview/semester` ist `83fd7e4c4d4cf3d252786fc0dd1749e2a2522577`. Ausgangspunkt war `b9aea2d1322a06a5795eae10335c9e3cfb2f83f5`. Die Semester verwenden die vorhandenen Felder des persönlichen bzw. gemeinsamen Plans. Eine Datenbankmigration ist für diesen Patch nicht erforderlich.

## Unabhängig ausprobieren

Mit Node 24, Docker und Supabase CLI in einem frischen Checkout:

```sh
git switch preview/semester
npm ci
node scripts/invite-preview.mjs
```

Die echte App mit lokalem Kontendienst öffnet unter `http://127.0.0.1:4130`. Für den separaten Rollentest in einem zweiten Terminal mit installiertem Chrome `npx playwright test -c tests/real/playwright.config.ts` starten. Der Test registriert zwei neue synthetische Konten und meldet beide per Passwort an. Für die lokale Abnahme muss der Testdienst direkte Anmeldung ohne E-Mail-Bestätigung erlauben. Nach der Abnahme den App-Prozess beenden und `node scripts/invite-preview.mjs --stop` ausführen.

1. Den gewünschten Stundenplan öffnen. Unter **Verwalten → Ausnahmen & Schuljahr → Semester** den ersten und letzten Tag wählen. Beide Tage gehören zum Semester. Auf einem Datum im Semester eine Wochenlektion anlegen und die Vorbelegung prüfen.
2. **Folgesemester vorbereiten** öffnen. Ein Beginn am letzten Tag des vorigen Semesters löst eine Meldung aus. Der unmittelbar folgende Tag ist zulässig. Für eine Lücke einen späteren Beginn wählen. Am Datum in der Lücke fordert der Lektionseditor eine ausdrückliche Semesterwahl.
3. Beim Folgeplan wahlweise leer beginnen oder die Wochenlektionen eines früheren Semesters übernehmen. Auf beiden Seiten des Wechsels die Tagesansicht öffnen. Kopierte Lektionen haben eigene IDs. Einzeländerungen, Prüfungen und ihre Verknüpfungen bleiben beim ursprünglichen Eintrag. Abgelaufene Semester sind bei der Verwaltung als Archiv sichtbar.
4. Eine alte JSON-Sicherung ohne Semester über **Einstellungen → Sicherung importieren** einlesen. Nach Reload die verknüpfte Prüfung und ihre Notiz öffnen. Die ursprüngliche Wochenlektion bleibt unbegrenzt.

## Nachweise und Grenzen

- Die Logiktests decken erste und letzte Tage beider Semester, direkt anschliessende und überlappende Zeiträume, eine Lücke, einen leeren Folgeplan und eine Kopie ab. Die alte Lektion blieb in der Lücke sichtbar. Die Prüfung am letzten Tag behielt ihre Verknüpfung.
- Die Chromium-Browserfälle bedienen die persönliche Semesterverwaltung bei 360 und 1366 px. Sie prüfen den überlappenden Grenztag, die bewusste Kopie, den gespeicherten Folgeplan nach Reload und die Pflichtauswahl in der Lücke. Ein weiterer Fall verwendet den Dateiimport einer synthetischen Altsicherung.
- Der separate Rollentest bei 390 px verwendete echtes lokales GoTrue, PostgreSQL und PostgREST. Der Besitzer legte ein Klassensemester und eine darin vorbelegte Wochenlektion an. Das zweite Passwortkonto trat als Zuschauer bei, sah die Semesterverwaltung nicht und konnte nach Reload denselben Semesterzeitraum und dieselbe Lektion lesen.
- Die Semesterverwaltung liegt weiterhin unter «Ausnahmen & Schuljahr». Der Vorschlag für den Folgebeginn liegt einen Tag nach dem spätesten Semesterende. Bei einer Unterrichtslücke muss der Beginn angepasst werden. Auf der Route /konto öffnet ein Reload die Kontoseite; der Stundenplan ist über die Navigation erreichbar.
- Für Semester ist kein nachträgliches Bearbeiten der Grenzen vorgesehen. Bestehende überlappende Altdaten bleiben lesbar und verlangen eine Auswahl. Der Schutz vor neuen Überschneidungen sitzt im Formular der App. Die Tests verwendeten Browserfenster in Handybreite; physische Geräte und eine gehostete Vorschau waren nicht Teil der Abnahme.

Die beiden Prüfungen der Pflichtauswahl verwenden die zugängliche Rolle «combobox» mit dem Namen «Semester». Beide Breiten und der Altsicherungsimport bestanden im separaten Lauf. Der Anwendungsquellstand entspricht weiterhin dem oben genannten Code-Commit.
