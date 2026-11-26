# Abnahmebericht – Rad Command Center 2.0

Stand: 15. November 2026. Geprüft mit Chromium (Playwright, headless) gegen den Produktions-Build sowie mit Unit-Tests (Vitest).

| Prüfung | Stand | Nachweis |
| --- | --- | --- |
| Rennen anlegen (Rundfahrt mit Etappen und Daten, Eintagesrennen) | ✅ | Unit + Browser |
| PCS-Startliste einfügen; Namen lesbar („HIRSCHI Marc“ → „Marc Hirschi“), Partikel korrekt, Profile über den Namen verknüpft | ✅ | Unit + Browser |
| Startliste erneut einfügen: Notizen und Status bleiben, Nachmeldungen und neue Nummern werden übernommen, Entfernen nur auf Wunsch | ✅ | Unit |
| Profil aus der Startliste anlegen; Stammdaten und Abschnitte bearbeiten; „Aktuell“ mit Änderungsdatum | ✅ | Unit + Browser |
| Formatierung wie MotoGP: schwebende Leiste, Leuchtstift mit Bedeutung, Stern, Aufzählung, Einzug | ✅ | Browser (Leuchtstift und Stern gespeichert), Unit (Bereinigung) |
| PCS-Fahrerseite einfügen: nur leere Felder und Abschnitte; eigene Angaben bleiben | ✅ | Unit + Browser |
| PCS-Knöpfe öffnen ein eigenes Fenster „pcs“; keine Einbettung, kein automatischer Abruf | ✅ | Browser |
| Profile von Rennen zu Rennen übernehmen (ein Profil, mehrere Rennen) | ✅ | Unit + Browser |
| Themen mit Rennen-, Etappen- und Fahrerbezug, ★ hervorgehoben | ✅ | Unit + Browser |
| LIVE: Startnummer oder Name tippen, Fahrerkarte mit ★ zuoberst, Etappe und Themen rechts | ✅ | Browser |
| Suche über alles (Strg K), akzentunabhängig, auch in Texten | ✅ | Unit + Browser |
| PDF mit wählbaren Inhalten | ✅ | Unit (Inhalt) + Browser (Datei) |
| Sicherung herunterladen, prüfen, wiederherstellen; Wiederherstellungspunkte | ✅ | Unit + Browser |
| Start ohne Internet mit allen Daten | ✅ | Browser |
| SRF-Programm: Tabelle einfügen (mit/ohne Kopfzeile), Zeiten aus Dauern, laufende Zeile, Ablauf übernehmen, verschieben | ✅ | Unit + Browser |
| Geographisches: GPX, Höhenprofil, Wikipedia-Orte nach km to go (Abruf im Browsertest simuliert), Ausblenden bleibt, Sicherung enthält Strecke und Punkte | ✅ | Unit + Browser |
| Rennsituation in LIVE: Gruppen, Abstand, Startnummern, Klick öffnet Fahrer, Gruppe auf der Karte, schnelle Eingaben gehen nicht verloren | ✅ | Unit + Browser |
| Tasten + / − verstellen km to go (auch schnell hintereinander) | ✅ | Unit + Browser |
| Anstiege mit Länge, Steigung aus Höhenprofil, Kategorie | ✅ | Unit |
| LIVE: Stichworte (Rest eingeklappt), Schriftgrösse A− / A+ | ✅ | Browser |
| PDF-Spickzettel pro Etappe | ✅ | Unit |
| Startliste: PCS-Kennungen aus den mitkopierten Links, Profil ergänzt, bleibt bei erneutem Einfügen ohne Links | ✅ | Unit + Browser |
| LIVE: Startnummer suchen öffnet direkt die PCS-Fahrerseite im Fenster „pcs“, Namenssuche nicht | ✅ | Browser (PCS lokal simuliert) |
| Sicherungsordner: jedes Gerät eigene Datei, neuerer Stand des anderen angeboten und übernommen, Warnung bei Änderungen auf beiden | ✅ | Unit (Ordner im Speicher) + Browser (Ordnerwahl sichtbar, Hinweis „Noch keine Sicherung“) |
| Marschtabelle: km ab Start/bis Ziel, Zeitspalten mit Überschrift, Art am Namen, Zeiten an bestehende Punkte, Ersetzen | ✅ | Unit + Browser |
| Schon erwähnt / Noch unterbringen (pro Etappe) | ✅ | Unit + Browser |
| Nation aus PCS-Flaggen, Filter in LIVE, Profil ergänzt | ✅ | Unit + Browser |
| Geburtstage heute/morgen; Ausfall in LIVE; Aussprache pro Rennen, Aussprache-Liste im PDF | ✅ | Unit + Browser |
| Hell-Ansicht: umschalten, bleibt nach Neuladen | ✅ | Browser |
| Keine Programmfehler im Browser während des ganzen Ablaufs | ✅ | Browser |

Offen bzw. nicht geprüft:
- Sicherungsordner mit echtem OneDrive-Ordner und zwei Geräten: nur mit nachgebautem Ordner geprüft (Ordnerwahl lässt sich im Browsertest nicht bedienen).
- Marschtabelle und PCS-Flaggen mit echten Kopien (Roadbook-PDF, PCS-Seite): nur mit nachgebauten Daten geprüft.
- Wikipedia-Abruf im Browsertest simuliert; echter Abruf manuell an einer Strecke Lausanne–Aigle geprüft.
- Darstellung in Firefox und Safari (Hauptbrowser ist Chrome/Edge).
- Echte, vollständige PCS-Kopien sind nur lokal geprüft; im Repository liegen erfundene Beispiele im PCS-Aufbau.
