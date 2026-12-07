# Sicherheitsbericht Tarot-Steele

Stand: 7.12.2026 (Freeze). Branch `claude/steele-weihnachtsfeier` auf Basis von `feat/steele-v1` (PR #1).
Rollen: Security Engineer, Red Team. Einsatz: Server im Firmennetz, Steele = Windows-Rechner mit Edge im Kiosk.

## 1. Review von PR #1 (Fokus Sicherheit)

| # | Fund | Risiko | Fix |
|---|---|---|---|
| 1 | Server lauscht standardmäßig auf `0.0.0.0`, Schutz nur über einen „geheimen Pfad“ (`BASE_PATH`) | hoch: jede Person im Firmennetz kann Legungen starten, KI-Kosten auslösen, laufende Legungen übernehmen | Standard `127.0.0.1`. Im Netz Pflicht-Allowlist `STEELE_IPS` (sonst startet der Server nicht), Loopback immer erlaubt. Zusätzlich Firewall-Regel im Runbook |
| 2 | Freitext-Thema und Vornamen gehen an die KI | hoch: Prompt-Injection, Fragen zu Kollegen, personenbezogene Daten bei Anthropic | Keine Texteingaben mehr (Entscheidung Oliver). Nur feste Themen-IDs, Personenzahl. Schema `.strict()` lehnt alle anderen Felder ab |
| 3 | KI-Ausgabe wird nur auf JSON-Form geprüft | mittel: Links, Markdown, Steuerzeichen, beliebige Länge, Tabuthemen auf dem Schirm | `sanitizeText` (Steuer-/Bidi-Zeichen, HTML, Links, Domains, Markdown raus, Längen-Deckel) und `findTaboo` je Abschnitt mit Ersatz durch klassische Deutung |
| 4 | Prompt verlangt „Nenne Namen von Personen“ | mittel | Entfernt. Neuer Prompt mit Tabuliste, heiklen Karten, Daten-Block `<legung>` |
| 5 | Fehler der KI-API werden mit bis zu 200 Zeichen Antworttext geloggt | mittel: Inhalte oder Echo von Anfragedaten im Log | Nur noch HTTP-Status bzw. „Zeitlimit“ im Log (`LlmHttpError`) |
| 6 | Keine Sicherheits-Header, keine CSP | mittel | CSP (`default-src 'self'`, `connect-src 'self'`, `frame-ancestors 'none'`, `form-action 'none'`), `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Permissions-Policy` ohne Kamera/Mikrofon/Standort |
| 7 | Kein Schutz gegen fremde Webseiten (CSRF/DNS-Rebinding) | mittel: eine Webseite im Browser eines Kollegen könnte die API ansprechen | Host-Allowlist (`SERVER_NAMES`, 421 bei fremdem Host), Origin-Prüfung bei POST (403) |
| 8 | Nur Tagesbudget (500), kein Stundenlimit, kein Not-Aus | mittel: Kosten | Stundenlimit (Standard 60), Tagesbudget 300, Datei-Schalter `KI-AUS` ohne Neustart, Timeout 10 s |
| 9 | Themen-Tags „Beruf & Karriere“, „Liebe & Beziehung“ | mittel: Arbeitsthemen am Arbeitsplatz | Auf Olivers Wunsch wieder Klassiker vorn (Beruf & Berufung, Geld & Fülle, Liebe & Herz, Familie & Freunde), aber positiv und allgemein formuliert; Prompt verbietet Vorhersagen, Konkretes (Gehalt, Kündigung, Chef, Schulden, Trennung, Gesundheit) bleibt in der Tabuprüfung. Restrisiko: Klassiker laden eher zu persönlichen Gesprächen ein |
| 10 | Kartentexte mit „Trauer“, „Herzschmerz“, „Tiefpunkt“, „Unheil“, „Abhängigkeiten“, „Geld, Gesundheit“, „Teamarbeit hakt“ | mittel: ängstigend/bloßstellend | 60 Texte überarbeitet, Test über alle 156 Texte |
| 11 | Kiosk-Schutz nur Kontextmenü und `gesturestart` | mittel | `kiosk.ts`: Tastenkürzel, Drag & Drop, Auswahl, Kopieren/Einfügen, Strg+Mausrad, Mehrfinger-Gesten, Mittelklick, Zurück-Navigation, `window.open`, Links, Druck. Dazu Edge-Richtlinien (`ops/windows/edge-kiosk-policies.reg`) |
| 12 | Inaktivität 3 Minuten | niedrig | 60 s (Oliver), danach Server-Legung verworfen |
| 13 | Fastify-4xx (z. B. zu großer Body) wurden als 500 beantwortet | niedrig | Status wird durchgereicht, Body-Limit 1 KB |
| 14 | Unbehandelte Fehler im Browser sichtbar | niedrig | Error-Boundary mit ruhigem Bildschirm und Neuladen, globale Fehler unterdrückt |

Unverändert gut in PR #1: eine Session im RAM, kein Speichern, keine Datenbank, Zufall über `crypto.randomInt`, höchstens ein KI-Call pro Legung, keine Geister-Deutung nach Abbruch, Rendering als React-Text (kein `innerHTML`).

## 2. Umgesetzte Maßnahmen gegen die Anforderungen

### Kiosk und Gerät
| Anforderung | Status |
|---|---|
| Kiosk-Modus, Vollbild, keine Adressleiste/Tabs/DevTools | Runbook: Edge Zugewiesener Zugriff oder `steele-start.cmd` (`--kiosk --edge-kiosk-type=fullscreen`), Richtlinie `DeveloperToolsAvailability=2` |
| Keine Wege aus der App | Seite: `kiosk.ts` (getestet). Browser: Richtlinien für Drucken, Downloads, Datei-Dialoge, URL-Allowlist nur Server-Adresse. System: Zugewiesener Zugriff sperrt Alt+Tab, Startmenü, Taskleiste. **Nicht auf echter Hardware geprüft** |
| Eigener Benutzer ohne Admin, Benachrichtigungen, Sperre, Ruhezustand aus | Runbook + `steele-geraet-einrichten.ps1`. **Nicht auf echter Hardware geprüft** |
| Rücksprung nach Inaktivität und nach jeder Legung, Zustände gelöscht | 60 s, getestet. Nach „Beenden“/Ablauf des Gesamtbilds Ruhezustand, getestet |
| Autostart, Neustart bei Absturz | Browser: Kiosk/`steele-start.cmd`-Schleife. Server: NSSM bzw. launchd. App erholt sich nach Server-Neustart von selbst (getestet). Autostart selbst **nicht auf echter Hardware geprüft** |

### Netzwerk
| Anforderung | Status |
|---|---|
| Server nur an 127.0.0.1 | **Angepasst**: Server läuft im Firmennetz (Entscheidung Oliver). Stattdessen Pflicht-Allowlist der Steele-IP in der App und Firewall-Regel. Ohne `STEELE_IPS` startet der Server im Netz nicht |
| Ausgehend nur KI-API | Server spricht nur `api.anthropic.com`. Browser: CSP `connect-src 'self'`, URL-Allowlist |
| Ohne Netz voll funktionsfähig, keine Fehlermeldung | KI-API weg → klassische Deutung ohne Hinweis (getestet). Ohne Firmennetz zwischen Steele und Server geht es nicht (Server ist nötig) |

### API-Key und Kosten
| Anforderung | Status |
|---|---|
| Key nur serverseitig, nie im Browser/Repo | Nur in `.env` (gitignored). Bundle, Logs und Antworten geprüft (siehe 3) |
| Eigener Key mit Ausgabenlimit, Widerruf nach dem Event | Runbook Abschnitte 0 und 5 |
| Höchstens eine Anfrage pro Legung, Mehrfachtipp-Sperre, Stundenlimit, Zeitlimit | umgesetzt und getestet |
| KI-Schalter ohne Neustart | Datei `KI-AUS`, getestet |

### KI-Deutung, Datenschutz, Abhängigkeiten
| Anforderung | Status |
|---|---|
| Texteingaben | Keine mehr. Injection-Tests auf API-Ebene: Freitext-Felder werden mit 400 abgelehnt |
| Ausgabe nie als HTML, Länge begrenzt | umgesetzt und getestet |
| Leitplanken im Prompt und als Prüfung | `docs/deutungs-leitplanken.md` |
| Hinweis „zur Unterhaltung, keine Beratung“ | Startbildschirm |
| Hinweis mit Wahl vor KI-Deutung | **Bewusst gestrichen** (Entscheidung Oliver): Es gehen keine personenbezogenen Daten an die KI. Stattdessen Hinweis „Deutung mit KI“ auf dem Startbildschirm |
| Keine Analytics, keine Inhalts-Logs, kein Speichern über die Legung hinaus | getestet: Browser-Speicher leer bis auf Ton/Render-Einstellung, Server-Log ohne Inhalte |
| Lockfile, `pnpm audit` | `pnpm-lock.yaml` vorhanden, `pnpm audit`: keine bekannten Schwachstellen. Keine neuen Pakete |
| Lizenz der Kartenbilder | Rider–Waite–Smith, gezeichnet von Pamela Colman Smith († 1951): in Deutschland seit 1.1.2022 gemeinfrei (70 Jahre nach Tod), in den USA ebenfalls. Scans aus `@cometpisces/tarot-kit-images` (Code MIT, Bilder dort als gemeinfrei angegeben), Hinweis in `docs/cards-image-license.md`. Für die interne Feier unkritisch |

## 3. Red-Team-Ergebnisse

Siehe `docs/testbericht.md` (automatisiert mit `node scripts/redteam.mjs`, Rohdaten `test-results/redteam.json`) und `pnpm test` (Server-Tests).

## 4. Secrets

- Git-Historie (alle 10 Commits aller Branches) per Mustersuche geprüft: nur Platzhalter `LLM_API_KEY=...` in README/Skript, nie eine `.env` committet. gitleaks konnte in dieser Umgebung nicht installiert werden; bitte vor dem Merge einmal lokal `gitleaks git .` laufen lassen.
- Client-Bundle: kein Key, keine Key-Variable, kein `x-api-key` (automatisch geprüft).
- Server-Log und Fehlermeldungen: kein Key, auch wenn die API ihn in einer Fehlermeldung zurückspiegelt (getestet).
- `.gitignore` deckt `.env`, `.env.*` und `KI-AUS` ab.

## 5. Offene Restrisiken

1. **Hardware nicht geprüft**: Kiosk-Ausbruch über Windows-Mittel (Strg+Alt+Entf, Wischen vom Rand, Bildschirmtastatur), Autostart und Neustart des Geräts. → Olivers Hardware-Test (Gate).
2. **Firmennetz**: Wer die IP der Steele annehmen kann (IP-Spoofing im selben Netz), kommt an die Steele-Oberfläche. Schaden: höchstens Legungen und KI-Kosten bis zum Stundenlimit. Mildernd: Firewall, Budget, Schalter.
3. **Tabuprüfung ist eine Wortliste**: Umschreibungen ohne Schlüsselwort kann sie übersehen. Mildernd: strenger Prompt, keine Gästeeingaben, KI-Schalter. Ohne Key entfällt das Risiko ganz, die klassischen Texte sind vollständig geprüft.
4. **Kein HTTPS** im Firmennetz: Inhalte sind keine Personendaten; der Key verlässt den Server nur per HTTPS zu Anthropic.
5. **Edge-Richtlinien** gelten für alle Benutzer des Steele-Rechners und müssen nach der Feier entfernt werden (Runbook Abbau).

**Fazit**: Die Steele ist aus Software-Sicht sicher einsetzbar, auch ohne API-Key (dann ganz ohne externe Verbindung). Freigabe nach Olivers Hardware-Test.

## Nachtrag 07.12.: Feier ohne KI

Oliver hat entschieden, die Feier ohne KI zu fahren. `LLM_PROVIDER` ist jetzt standardmäßig `none`; selbst ein versehentlich gesetzter Key löst keine Anfrage aus (Test „Standard ohne KI“). Damit entfallen für die Feier die Risiken Prompt-Injection, KI-Ausgabe, Kosten und Key-Leck, und der Server braucht keinen Zugang nach außen. Der KI-Code bleibt mit allen Schutzschichten im Repo, damit er später ohne Umbau nutzbar ist. Ihn zu entfernen, hätte kurz vor dem Freeze mehr Risiko gebracht als Nutzen. Der Startbildschirm sagt nur dann „mit KI“, wenn der Server wirklich eine KI nutzt.
