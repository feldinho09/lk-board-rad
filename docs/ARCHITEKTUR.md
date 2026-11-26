# Rad Command Center – Ziel und Aufbau

Stand: 15. November 2026 · Version 2.0 (Neubau, ersetzt das „LK Board Rad“)

## 1 Ziel

Persönliches Vorbereitungs- und Live-Werkzeug für TV-Kommentare von Radrennen. Das Center ist die Sammelstelle für alles Eigene: Fahrerprofile, Renn- und Etappenwissen, Statistiken, Geschichten, Hintergründe, Notizen und Zitate. Startliste und Fahrerinfos holt der Nutzer selbst von ProCyclingStats (PCS): Seite kopieren und einfügen. Es gibt keinen automatischen Abruf.

Vorbild für Gestaltung und Bedienung ist das MotoGP Command Center des Nutzers. Übernommen sind:
- **Farben:** Asphalt #1a1d21 als Grundton, Flaggen-Gelb #ffc93c als Akzent.
- **Schriften:** Bahnschrift/DIN für Überschriften, Segoe UI für Text.
- **Formatierung:** dieselbe schwebende Leiste mit Aufzählung, Einzug, Stern, Fett, Kursiv, fünf Leuchtstiften und Entfernen.

## 2 Entscheide (15. 11. 2026)

| Punkt | Entscheid |
| --- | --- |
| Ort | wie bisher eigene URL: https://feldinho09.github.io/lk-board-rad/, offline-fähig |
| Aus dem alten Board übernommen | nur PDF-Export (neu gebaut). Tissot-Abruf, Ranglisten-Live, Wikipedia-Abruf und alter Datenbestand entfallen |
| Alte Version | im Repository als Zweig `board-v1` erhalten. Die alten Daten bleiben im Browser unberührt (anderer Datenbankname) |
| PCS | kein automatischer Abruf und keine Einbettung als Reiter (Nutzungsbedingungen, Ziffern (f) und (g): weder automatisierte Werkzeuge noch Framing ohne schriftliche Erlaubnis; PCS hat abgelehnt). Stattdessen PCS-Knöpfe, die ein eigenes Fenster „pcs“ öffnen und wiederverwenden, sowie Chrome Split View bzw. Edge „Geteilter Bildschirm“ |

## 3 Inhalte

- **Fahrer:** werden nur für die wichtigsten Fahrer angelegt, vom Nutzer selbst. Ein Profil gilt über alle Rennen hinweg.
  - Stammdaten: Name, Nation, Team, Geburtsdatum und -ort, Wohnort, Grösse, Gewicht, Fahrertyp, Aussprache, PCS-Kennung.
  - Abschnitte in dieser Reihenfolge: **Aktuell** (zuoberst, mit Änderungsdatum), Erfolge, Person, Persönliches, Allgemein, Zitate.
- **Rennen:** Rundfahrt oder Eintagesrennen.
  - Abschnitte: Aktuell, Favoriten, Strecke, Geschichte, Statistik, Zitate.
  - Etappen mit Datum, Start, Ziel, km, Profil und Notizen.
  - Startliste mit Startnummer, Team, Nation (aus den PCS-Flaggen der eingefügten Startliste), Aussprache, PCS-Kennung, Status und einer Notiz pro Fahrer für dieses Rennen. Beim Einfügen liest das Center aus dem mitkopierten HTML die Links zu den PCS-Fahrerseiten (nur eingefügter Text, kein Abruf). Zuordnung über Linktext, Startnummer oder die Namensteile in der Kennung; die Vorschau zeigt, wie viele Links erkannt wurden. Profile ohne Kennung werden ergänzt; im Fahrer-File steht der PCS-Link als volle Adresse.
- **Fahrer von Rennen zu Rennen:** Beim Einfügen einer Startliste werden Profile über den Namen verknüpft (akzent- und reihenfolgeunabhängig). „Profil-Fahrer übernehmen“ fügt Profile hinzu, die zuletzt gefahrenen zuerst.
- **Themen:** Statistik, Geschichte, Hintergrund, Notiz und Zitat, jeweils mit Titel, Text und Quelle. Ein Thema kann mit einem Rennen, einer Etappe und mehreren Fahrern verknüpft und mit ★ hervorgehoben werden.
- **LIVE (nur Lesen):**
  - links das Feld nach Teams mit Nation und Status (Ausgeschiedene durchgestrichen), Profile markiert; Filter nach Nation,
  - Mitte Rennsituation, Fahrerkarte (★-Zeilen zuoberst, danach Aktuell, Themen, Erfolge …), darunter „Heute im Feld“ (Geburtstage heute und morgen) und „Noch unterbringen“,
  - rechts ein Block mit Etappe, Sendung (JETZT/DANACH) und Strecke (km to go, Profil, nächste Punkte mit Marschtabellen-Zeiten), darunter Rennabschnitte und Themen.
  - Ausfälle (aufgegeben, nicht gestartet, Zeitlimit, disqualifiziert) direkt auf der Fahrerkarte erfassen und zurücknehmen.
  - Aussprache: pro Rennen am Startlisten-Eintrag (auch ohne Profil), sonst aus dem Profil.
  - **Schon erwähnt:** ★-Zeilen, Themen und Punkte an der Strecke lassen sich pro Etappe als erwähnt markieren (werden blass). „Noch unterbringen“ listet ★-Themen des Rennens, ★-Punkte und ★-Zeilen der Etappennotizen, die noch nicht erwähnt sind. Markierungen sind Teil der Daten (Etappe) und reisen mit der Sicherung.
  - Tastatur: Eine Ziffer sucht die Startnummer, ein Buchstabe oder `/` sucht den Namen, `+` / `−` verstellen km to go.
  - Suche nach Startnummer öffnet zusätzlich die PCS-Fahrerseite im Fenster „pcs“ (direkt die Fahrerseite, wenn die PCS-Kennung bekannt ist – aus dem Profil oder aus den Links der eingefügten Startliste; sonst die PCS-Suche nach dem Namen). Schalter „PCS“ links, pro Gerät gemerkt. Nur ein Link, kein Abruf.
  - Rennsituation über der Fahrerkarte: Gruppen (Spitze, Verfolger, Feld …) mit Abstand und Startnummern; Klick auf einen Fahrer öffnet die Karte, „+ Nr.“ verschiebt den gewählten Fahrer in eine Gruppe.
  - Fahrerkarte zeigt die Gruppe des Fahrers.
  - „Stichworte“ (Standard): nur ★-Zeilen, „Aktuell“ und „Bei diesem Rennen“ offen, der Rest eingeklappt; Themen ohne ★ eingeklappt.
  - Schriftgrösse A− / A+ (80–160 %), pro Gerät gemerkt.
- **SRF-Programm:** Sendeablauf pro Etappe als Tabelle (Zeit, Dauer, Element, Inhalt, Wer, erledigt). Einfügen aus Excel/Word (Tab-getrennt, Spalten über die Kopfzeile erkannt), Zeiten aus Dauern fortschreiben, Ablauf einer anderen Etappe übernehmen, Summe gegen das Sendefenster. LIVE zeigt „JETZT“ und „DANACH“ mit Countdown.
- **Geographisches:** GPX-Strecke pro Etappe (alle 100 m, km ab Start), Höhenprofil mit Achse in km to go, eigene Notizen zur Region. Orte, Sehenswürdigkeiten und Natur entlang der Strecke über die Wikipedia-Geosuche (alle 4 km, Radius 5 km), eingeordnet, ausgedünnt (n pro 10 km) und mit Kurzfassung; sortiert nach km to go. Eigene Punkte (Anstieg, Sprint, Verpflegung …) dazu; Anstiege mit Länge, mittlerer Steigung (aus dem Höhenprofil berechenbar) und Kategorie, im Profil rot markiert; LIVE meldet „am Anstieg · noch x km zur Passhöhe“. Ausgeblendete Wikipedia-Punkte bleiben bei erneutem Abruf ausgeblendet. **Marschtabelle:** Tabelle des Veranstalters einfügen (km ab Start oder bis Ziel, Ort, beliebig viele Zeitspalten je Schnitt, Kopfzeile liefert die Überschriften); Zeiten kommen an Punkte gleichen Namens (± 2 km), sonst entstehen neue Punkte; Bergwertung, Sprint und Verpflegung werden am Namen erkannt. Erneutes Einfügen ersetzt die frühere Tabelle. LIVE zeigt die nächsten Punkte zum eingegebenen km-to-go-Stand.
- **Suche** (Strg K): über Fahrer (auch in den Texten), Rennen und Themen.
- **PDF:** Spickzettel pro Etappe (Sendeablauf, Punkte an der Strecke nach km to go mit Marschtabelle), Aussprache-Liste, dazu Rennabschnitte, Etappen, Startliste, Profile mit gewählten Abschnitten und Themen, jeweils wählbar.
- **Sicherung:**
  - ZIP mit Prüfsummen und offen lesbarer Fahrerliste; wird vor dem Wiederherstellen vollständig geprüft.
  - Wiederherstellungspunkte entstehen automatisch vor Startliste, PCS-Übernahme, Löschen und Wiederherstellen; die letzten 20 bleiben erhalten.
  - **Sicherungsordner für zwei Arbeitsplätze** (Chrome/Edge, File System Access API, keine Installation): Ordner wählen (z. B. OneDrive). Jedes Gerät schreibt alle 2 Minuten bei Änderungen bzw. beim Verlassen des Tabs seine eigene Datei „Rad Command Center – <Gerät>.zip“; nie die des anderen. Das Manifest enthält Gerät, letzte Änderung und zuletzt übernommenen Stand. Hat ein anderes Gerät seither selbst etwas geändert, bietet das Center den Stand zur Übernahme an (ausserhalb von LIVE als Hinweis oben, in LIVE nur als Abzeichen); Übernehmen ersetzt den Bestand nach vollständiger Prüfung, vorher Wiederherstellungspunkt. Haben beide Geräte geändert, warnt das Center vor dem Übernehmen. Nach einem Browser-Neustart muss der Ordner mit einem Klick wieder freigegeben werden.
  - Im Kopf: „Ordner ✓ hh:mm“ bzw. Hinweis „Letzte Sicherung vor x Tagen“ / „Noch keine Sicherung“, wenn ohne Ordner länger als 3 Tage nicht gesichert wurde.

## 4 Formatierung

Gespeichert wird bereinigtes HTML. Erlaubt sind nur fett, kursiv, unterstrichen, Listen, Einzug und Hintergrundfarben aus der Palette; alles andere wird beim Speichern, Einfügen und Anzeigen entfernt.

Leuchtstifte (Farben wie MotoGP, Bedeutungen für den Radsport):

| Farbe | Bedeutung |
| --- | --- |
| Gelb | Titel / Leadertrikot |
| Grün | Rekord / Bestwert |
| Blau | Statistik |
| Rot | Sturz / Ausfall |
| Orange | Hintergrund |

**Hell/Dunkel:** Umschalter oben rechts, pro Browser gemerkt. Akzent als Schrift in Hell #8a5a00 (Kontrast 5.9:1), da das MotoGP-Gelb auf Weiss nur 1.5:1 erreicht. Leuchtstifte: Text auf Leuchtstift 10–14:1, Leuchtstift gegen Dunkel ≥ 8:1; gegen Weiss nur 1.2–1.8:1, deshalb in Hell zusätzlich eine farbige Unterkante.

**Stern:** „★“ am Anfang einer Zeile oder eines Listenpunkts holt diese Zeile in LIVE nach oben und hebt sie hervor (siehe `splitStarred`).

## 5 Technik

- **Bibliotheken:** Vite, React 19, TypeScript, Dexie (IndexedDB, Datenbank `rad-command-center`), pdfmake (PDF), fflate (ZIP).
- **Offline:** eigener Service Worker; ein Update wird nur auf Klick aktiviert, nie in LIVE. Alle 15 Minuten und beim Zurückkehren zum Tab sucht das Center nach einer neuen Version.
- **Speichern:** Jeder Schreibvorgang läuft in einer Transaktion. „Gespeichert“ erscheint erst nach dem Abschluss. Gelöscht wird als Löschmarkierung.
- **Tests:**
  - Unit-Tests: Fachlogik, PCS-Erkennung, Formatierung, PDF, Sicherung.
  - Browser-Tests: der ganze Ablauf inklusive Offline-Neustart.
