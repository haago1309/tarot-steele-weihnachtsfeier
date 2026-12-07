# Log: Loop „Tarot-Steele für die Weihnachtsfeier“

## Runde 1 (7.12.2026, vormittags)

**Bestandsaufnahme**
- Code liegt in `haago1309/tarot-steele` (das Projekt-Repo `tarot-steele-weihnachtsfeier` ist leer). Basis `feat/steele-v1`, PR #1 offen.
- Stand: Tests (23), Typecheck, Build und `pnpm audit` grün. Der Loop-Text nannte `localhost:3000` und 127.0.0.1, der Code nutzte `0.0.0.0:8080`.
- Lücken nach Risiko: offener Server im Netz, Freitext und Namen an die KI, ungeprüfte KI-Ausgabe, schwere Kartentexte und Arbeitsthemen, schwacher Kiosk-Schutz, kein Stundenlimit/Schalter, Log mit API-Antworttext, keine Header.

**Entscheidungen (Oliver)**
- Keine Texteingaben an der Steele, nur Themen-Tags; Gruppen wählen die Personenzahl.
- Feier am Freitag, **Freeze heute**. Server im Firmennetz, Steele ist ein Windows-Rechner mit Browser. Port frei wählbar → 8790.
- Inaktivität 60 s statt 90 s. Zielzeiten wie im vorherigen Prototyp.
- KI-Einwilligung gestrichen (keine Personendaten an die KI), dafür Hinweis „Deutung mit KI“ auf dem Startbildschirm.
- Möglicherweise kein API-Key: Die Deutung ohne KI bekommt beim Erlebnis Vorrang.

**Umgesetzt**: siehe `docs/sicherheitsbericht.md` Abschnitt 1–2 und PR-Beschreibung.

**Prüfung**: `pnpm test` (Server, Leitplanken), `scripts/redteam.mjs` (Browser), Visual Review per Screenshots (Hochformat 1080×1920 skaliert).

## Verworfene Ideen

- **Namen der Gäste** (für persönliche Ansprache): verworfen, Datenschutz und Injection.
- **Freitext mit Filter**: verworfen, eine Wortliste fängt nie alles, und die Bildschirmtastatur ist ein Kiosk-Ausweg.
- **Einwilligungsabfrage vor der KI**: gebaut, dann gestrichen (ohne Personendaten unnötig, kostet Zeit an der Steele).
- **Server nur auf 127.0.0.1**: passt nicht zum Aufbau (Server im Netz). Ersatz: Steele-IP-Allowlist plus Firewall.
- **Admin-Endpunkt für den KI-Schalter**: verworfen, wäre neue Angriffsfläche. Ersatz: Datei `KI-AUS` auf dem Server.
- **Neues 3D-Modell eines Kartenleseraums**: aus Zeitgründen nur Farben, Licht und Kerzen statt Kristallen geändert.
- **Musik**: nein, nur das vorhandene leise Ambient mit Ton-aus-Knopf (Lautstärke gesenkt).

## Gate Hardware (offen)

Oliver testet eine ganze Legung auf der echten Steele (Runbook Abschnitt 2). Befunde fließen in eine letzte Runde.

## 2026-12-07, Klassiker-Themen

Oliver wünscht greifbare Klassiker in den ersten fünf Themen. Umgesetzt: Einzel Beruf & Berufung, Geld & Fülle, Liebe & Herz, Familie & Freunde, Mein 2027; Gruppe Zusammenarbeit, Neue Projekte, Gemeinsamer Erfolg, Unser 2027, Was uns verbindet. Prompt erlaubt diese Themen nur allgemein und positiv. Tabuprüfung: „Karriere“, „Geld“, „Finanzen“ entfernt, Konkretes (Gehalt, Kündigung, Schulden, Lotto, Reichtum …) bleibt. 53 Server-Tests grün, Typecheck grün.

## 2026-12-07, Einfache Sprache

Oliver: Texte teils schwer zu verstehen. Alle 78 Kartentexte neu (kurz, ohne Jargon, ohne du/ihr), Bild-Sätze für die Hauptkarten, Kombinationen ohne „Element/Arkana/Hofkarte“, Schlusssätze der Themen gekürzt, Positions-Hinweise („Diese Karte zeigt …“) und einige Bildschirmtexte vereinfacht. KI-Prompt verlangt einfache Sprache. Neuer Test „Einfache Sprache“. 55 Server-Tests grün.

## 2026-12-07, Zusammenhang

Oliver: Deutung wirkt zusammenhanglos. Klassische Deutung erzählt jetzt eine Geschichte (Frage, Übergänge mit Bezug auf die vorige Karte, Gesamtbild mit Kartennamen und einer Botschaft). KI-Prompt verlangt dasselbe. Neuer Test „Zusammenhang“. 56 Tests grün.

## 2026-12-07, Feier ohne KI

Oliver: keine API, die klassische Deutung reicht. `LLM_PROVIDER` hat jetzt den Standard `none`. Runbook: Key, Ausgabenlimit und Widerruf entfallen. Der Hinweis auf dem Startbildschirm hängt vom Server ab („mit KI“ nur bei aktiver KI). Der KI-Code bleibt drin (risikoärmer als ein Ausbau vor dem Freeze).

## 2026-12-07, Button-Kontrast

Oliver: Buttons je nach Hintergrund schwer lesbar. Alle Bedienelemente haben jetzt einen halbtransparenten Samt-Untergrund (78–82 % Deckkraft), Goldrand und Textschatten. Rechnerischer Kontrast Text/Untergrund selbst vor reinem Weiß ≥ 5:1 (WCAG AA 4,5:1), auf dem dunklen Raum > 10:1. Stil wie vorher, nur kräftiger.

## 2026-12-07, 3D-Stapel zurück

Oliver sah den 2D-Stapel statt 3D. Wahrscheinliche Ursache: der Weichzeichner (backdrop-filter) der neuen Buttons über der WebGL-Szene drückte die Bildrate unter den FPS-Wächter (30 fps), der dann dauerhaft auf 2D umschaltete. Weichzeichner entfernt, Deckkraft auf 82 % erhöht (Kontrast vor Weiß weiter ≥ 5:1). Speicher-Schlüssel des Fallbacks auf `tarot.render.v2` umbenannt, damit gemerkte 2D-Fallbacks einmal zurückgesetzt werden.

## 2026-12-07, Abwechslung im Schluss

Oliver las dreimal denselben Schlusssatz. Der Schluss hängt jetzt an den Karten: Rat je Richtung der letzten Karte (3 je Richtung) plus ihr Stichwort, dazu ein von 3 Schlusssätzen bei den Themen auf dem ersten Screen. Test: 100 Beruf-Legungen ergeben über 20 verschiedene Schlüsse.
