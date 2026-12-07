# Tarot-Steele · Kristall-Observatorium

Spirituelle Kartenlesen-Steele für eine Portrait-Touch-Steele auf der Weihnachtsfeier. Ablauf (Konzept v2): **Für wen?** (allein oder als Gruppe) → **Legung** wählen (Drei Karten, Jahreslegung 2027, Das Kreuz, Entscheidungsweg, Keltisches Kreuz oder Wir-Legung für 2–5 Personen) → **Thema** frei oder per Themen-Tag, optional Vorname(n) → **Mischen** → **Karte für Karte** ziehen und aufdecken, jede mit eigener Deutung → **Gesamtbild** mit Leitsatz, alle Karten offen auf dem Tisch → „Wer ist als Nächstes dran?“. Danach ist alles vergessen. Keine Datenbank, keine Historie, kein Login.

Konzept: siehe [`docs/PLAN.md`](docs/PLAN.md) (Umsetzungsreihenfolge Schritt 1–7).

## Aufbau

```
apps/web          React + React Three Fiber + Vite (Kiosk-Vollbild, 3D mit automatischem 2D-Fallback)
apps/server       Node/TS + Fastify: Session-Lock im RAM, Timeouts, Zug, LLM-Proxy mit Fallback
packages/shared   Typen, Deck (78 Karten, IDs, deutsche Namen), Zod-Schemas, Timeouts
data/meanings.json 156 Kurztexte (upright/reversed), KI-generiert
scripts/          generate-meanings.ts (Offline-Neuerzeugung der Texte)
```

## Schnellstart (Entwicklung)

```bash
pnpm install
cp .env.example .env          # optional: LLM_API_KEY eintragen
pnpm dev                      # Server :8080 + Vite :5173 (Proxy auf /api)
```

Öffnen: http://localhost:5173 (Browserfenster schmal/hoch ziehen oder DevTools auf 1080×1920 stellen).

Statische Demo ohne Server: `pnpm --filter @tarot/web build:demo` → `apps/web/dist-demo`. Als claude.ai-Artifact mit der Fähigkeit `sample` veröffentlicht, holt die Demo die Deutung direkt von Claude (mit dem Konto der betrachtenden Person, ganz ohne API-Key); überall sonst nutzt sie die lokale Fallback-Deutung.

Tests: `pnpm test` (Server: Deck, Zug, Session-Lock, Timeouts, Soft-Cap, KI-Fallback, HTTP-API).

## Produktion (ein Prozess, eine URL)

```bash
pnpm install
pnpm build                    # baut apps/web/dist
pnpm start                    # Server liefert API + Web unter BASE_PATH aus
```

Wichtige Umgebungsvariablen (`.env` im Repo-Root):

| Variable | Bedeutung |
|---|---|
| `BASE_PATH` | Geheimer Pfad, z. B. `/steele-7f3k9q/`. Alles außerhalb liefert 404. |
| `PORT`, `HOST` | Standard `8080`, `0.0.0.0` |
| `LLM_PROVIDER` | `anthropic` (Standard), `openai` (auch OpenAI-kompatible Endpunkte) oder `none` |
| `LLM_API_KEY` | Bleibt nur auf dem Server. Ohne Key → lokale Fallback-Deutung. |
| `LLM_MODEL` | Standard `claude-haiku-5-5` |
| `LLM_MAX_CALLS_PER_DAY` | Budget-Deckel, danach Fallback (Standard 500) |
| `LLM_TIMEOUT_MS` | Nach dieser Zeit Fallback (Standard 12000) |

Health-Check: `GET <BASE_PATH>api/health`.

## Wie es sich verhält

- **Eine Session**: Der Server hält genau eine Session im RAM. Ein neuer Start ersetzt eine alte – ein Reload oder Absturz der Steele blockiert also nie.
- **Timeouts**: Einrichtung 3 Min., nach Ablauf der Legungszeit bleibt das Gesamtbild 60 s stehen, Fehler 30 s → danach Ruhezustand.
- **Nichts bleibt liegen**: Beim Übergang in den Ruhezustand wird die Session verworfen. Eine verspätete KI-Antwort einer beendeten Session wird nicht ausgeliefert. Thema und Deutung werden nicht geloggt.
- **Ein KI-Call pro Session**: Der Server zieht beim Konfigurieren alle Karten verdeckt und startet sofort die Deutung im Hintergrund (je Karte 3–4 Sätze, Gesamtbild, Leitsatz; `max_tokens` wächst mit der Kartenzahl). Die Person deckt die Karten nacheinander auf, ohne zu warten. Fehler, Timeout oder Budget-Ende → ausführliche Fallback-Deutung aus `meanings.json` plus Positions- und Farbtexten.
- **Soft-Cap je Legung** (6 Min. bei drei Karten bis 18 Min. beim Keltischen Kreuz), Hinweis eine Minute vorher; ohne Berührung für 3 Min. geht die Steele in den Ruhezustand.
- **3D/2D**: FPS-Wächter schaltet bei dauerhaft < ~30 fps auf 2D und merkt sich das (localStorage). URL-Parameter: `?render=2d`, `?render=3d` (setzt gemerkten Fallback zurück), `?fallback=off` (Wächter aus, nur zum Testen).
- **Audio**: prozedurales Ambient per WebAudio (keine Datei), startet mit der ersten Berührung; Mute-Knopf oben rechts, gemerkt in localStorage.

## Steele einrichten (Windows-Mini-PC, Portrait)

1. Windows-Anzeige auf **Hochformat** drehen, Skalierung 100–150 %.
2. Server auf einem internen Host betreiben (oder direkt auf dem Mini-PC). Dauerbetrieb z. B. mit [NSSM](https://nssm.cc) als Dienst: `nssm install TarotSteele "C:\Program Files\nodejs\node.exe"` mit Argumenten `node_modules\tsx\dist\cli.mjs apps\server\src\main.ts` und Arbeitsverzeichnis = Repo; Umgebungsvariablen über `.env`.
3. Edge im Kiosk-Modus starten (Autostart-Verknüpfung):
   ```
   msedge.exe --kiosk "https://intern.example/steele-7f3k9q/" --edge-kiosk-type=fullscreen --no-first-run --autoplay-policy=no-user-gesture-required
   ```
   (Chrome: `chrome.exe --kiosk --app=... --autoplay-policy=no-user-gesture-required`)
4. Bildschirmtastatur: Windows-Einstellung „Bildschirmtastatur anzeigen, wenn keine Tastatur angeschlossen ist“ aktivieren.
5. Energiesparen und Bildschirmschoner aus, Windows-Updates außerhalb der Feier.

## Feier-Checkliste

- [ ] Interne URL vom Steele-PC erreichbar, `api/health` liefert `ok: true`
- [ ] LLM-Key nur in der Server-`.env`, Budget-Deckel gesetzt; `llm` im Health-Check zeigt den Anbieter
- [ ] Ambient-Lautstärke am Gerät + Mute getestet
- [ ] 3D vs. Fallback auf dem echten Gerät angeschaut (bei Ruckeln greift der Fallback automatisch; sonst `?render=2d` fest setzen)
- [ ] Happy Path + Abbrechen in jeder Phase
- [ ] ~30 Min. Durchlauf mit vielen Sessions (Speicher bleibt flach, keine Geister-Deutung)

## Kartenbedeutungen neu erzeugen

`data/meanings.json` ist KI-generiert. Neu erzeugen (alle oder einzelne Karten):

```bash
LLM_API_KEY=... pnpm generate:meanings
LLM_API_KEY=... pnpm generate:meanings major-13 kelche-05
```

## Kartenbilder

Rider–Waite–Smith (Pamela Colman Smith, 1909), in den meisten Ländern gemeinfrei. Die Scans stammen aus dem npm-Paket `@cometpisces/tarot-kit-images` (Hinweise in `docs/cards-image-license.md`), umbenannt auf die Karten-IDs und als JPG komprimiert. Für eine öffentliche oder kommerzielle Nutzung bitte die Rechtslage im eigenen Land prüfen.

## Bewusst nicht in v1

Datenbank/Historie, QR-Mitnahme, Mikrofon/TTS, SSO, Admin-UI, Multi-Steele-Sync, eigenes Deck.
