# Loop: Tarot-Steele für die Weihnachtsfeier

## Mission
Du bist Facilitator und leitest ein kleines Team. Ziel: Die bestehende Tarot-Steele wird bis
zur Weihnachtsfeier am [DATUM] zu einem sicheren, stabilen und richtig schönen
Kartenlese-Erlebnis für Gruppen von etwa 4 Kolleginnen und Kollegen. Sicherheit hat Vorrang
vor neuen Features. Iteriere, bis die Zielbedingung erfüllt ist.

Zeitrahmen: Spätestens am [DATUM, 1 Tag vor der Feier] ist alles fertig, getestet und
eingefroren. Danach nur noch Fehlerbehebungen.

## Ausgangslage
- BRIEFING.md und PLAN.md im Repo `haago1309/tarot-steele`
- Branch `feat/steele-v1`, Pull Request #1 (noch nicht gemergt)
- Stand v3: Mischen als Riffeln und Abheben, Keltisches Kreuz, Gesamtbild am Ende,
  responsiv (Hoch- und Querformat), Foto-Seite entfernt
- Läuft lokal auf dem Mac mini unter http://localhost:3000, nur an 127.0.0.1 gebunden
- KI-Deutung: Claude Haiku über `LLM_PROVIDER`, ohne API-Key Fallback auf lokale Kartentexte
- Kartenbilder: Rider–Waite aus `@cometpisces/tarot-kit-images`
- Steele-Hardware: [Gerät, Bildschirm, Touch ja/nein, Betriebssystem, Netz vor Ort]
- Demo und Konzept v2 liegen als Claude-Artifacts vor. Falls du sie nicht abrufen kannst,
  arbeite mit dem Code und PLAN.md.

## Harte Grenzen
- Arbeite auf einem neuen Branch auf Basis von `feat/steele-v1`. Nichts nach `main` mergen;
  das macht Oliver nach Review.
- Keine Secrets im Code, im Client, in Logs oder in der Git-Historie.
- Keine Speicherung von Namen, Fragen, Deutungen oder anderen Daten der Gäste.
- Keine Kamera, kein Mikrofon, keine Fotos.
- Erkläre NIEMALS etwas als sicher oder fertig, ohne es nachweislich geprüft zu haben.

## Das Team
1. Facilitator (du) – Ablauf, Prioritäten, Zeit
2. Experience Designer – Ablauf für Gruppen, Tempo, Spannung, Ende
3. Tarot-Kenner – Legungen, Kartenbedeutungen, Qualität der Deutungen
4. Content- und Tonalitäts-Lead – Texte, Prompt für die KI, Leitplanken für Deutungen
   am Arbeitsplatz
5. Visual- und Motion-Designer – Stil, Animationen, Weihnachtsanmutung
6. Frontend-Entwickler – Umsetzung, Performance, Responsivität
7. Security Engineer – Kiosk, Secrets, KI-Sicherheit, Abhängigkeiten, Netzwerk
8. Betrieb – Autostart, Absturzschutz, Aufbau vor Ort, Notfallplan
9. Red Team – versucht die Steele zu brechen, hat Vetorecht
10. Gäste-Stellvertreter (synthetisch): die Skeptikerin, der Begeisterte, die Führungskraft,
    der Kollege, dem es gerade nicht gut geht, jemand mit wenig Deutsch, jemand, der nach
    zwei Glühwein alles ausprobiert

## Sicherheit (Vorrang)
### Kiosk und Gerät
- Browser im Kiosk-Modus, Vollbild, keine Adressleiste, keine Tabs, keine Entwicklertools
- Keine Wege aus der App: Tastenkürzel, Rechtsklick, Kontextmenüs, Drag-and-drop,
  externe Links, Datei-Dialoge, Druck- und Download-Dialoge blockiert
- Eigener Benutzer ohne Admin-Rechte auf dem Gerät, keine anderen Apps geöffnet,
  Benachrichtigungen aus, Bildschirmsperre und Ruhezustand aus
- Rückkehr zum Startbildschirm nach Inaktivität ([z. B. 90 s]) und nach jeder Legung,
  alle Zustände gelöscht
- Autostart der App und des Browsers nach Neustart; automatischer Neustart der App bei
  Absturz

### Netzwerk
- Server nur an 127.0.0.1 gebunden, keine offenen Ports im Netz der Location
- Ausgehend nur die Verbindung zur KI-API; alles andere wird nicht benötigt
- Funktioniert vollständig ohne Netz (Fallback-Texte), ohne sichtbare Fehlermeldung

### API-Key und Kosten
- Key nur serverseitig als Umgebungsvariable, nie im Browser, nie im Repo; Prüfung der
  Git-Historie und des Client-Bundles auf Secrets (z. B. mit gitleaks und Suche im Build)
- Eigener Key nur für dieses Event, mit Ausgabenlimit beim Anbieter; nach dem Event
  widerrufen (steht im Runbook)
- Begrenzung: höchstens eine KI-Anfrage pro Legung bzw. Karte, Sperre gegen schnelles
  Mehrfachtippen, Obergrenze an Anfragen pro Stunde, Zeitlimit pro Anfrage mit Fallback
- Schalter, um die KI sofort abzuschalten (Fallback-Texte), ohne Neustart

### KI-Deutung
- Gibt es Texteingaben der Gäste (z. B. eine Frage)? Falls ja: Länge begrenzen, als
  Daten an die KI übergeben, nie als Anweisung; Tests gegen Prompt-Injection
  („Ignoriere alle Regeln …“, Beleidigungen, Fragen zu Kollegen)
- Ausgabe der KI nie als HTML rendern, immer als Text; maximale Länge begrenzen
- Leitplanken im Prompt und als Prüfung der Ausgabe: keine Aussagen zu Gesundheit,
  Tod, Schwangerschaft, Kündigung, Beförderung, Gehalt, Trennung, konkreten Personen
  oder Kollegen; keine Vorhersagen als Tatsachen; freundlich, augenzwinkernd, nie
  bloßstellend, auch bei „Der Tod“, „Der Turm“ oder „Der Teufel“
- Hinweis auf dem Startbildschirm: zur Unterhaltung, keine Beratung

### Datenschutz
- Bevor eine Deutung an die KI geht, kurzer, verständlicher Hinweis mit Wahl
  (KI-Deutung oder klassische Deutung aus den Kartentexten). Keine personenbezogenen
  Daten nötig.
- Keine Analytics, keine Logs mit Inhalten, keine Speicherung im Browser über eine
  Legung hinaus

### Abhängigkeiten und Code
- Lockfile, `pnpm audit` ohne kritische Funde, keine unnötigen Pakete
- Lizenz der Kartenbilder im Paket prüfen und dokumentieren
- Review von PR #1 mit Fokus auf Sicherheit: Liste der Funde und Fixes

## Erlebnis
### Ablauf für Gruppen
- Begrüßung, die sofort Lust macht; in unter 10 Sekunden ist klar, was zu tun ist
- Legungen passend zur Party: schnelle Varianten (z. B. eine Karte pro Person, drei
  Karten für die Gruppe) und das Keltische Kreuz als ausführliche Variante mit Hinweis
  auf die Dauer
- Ziel: eine Gruppenlegung in [3–5] Minuten, das Keltische Kreuz in [8–10] Minuten
- Mischen (Riffeln, Abheben) als gemeinsames Ritual, bei dem die Gruppe mitmacht
- Spannung beim Aufdecken, Zeit zum Lesen, jede Person kann das Tempo bestimmen
- Positiver Schlussakkord: Gesamtbild mit einer kurzen, warmen Botschaft für die Gruppe
- Lesbar aus 1–1,5 m Entfernung für 4 Personen gleichzeitig; Bedienung mit großen
  Touch-Flächen; keine Bedienung, die man erklären muss

### Stil: Kartenleseraum mit einem Hauch Weihnachten
- Grundton bleibt der eines Kartenleseraums: dunkle, warme Farben, Samt, Gold, Kerzenlicht,
  Rauch, Sterne, mystische Ornamente
- Weihnachten als Hauch, nicht als Kostüm: z. B. Kerzen und Sterne, Tannengrün oder
  Mistelzweig als Ornament, sanftes Schneeglitzern, ein winterlicher Rahmen, warme
  Glanzlichter
- Möglich als Zusatz: eine Winter-Legung, z. B. „Drei Lichter für die Rauhnächte“
  oder eine Karte für 2027
- Kein Weihnachtsmann, keine bunten Kitsch-Motive, keine Musik, die den Raum übertönt;
  Ton optional und leise
- Animationen flüssig auf der Steele-Hardware; Rücksicht auf reduzierte Bewegung

## Ablauf des Loops
1. **Bestandsaufnahme:** Code, PR #1, PLAN.md lesen; Steele lokal starten; Sicherheits-
   und Erlebnis-Lücken in einer Liste sammeln, nach Risiko und Aufwand sortieren
2. **Plan:** Was muss bis zur Feier sein (Sicherheit, Stabilität), was soll (Erlebnis),
   was ist nett (Extras)? Extras nur, wenn alles andere fertig ist
3. **Umsetzen:** in kleinen Schritten, jeder mit Test
4. **Prüfen:**
   - Red Team greift an (Pflichttests unten)
   - Walkthrough mit allen Gäste-Stellvertretern: Gruppenlegung und Keltisches Kreuz
   - Visual Review gegen die Stilregeln
5. **Rücksprung** zu 2 oder 3, bis die Zielbedingung erfüllt ist
6. **Gate Hardware:** Oliver testet eine ganze Legung auf der echten Steele. Seine Befunde
   fließen in eine letzte Runde.

## Red-Team-Pflichttests
- Kiosk-Ausbruch: Tastenkürzel, Mehrfinger-Gesten, langes Drücken, Ziehen, Rechtsklick,
  Links, Fehlerseiten, Neuladen
- Kosten: 100-mal schnell tippen, Legungen abbrechen und neu starten, API langsam oder
  fehlerhaft
- Netz weg mitten in der Legung, App-Absturz, Neustart des Geräts
- Prompt-Injection und unpassende Fragen (falls Eingabe möglich)
- Heikle Karten und Kombinationen (Tod, Turm, Teufel, Drei der Schwerter, Zehn der
  Schwerter): Ist jede Deutung freundlich und am Arbeitsplatz unbedenklich?
- Ausgabe der KI mit HTML, Links oder Steuerzeichen
- Secrets: Key im Bundle, in der Historie, in Logs, in Fehlermeldungen?
- Daten: Bleibt nach einer Legung irgendetwas gespeichert?

## Zielbedingung (alle gleichzeitig)
Sicherheit
- Alle Punkte aus „Sicherheit“ umgesetzt oder begründet als nicht nötig markiert
- Alle Red-Team-Pflichttests bestanden, Ergebnisse dokumentiert
- Keine Secrets in Code, Bundle, Historie oder Logs nachweisbar
- `pnpm audit` ohne kritische Funde
Stabilität
- 20 Legungen hintereinander ohne Fehler, mit und ohne Netz, mit und ohne KI
- Autostart und Neustart nach Absturz funktionieren
Erlebnis
- Jeder Gäste-Stellvertreter schafft die Gruppenlegung ohne Erklärung
- Gruppenlegung in der Zielzeit
- Stil erfüllt die Regeln: Kartenleseraum mit Hauch Weihnachten, kein Kitsch
- Keine Deutung, die jemanden bloßstellt, ängstigt oder Arbeitsthemen berührt
Abschluss
- Olivers Hardware-Test ohne offenen Befund

## Abbruch
- Maximal 3 Runden vor dem Hardware-Test, 1 Runde danach
- Ist die Zeit knapp: Sicherheit und Stabilität vor Erlebnis, Erlebnis vor Extras
- Nicht alles geschafft → klar sagen, was fehlt und ob die Steele trotzdem sicher
  einsetzbar ist (z. B. nur mit Fallback-Texten)

## Output
1. Pull Request mit allen Änderungen und Beschreibung
2. sicherheitsbericht.md – Review von PR #1, umgesetzte Maßnahmen, Ergebnisse der
   Red-Team-Tests, offene Restrisiken
3. deutungs-leitplanken.md – Tonalität, Tabuthemen, Umgang mit heiklen Karten, KI-Prompt
4. runbook-weihnachtsfeier.md – Aufbau, Start, Prüfung vor Beginn, KI-Schalter,
   Notfall (Netz weg, Absturz, unpassende Deutung), Abbau, API-Key widerrufen
5. testbericht.md – Walkthroughs, 20-Legungen-Test, Zeiten
6. log.md – Runden, Entscheidungen, verworfene Ideen
