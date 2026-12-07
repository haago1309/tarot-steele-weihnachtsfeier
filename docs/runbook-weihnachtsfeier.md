# Runbook Weihnachtsfeier

Für: Betrieb vor Ort. Aufbau: **Server** (ein Rechner im Firmennetz, Mac oder Windows) liefert die Steele aus, die **Steele** (Windows-Rechner mit Touch-Bildschirm) zeigt sie im Edge-Kiosk.

## 0. Einmalig vorbereiten (bis zum Freeze)

> **Für die Feier am 11.12.2026 läuft die Steele ohne KI** (Entscheidung Oliver, 07.12.): nur die klassische Deutung aus den Kartentexten. Kein API-Key, kein Ausgabenlimit, kein Widerruf, kein Netzverkehr nach außen. Der KI-Code bleibt im Repo, ist aber aus, solange `LLM_PROVIDER` nicht ausdrücklich gesetzt ist.

1. **API-Key fürs Event**: *entfällt.* (Nur falls die KI später doch genutzt wird: eigener Event-Key mit Ausgabenlimit, nur in die `.env` des Servers, `LLM_PROVIDER=anthropic`, und nach dem Event widerrufen.)
2. **Server einrichten** (Repo auschecken, Node ≥ 20, `pnpm install`, `pnpm build`), `.env` aus `.env.example`:
   ```
   HOST=0.0.0.0
   PORT=8790
   STEELE_IPS=<IP der Steele>            # Pflicht, sonst startet der Server im Netz nicht
   SERVER_NAMES=<IP oder Name des Servers, so wie die Steele ihn aufruft>
   LLM_PROVIDER=none                     # ohne KI (Standard)
   ```
   Tipp: Der Steele im Router/DHCP eine feste IP geben.
3. **Autostart und Neustart bei Absturz**
   - Server auf Windows: `ops/windows/server-dienst-nssm.md` (NSSM-Dienst, Neustart nach 2 s).
   - Server auf dem Mac: `ops/macos/de.steele.tarot.plist` (launchd, `KeepAlive`).
4. **Firewall am Server**: Port 8790 eingehend nur von der Steele-IP (Befehl in `ops/windows/server-dienst-nssm.md`; am Mac reicht zusätzlich `STEELE_IPS`). Ausgehend braucht der Server nichts (ohne KI).
5. **Steele einrichten** (Windows, als Admin):
   - Eigenes lokales Konto `Steele` **ohne** Admin-Rechte, automatische Anmeldung.
   - `ops/windows/steele-geraet-einrichten.ps1` ausführen (Energie, Sperrbildschirm, Benachrichtigungen, Wischgesten, Bildschirmtastatur aus).
   - In `ops/windows/edge-kiosk-policies.reg` `SERVER-ADRESSE` ersetzen (z. B. `http://10.0.0.5:8790`), Datei doppelklicken. Prüfen in `edge://policy`.
   - Kiosk: **Einstellungen > Konten > Andere Benutzer > Kiosk einrichten** (Zugewiesener Zugriff): App *Microsoft Edge*, „Als digitales Zeichen oder interaktive Anzeige“, URL des Servers, Leerlauf-Neustart 10 Min. Das sperrt Taskleiste, Startmenü, Alt+Tab und andere Apps.
   - Alternative ohne Zugewiesenen Zugriff: `ops/windows/steele-start.cmd` (Adresse eintragen) in den Autostart des Kontos `Steele` legen. Startet Edge im Vollbild-Kiosk und nach einem Browser-Absturz sofort neu.
   - Windows-Updates bis nach der Feier pausieren. Tastatur und Maus abziehen.

## 1. Aufbau vor Ort

1. Server starten bzw. prüfen, dass der Dienst läuft.
2. Steele einschalten. Sie meldet sich an und startet den Kiosk von selbst.
3. Ton am Gerät leise stellen (die Steele hat zusätzlich einen Ton-aus-Knopf oben rechts).

## 2. Prüfung vor Beginn (5 Minuten)

- [ ] Auf der Steele erscheint „Was flüstern die Karten?“ mit Kerze.
- [ ] Vom Server aus: `curl http://127.0.0.1:8790/api/health` → `"ok":true`, `"ai":false`, `"llm":"none"`. Startbildschirm zeigt „Zur Unterhaltung, keine Beratung.“ (ohne „mit KI“).
- [ ] Von einem **anderen** Rechner im Netz: `http://<server>:8790/` → muss `Kein Zugriff` (403) liefern.
- [ ] Eine Gruppenlegung „Eine Karte für jede:n“ komplett durchspielen. Deutung erscheint, am Ende „Wer ist als Nächstes dran?“.
- [ ] 60 Sekunden nichts tun → Startbildschirm.
- [ ] Wischen von den Rändern, langes Drücken, Zwei-Finger-Zoom: nichts passiert.

## 3. KI-Schalter (ohne Neustart) – für die Feier nicht nötig, die KI ist aus

- **KI aus**: auf dem Server eine leere Datei `KI-AUS` im Repo-Ordner anlegen (`touch KI-AUS` bzw. `type nul > KI-AUS`). Ab der nächsten Legung gibt es nur noch die klassische Deutung, ohne sichtbaren Hinweis für die Gäste.
- **KI wieder an**: Datei `KI-AUS` löschen.
- Kontrolle: `api/health` zeigt `"ai":false` bzw. `true`.

## 4. Notfälle

| Problem | Was tun |
|---|---|
| Internet weg | Nichts. Die Steele deutet klassisch, ohne Fehlermeldung. |
| Deutung unpassend | Die Legung mit „Beenden“ schließen. Fall ohne Inhalte notieren (Uhrzeit, Karten), Kartentext danach in `data/meanings.json` anpassen. |
| Steele hängt oder zeigt etwas Falsches | 60 s warten (Rücksprung zum Start). Sonst Steele neu starten, der Kiosk kommt von selbst. |
| Browser abgestürzt | Startet über Kiosk/Autostart automatisch neu. |
| Server abgestürzt | Dienst startet in 2 s neu. Die Steele landet von selbst im Startbildschirm. |
| Ruckelige Animation | Die Steele schaltet selbst auf die ruhige 2D-Ansicht. Fest einstellen: URL mit `?render=2d`. |
| Kein Strom/Netz zum Server | Steele zeigt nach kurzer Zeit wieder den Start, bis der Server da ist. Server-Rechner prüfen. |

## 5. Abbau

1. Server-Dienst stoppen (`nssm stop TarotSteele` bzw. `launchctl unload ~/Library/LaunchAgents/de.steele.tarot.plist`).
2. **API-Key widerrufen**: *entfällt* (ohne KI gibt es keinen Key).
3. Firewall-Regel „Tarot-Steele“ entfernen.
4. Steele: Kiosk-Konto entfernen oder Zugewiesenen Zugriff beenden, Edge-Richtlinien löschen (`HKLM\SOFTWARE\Policies\Microsoft\Edge`), Energie- und Update-Einstellungen zurücksetzen.
5. Logs auf dem Server löschen (`logs/`). Sie enthalten keine Inhalte, aber sie werden nicht mehr gebraucht.
