# Paket 1 · unabhängige Abnahme

Ausgangspunkt ist `preview/exam-plan` bei `bd1b332e392806fe2c4209f46077a3c22f6040d1`. Der getestete GitHub-Quellstand ist `51c360e0bfd1b1e40cb6d5bc1339fceaf2284faf` auf `preview/paket-1`. Der anschliessende Dokumentationscommit ergänzt dieses Prüfbuch.

## Befund und Ergebnis

| Einstieg | Vorher | Nachher und Prüfung |
|---|---|---|
| Home → Prüfung hinzufügen | Bei 390 px ging das Thema „Geometrie“ nach Escape und erneutem Öffnen verloren. Der Regressionstest schlug auf der Basis fehl. | Derselbe Einstieg stellt Thema, Datum und freie Beginnzeit bei 360, 390 und 1366 px wieder her. Escape und Schliessen behalten den Entwurf im laufenden Tab. Abbrechen verwirft ihn. |
| Kalender → Prüfung → Privat/Klasse | Beim Wechsel des Plans wurde der Editor neu initialisiert. | Der Entwurf wechselt mit. Eine Lektion des alten Plans wird gelöst. Feldwerte und Ziel lassen sich vor dem Speichern prüfen. |
| Klassenprüfung speichern | Jeder Versuch konnte eine neue ID erzeugen. | Der Entwurf hat eine stabile ID. Während einer ausstehenden Antwort ist Speichern gesperrt. Browserfälle für Verbindungsabbruch, verlorene Bestätigung nach erfolgtem Schreiben und Versionskonflikt endeten nach erneutem Speichern mit genau einer Prüfung. |
| Kalender und Stundenplan | Beide Ansichten verwendeten denselben Modus. | Beide teilen das Datum und merken ihre Modi getrennt. Kalender-Plus öffnet die Auswahl Prüfung/Privater Termin mit Datum. |
| Stundenplan → Woche | Auf dem Handy standen fünf schmale Zeitraster nebeneinander. | Die Agenda zeigt antippbare Wochentage und Einträge. Enter auf Donnerstag öffnet dessen Tagesraster. Der Kalender behält Monat und Donnerstag nach Reload. |
| Editor und Konto | Doppelte Lektionsaktion, Zusatzfelder im Hauptformular, Konto auf dem Handy nur als Symbol. | Eine Hauptaktion für neue Lektionen, Dauerwahl und Zusatzfelder unter Mehr bei Prüfungen. Gaststatus und Anmeldung stehen am Konto-Einstieg. |

## Lokale Vorschau

In einem frischen Checkout von `preview/paket-1` mit Node 24 und npm zunächst `npm ci` ausführen. Für die unabhängige Kontenabnahme Docker und Supabase CLI starten und `node scripts/invite-preview.mjs` ausführen. Der Starter richtet den lokalen Testdienst ein. Die App ist auf `http://127.0.0.1:4130` erreichbar. Zwei neue synthetische Konten in getrennten Browserprofilen verwenden. Nach dem Test den App-Prozess beenden und `node scripts/invite-preview.mjs --stop` ausführen.

## Schritte zur Abnahme

1. Bei 360 und 390 px sowie am Laptop eine private Prüfung mit Thema, abweichender Uhrzeit und Notiz unter Mehr beginnen. Schliessen und über denselben Einstieg öffnen. Datum, Fach, Thema, Zeit und Notiz kontrollieren.
2. Im Kalender ein Tages-Plus wählen, das angezeigte Datum kontrollieren und Prüfung öffnen. Auf den Klassenplan wechseln, eine Lektion wählen, danach das Datum ändern. Die gelöste Verknüpfung und die freie Zeit kontrollieren. Erneut speichern und genau einen Eintrag im gewählten Plan prüfen.
3. Auf dem Handy im Kalender Monat, im Stundenplan Woche wählen. Einen Tag per Tastatur oder Tap öffnen. Zum Kalender zurückkehren, neu laden und Datum und Modi erneut vergleichen.
4. Im zweiten Profil als Zuschauer beitreten. Die Rollenbeschreibung, das Erstellen einer Klassenprüfung und das Fehlen der Bearbeitungsaktion für Wochenlektionen prüfen.
5. Für die automatisierten Prüfungen `npm run check`, `npm test`, `npm run build` und mit installiertem Playwright-Chrome `npm run test:browser` ausführen. Die Browserkonfiguration verwendet einen synthetischen Kontendienst.

## Grenzen

Die Netzfehler und Revisionen wurden am HTTP-Übergang der echten App simuliert. Die Einladungstests führen die versionierten Datenbankfunktionen lokal in PGlite aus, einschliesslich altem UUID-Code, Rotation und Kollision. Eine neue Zwei-Konten-Passwortanmeldung mit echtem Supabase Auth, physische Touchgeräte, Screenreader, eine numerische Kontrastmessung und ein aktueller Figma-Abgleich sind in dieser Runde offen. Entwürfe leben im Arbeitsspeicher des Tabs. Ein kompletter Reload stellt Datum und Modi wieder her, verwirft aber offene Entwürfe. Für die Vorschau ist eine eigenständige lokale Installation vorgesehen.
