# Spirituelle Kartenlesen-Steele — Konzept & Umsetzungsplan

> Stand: Grilling-Session abgeschlossen und bestätigt („JA“).

## Produkt (festgelegt)

| Thema | Entscheidung |
|-------|----------------|
| Ton | Spaß als sicherer Rahmen, Tiefe in der Deutung; anonymer Tempel (kein benannter Host) |
| Dauer | ~5 Min. Soft-Cap pro Session |
| Person | Eine Fokusperson; Gruppe = Publikum |
| Legung | Wahl: Situation/Herausforderung/Rat **oder** Vergangenheit/Gegenwart/Zukunft |
| Dialog | Eine optionale Themenfrage, Skip erlaubt |
| Deck | Volles Tarot (78), inkl. **reversed** |
| Deutung | 1× KI-Call (ausgewogen, token-arm); Tap-Details aus lokal generierten Texten |
| Ende | Foto-Finish-Screen → Timeouts → Idle; **keine** Mitnahme-URL / keine DB-Historie |
| Hardware | Portrait-Touch-Steele (Windows-Mini-PC, Netz); **Eingabe = Tippen** |
| Audio | Ambient + Mute, kein Pflicht-Dialekt/TTS |
| Hosting | Website, bevorzugt **Intranet** (öffentlich optional); geheime URL, kein Login |
| Backend | Kleine Loop im RAM (Session-Lock, Timeouts, Draw, LLM/Fallback); **kein Supabase** |
| Stack | React + React Three Fiber + Node/TypeScript |
| Look | Kristall/Observatorium in 3D; automatischer **2D-Fallback** bei schwacher Performance |
| Kartenbilder | Public-Domain Rider–Waite |
| Bedeutungstexte | 100 % KI-generiert (offline-Skript), nicht manuell gepflegt |

---

## 1. Erlebnis in einem Satz

An der Portrait-Steele betritt eine Fokusperson einen kristallinen Observatoriums-Raum, wählt eine Legungsart, gibt optional ein Thema ein, sieht drei Tarotkarten (inkl. reversed) fliegen und legen, bekommt eine kurze KI-Deutung, kann Karten antippen für Details, fotografiert das Finish — dann ist die Session tot und die nächste Person kann.

---

## 2. Session-State-Maschine

Nur **eine** aktive Session im Backend-RAM.

| Phase | UI | Timeout (Vorschlag) | Escape |
|-------|-----|---------------------|--------|
| `idle` | Magischer Raum, CTA „Lesung beginnen“ | — | — |
| `mode` | Zwei Modi wählen | 60s → idle | Abbrechen |
| `theme` | Thema tippen + Skip | 90s → idle | Skip / Abbrechen |
| `drawing` | 3D-Animation Zug/Flug | max ~20s Animation | kein Input nötig |
| `reveal` | 3 Karten schweben + Kurzdeutung lädt/steht | 5 min Soft-Cap Gesamt | Tap Karte / Beenden |
| `finish` | Foto-Finish (groß, ruhig) | 45–60s → idle | „Nächste Person“ |
| `error` | Freundlicher Fehler + Fallback-Deutung oder Neustart | 30s | Zurück zu idle |

**Memory-Regeln:** Bei jedem Übergang nach `idle` (inkl. `error→idle`) Session-Objekt verwerfen; kein Thema/keine Deutung in der UI zurücklassen. Reload mitten in der Session → Backend kennt Session nicht → Idle.

**Soft-Cap:** Ab Start ~5 Minuten sanfter Hinweis, dann Finish erzwingen.

---

## 3. Legungslogik

**Modus A — Lage:** Situation / Herausforderung / Rat  
**Modus B — Zeit:** Vergangenheit / Gegenwart / Zukunft  

**Zug (Server):**

1. Deck = 78 Rider–Waite-IDs  
2. Fisher–Yates shuffle  
3. Drei Karten ziehen  
4. Pro Karte `reversed: true | false` (z. B. 50/50)  
5. Client erhält nur diese drei Karten + Metadaten  

**Tap-Detail:** aus `meanings.json` (upright/reversed), 1–2 Sätze, 0 Live-Tokens.

**KI-Call (einmalig):** Nach dem Zug. Input: Modus, gekürztes Thema, drei Mal (Name DE, Position, reversed, ein Stichwort). Output strukturiert: drei Kurzabsätze + ein Schlusssatz; `max_tokens` fest. Bei Fehler → Template aus lokalen Bedeutungen.

---

## 4. UI / 3D

- **Idle/Raum:** Kaltes Observatorium (Stein, Glas, Mondlicht), Portrait 9:16.  
- **Tisch + Stapel;** Karten als Textured Planes (PD-Art).  
- **Flug:** Stapel → Positionen mit Easing; reversed = 180° um Z.  
- **Performance:** FPS-Überwachung → automatischer 2D-Fallback.  
- **Audio:** Loop-Ambient, Mute in `localStorage`.  
- **Foto-Finish:** Hoher Kontrast, große Karten, Kurztext lesbar, wenig Motion.  
- **Touch:** Große Hit-Areas, OS-Tastatur für Thema.

---

## 5. Architektur

```
apps/web          React + R3F + Vite (Kiosk-Fullscreen)
apps/server       Node/TS Loop (Session, Draw, LLM-Proxy, Timeouts)
packages/shared   Types, Card-IDs, Zod-Schemas
data/             meanings.json (offline generiert), Karten-Asset-Map
```

**Server-Endpunkte (minimal):**

- `POST /session/start`
- `POST /session/:id/mode`
- `POST /session/:id/theme` (oder skip)
- `POST /session/:id/draw`
- `POST /session/:id/interpret`
- `POST /session/:id/end`
- `GET /health`

**Kein DB.** Session-Map im Speicher + TTL-Janitor.  
**LLM:** Interface `interpret(input)`; Env `LLM_PROVIDER` + Key.  
**Content-Gen:** Einmaliges Skript → `meanings.json` (156 Kurztexte).

**Deploy:** Interne URL auf Firmen-Host; Steele: Edge/Chrome Kiosk → URL Vollbild.

---

## 6. Umsetzungsreihenfolge

1. Skeleton — Monorepo, shared Types, Server-Session-Lock + Timeouts, Dummy-UI-Phasen  
2. Deck-Pipeline — PD-Assets + IDs + Generate-Skript `meanings.json`  
3. Draw + Interpret — Zug, ein LLM-Call, Fallback, Tap-Panel  
4. 3D-Szene v1 — Raum, Tisch, Flug, Reveal; FPS-Test am Mini-PC  
5. 2D-Fallback — Feature-Detect / FPS-Gate  
6. Polish — Ambient, Mute, Foto-Finish, Copy, Fehlerzustände, Soft-Cap  
7. Deploy intern + Kiosk-Checkliste  

---

## 7. Feier-Checkliste (Ops)

- [ ] Interne URL vom Steele-PC erreichbar  
- [ ] LLM-Key nur serverseitig, Budget-Cap  
- [ ] Ambient-Lautstärke + Mute getestet  
- [ ] 3D vs. Fallback auf echtem Gerät  
- [ ] Happy Path + Abbruch in jeder Phase  
- [ ] ~30 Min. Durchlauf: viele Sessions, kein Memory-Leak / Geister-Deutung  

---

## 8. Bewusst nicht in v1

Supabase/Historie, QR-Mitnahme, Mikro/TTS-Pflicht, Dialekt-Pflicht, SSO, Admin-UI, Multi-Steele-Sync, eigenes Designer-Deck.