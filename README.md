# Tarot-Steele · Kartenleseraum

Tarot-Steele für die Weihnachtsfeier: ein Kartenleseraum mit einem Hauch Winter, gedacht für Runden von etwa vier Kolleginnen und Kollegen an einem Touch-Bildschirm. Ablauf: **Für wen?** (Runde oder ich) → **Wie viele seid ihr?** → **Legung** (Eine Karte für jede:n, Drei Lichter für die Rauhnächte, Wir-Legung; allein: Drei Karten, Jahreslegung 2027, Das Kreuz, Entscheidungsweg, Keltisches Kreuz) → **Thema** per Tipp oder ohne → **gemeinsam mischen** (jede Person tippt einmal) → **Karte für Karte** ziehen und aufdecken → **Gesamtbild** → „Wer ist als Nächstes dran?“. Keine Texteingaben, keine Datenbank, nichts wird gespeichert.

Für den Einsatz: [`docs/runbook-weihnachtsfeier.md`](docs/runbook-weihnachtsfeier.md). Sicherheit: [`docs/sicherheitsbericht.md`](docs/sicherheitsbericht.md). Deutungen: [`docs/deutungs-leitplanken.md`](docs/deutungs-leitplanken.md). Tests: [`docs/testbericht.md`](docs/testbericht.md).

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
cp .env.example .env          # Standard: ohne KI (LLM_PROVIDER=none)
pnpm dev                      # Server :8790 + Vite :5173 (Proxy auf /api)
```

Öffnen: http://localhost:5173 (Browserfenster schmal/hoch ziehen oder DevTools auf 1080×1920 stellen).

Statische Demo ohne Server: `pnpm --filter @tarot/web build:demo` → `apps/web/dist-demo`. Als claude.ai-Artifact mit der Fähigkeit `sample` veröffentlicht, holt die Demo die Deutung direkt von Claude (mit dem Konto der betrachtenden Person, ganz ohne API-Key); überall sonst nutzt sie die lokale Fallback-Deutung.

Tests: `pnpm test` (Server, Leitplanken, Sicherheit). Browser-Red-Team: `pnpm build && node scripts/redteam.mjs` (braucht Playwright).

## Produktion (ein Prozess, eine URL)

```bash
pnpm install
pnpm build                    # baut apps/web/dist
pnpm start                    # Server liefert API + Web unter BASE_PATH aus
```

Wichtige Umgebungsvariablen (`.env` im Repo-Root, Vorlage `.env.example`):

| Variable | Bedeutung |
|---|---|
| `HOST`, `PORT` | Standard `127.0.0.1`, `8790`. Im Firmennetz `HOST=0.0.0.0` |
| `STEELE_IPS` | Pflicht, wenn `HOST` nicht lokal ist: IP(s) der Steele. Alle anderen bekommen 403 |
| `SERVER_NAMES` | Name/IP, unter dem die Steele den Server aufruft (Schutz gegen DNS-Rebinding) |
| `LLM_PROVIDER` | `none` (Standard, Feier 2026 ohne KI), `anthropic` oder `openai` |
| `LLM_API_KEY` | Bleibt nur auf dem Server. Ohne Key → klassische Deutung |
| `LLM_MODEL` | Standard `claude-haiku-5-5` |
| `LLM_MAX_CALLS_PER_HOUR` / `_PER_DAY` | Budget, danach klassisch (Standard 60 / 300) |
| `LLM_TIMEOUT_MS` | Danach klassisch (Standard 10000) |
| `KI_AUS_DATEI` | KI-Schalter: Liegt die Datei vor (Standard `KI-AUS` im Repo), ist die KI sofort aus |

Health-Check: `GET <BASE_PATH>api/health`.

## Wie es sich verhält

- **Eine Session** im RAM; ein neuer Start ersetzt eine alte. Nach 60 s ohne Berührung und nach jeder Legung ist alles vergessen.
- **Höchstens ein KI-Call pro Legung**, im Hintergrund gestartet; Fehler, Timeout, Budget oder Schalter → klassische Deutung ohne sichtbaren Hinweis.
- **Leitplanken**: KI-Texte werden bereinigt (kein HTML/Links), gekürzt und gegen Tabuthemen geprüft, siehe `docs/deutungs-leitplanken.md`.
- **Klassische Deutung** mit Winterbotschaften, Kartenpaaren, Elementen und Schluss je Thema (`packages/shared/src/combine.ts`, `reading.ts`).
- **3D/2D**: FPS-Wächter schaltet bei Ruckeln auf 2D. URL-Parameter: `?render=2d`, `?render=3d`, `?fallback=off`, `?idle=<Sekunden>` (nur zum Testen).
- **Audio**: leises prozedurales Ambient, Ton-aus-Knopf oben rechts.

## Steele einrichten

Siehe Runbook. Dateien: `ops/windows/` (Edge-Richtlinien, Kiosk-Start, Geräte-Einstellungen, Server als Dienst), `ops/macos/` (Server per launchd).

## Kartenbedeutungen neu erzeugen

`data/meanings.json` war ursprünglich KI-generiert und wurde für die Feier von Hand überarbeitet (heikle Karten, keine Arbeits- oder Geldthemen). **Neu erzeugen überschreibt diese Fassung**; danach muss `pnpm test` (Leitplanken) wieder grün sein:

```bash
LLM_PROVIDER=anthropic LLM_API_KEY=... pnpm generate:meanings
LLM_PROVIDER=anthropic LLM_API_KEY=... pnpm generate:meanings major-13 kelche-05
```

## Kartenbilder

Rider–Waite–Smith (Pamela Colman Smith, 1909), in den meisten Ländern gemeinfrei. Die Scans stammen aus dem npm-Paket `@cometpisces/tarot-kit-images` (Hinweise in `docs/cards-image-license.md`), umbenannt auf die Karten-IDs und als JPG komprimiert. Für eine öffentliche oder kommerzielle Nutzung bitte die Rechtslage im eigenen Land prüfen.

## Bewusst nicht in v1

Datenbank/Historie, QR-Mitnahme, Mikrofon/TTS, SSO, Admin-UI, Multi-Steele-Sync, eigenes Deck.
