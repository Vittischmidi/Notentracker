# Figma als Designgrundlage

[Notentracker UI Design öffnen](https://www.figma.com/design/K2VqsZPTAaQGYtlmWIFvlf)

[Zentraler Projektplan](https://chatgpt.com/space/page_6db36e9e6fcc8191b7c53db6feb7adc5)

Diese vorhandene Datei ist die gemeinsame Designreferenz. Die Zuordnung in `design/figma.json` stammt aus dem zentralen Projektplan. Das verbundene Konto wurde am 2. Dezember 2026 bestätigt. Der anschliessende Metadatenabruf wurde durch das ausgeschöpfte Figma MCP Aufruflimit des Starter-Tarifs blockiert. Die tatsächlichen aktuellen Frames, Farbvariablen und Inhalte wurden deshalb noch nicht geprüft. Es wurden keine Figma Ebenen verändert und kein kostenpflichtiges Upgrade vorgenommen.

## Arbeitsweise

1. Vor visuellen Änderungen die betroffene Figma Seite oder den vom Nutzer angegebenen Frame lesen. Bestehende Variablen, Komponenten, Typografie und Abstände als Grundlage verwenden.
2. Die im Projektplan genannten Seiten sind Komponenten und Dialoge (`0:1`), Startseite und Einstellungen (`11:1239`) sowie Kalender und Stundenplan (`11:1240`). Konkrete Frames bei verfügbarem Zugriff aus diesen Seiten ermitteln, nicht raten.
3. Abweichungen zwischen dem aktuellen Figma Stand und der funktionierenden App gezielt übernehmen. Neuere direkte Nutzeranforderungen gehen älteren Entwürfen vor. Keine Funktion oder lokale Datenmigration für einen rein visuellen Abgleich entfernen.
4. Eigenständige Designänderungen in einem Feature Branch und einer Vorschau prüfen. Danach gemäss bestehender Freigabe veröffentlichen. Seitens des Nutzers geänderte Figma Ebenen nicht ohne Auftrag durch Codeimporte ersetzen.
5. Nach dem Abgleich die tatsächlich verwendeten Frame IDs und den geprüften Stand dokumentieren. `lastVisualSync` bleibt bis dahin leer.

Eine Änderung in Figma wird **nicht automatisch** auf die Webseite übertragen. Die Website wird aus React/Next.js Code gebaut. Die hier hinterlegte Zuordnung ist eine Arbeitsverknüpfung und keine laufende technische Synchronisation oder Code Connect Registrierung. Figma dient als bearbeitbare Vorlage; Designänderungen müssen in den Code übernommen und getestet werden. Ein Datum darf erst nach einem tatsächlichen Abgleich als Synchronisationsstand eingetragen werden.

Die neue Notenansicht und der Rechner sind im bisherigen Seitenverzeichnis noch nicht zugeordnet. Sobald der Figma Zugriff wieder möglich ist, vorhandene Entwürfe dafür prüfen und erst bei Bedarf gemeinsam ergänzen. Die bereits beauftragten funktionalen Erweiterungen wurden unabhängig davon umgesetzt und getestet.
