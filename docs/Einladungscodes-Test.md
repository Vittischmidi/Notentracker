# Einladungscodes lokal abnehmen

Voraussetzungen sind Node 24, eine installierte Supabase CLI und ein laufender Docker-kompatibler Containerdienst mit freien lokalen Supabase-Standardports. Im ausgecheckten Branch `preview/five-letter-invites` ausführen:

```sh
npm ci
node scripts/invite-preview.mjs
```

Die App läuft auf http://127.0.0.1:4130. Das Skript legt unter `.tools/invite-acceptance` einen eigenen lokalen Supabase-Stack an. Es lädt die versionierten Datenbankregeln in diese lokale Datenbank. Der öffentliche Schlüssel für die App wird aus dem lokalen CLI-Status übernommen. Ein Supabase-Login oder eine Verbindung zu einem gehosteten Projekt ist dafür nicht erforderlich.

1. Zwei getrennte Browserprofile öffnen. In beiden über **Konto → Registrieren** unterschiedliche künstliche Konten anlegen. Falls eine Bestätigung verlangt wird, den lokalen Mailpit-Posteingang des Stacks verwenden (Standardport 54324).
2. Im ersten Profil unter **Konto → Klasse erstellen** eine Testklasse anlegen. Unter **Mitglieder & Einladung** den angezeigten Code prüfen und kopieren.
3. Im zweiten Profil unter **Einer Klasse beitreten** den Code kleingeschrieben mit äusseren Leerzeichen einfügen. Der Stundenplan öffnet sich mit der Rolle Zuschauer.
4. Im ersten Profil den Einladungscode erneuern. Das zweite Profil bleibt Mitglied. Beim erneuten Einreichen des vorherigen Codes erscheint dieselbe Fehlermeldung wie bei einem falschen Code.
5. Die App mit Strg+C beenden und den lokalen Stack mit `node scripts/invite-preview.mjs --stop` stoppen. Beim nächsten Start bleiben die lokalen Testkonten erhalten.

Der automatisierte Browsertest `tests/browser/invite-codes.spec.ts` prüft zusätzlich die unveränderte Übernahme einer UUID, eine erzwungene Kollision und die Versuchsgrenze mit einer eingebetteten PostgreSQL-Datenbank. Er verwendet synthetische Sitzungen. Für einen Einzellauf nach Installation der Projektabhängigkeiten und Chrome: `npm run test:browser -- tests/browser/invite-codes.spec.ts`.

## Release-Voraussetzungen

Zuerst die freigegebene SQL-Version aus `supabase/short-class-codes.sql` auf einer separaten Supabase-Instanz mit dem vorhandenen Klassen-Schema prüfen. Bei einer späteren Freigabe Migration und App abgestimmt bereitstellen. Die Migration erhält aktuell gültige UUIDs und kurze Codes sowie vorhandene Versuchszähler. Das ältere Skript aus dem Basiscommit würde bestehende Codes bei Anwendung ersetzen. Eine schon vor diesem Upgrade widerrufene Einladung wird dadurch nicht wiederhergestellt.

Die Datenbank erlaubt pro authentifiziertem Konto fünf Beitrittsanfragen je 15-Minuten-Fenster. Die Grenze gilt für beide Codeformate. Ab der sechsten Anfrage erfolgt keine Codesuche. Für einen öffentlichen Betrieb gehört auch die Kontrolle der Kontoerstellung im Auth-Dienst zur Freigabe.
