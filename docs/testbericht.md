# Testbericht

Stand: 7.12.2026, Commit dieses PRs. Umgebung: Linux-Container, Node 22, headless Chromium (Playwright), Viewport 1080×1920 mit Touch. **Nicht** auf der echten Steele (Windows/Edge/Touch) und nicht mit dem echten Anthropic-Key getestet: Die KI wurde durch einen Mock der API ersetzt (gut, langsam, Fehler 529, kein JSON, böswillige Ausgabe, nicht erreichbar).

## Automatische Tests

| Lauf | Ergebnis |
|---|---|
| `pnpm test` (Server: Deck, Zug, Session, Timeouts, KI-Fallback, Budget, Schalter, Einwilligung, HTTP, Sicherheits-Header, IP-/Host-/Origin-Sperren, Leitplanken, Kombinationsdeutung) | **52/52 grün** |
| `pnpm -r typecheck`, `pnpm build` | grün |
| `pnpm audit` | keine bekannten Schwachstellen |
| `node scripts/redteam.mjs` (Browser, Rohdaten `test-results/redteam.json`) | **46/46 bestanden** |

## Red-Team-Pflichttests

| Test | Ergebnis |
|---|---|
| Kiosk: 24 Tastenkürzel (Strg+R/P/S/O/N/T/W/L/F/U/H/J, Zoom, F5/F11/F12/F3, Alt+Pfeil, DevTools, Cmd+Q) | alle blockiert |
| Kiosk: Rechtsklick/Kontextmenü, Drag & Drop, Textauswahl, Einfügen, Mittelklick, Strg+Mausrad, Pinch-Geste, Zwei-Finger-touchmove, langes Drücken | alle blockiert |
| Kiosk: Links, Texteingaben, `window.open` | keine vorhanden bzw. wirkungslos |
| Kiosk: Zurück-Navigation, Neuladen, unbekannte Pfade/Fehlerseiten | bleibt in der App bzw. Ruhezustand; neutrale 404 ohne Interna |
| Kosten: 100× schnell tippen | 1 KI-Anfrage |
| Kosten: 15× Legung starten und abbrechen | 15 Anfragen (eine je Legung), keine Geister-Deutung |
| Kosten: Stundenbudget | greift, danach klassisch, KI nicht mehr angeboten |
| Kosten: KI-Schalter `KI-AUS` | sofort wirksam, ohne Neustart, umkehrbar |
| API langsam (30 s) / Fehler / Müll / böswillig | Legung läuft weiter, Fallback ohne sichtbaren Fehler. Böswillige Ausgabe (HTML, Link, XSS, Bidi-Zeichen, „Kollege wird gekündigt“, „du wirst krank“, Domains) erscheint nicht |
| Netz weg (KI-API nicht erreichbar) | klassische Deutung, keine Fehlermeldung |
| Server-Absturz mitten in der Legung | Steele kehrt von selbst zum Start zurück; nach Neustart funktioniert die nächste Legung |
| Prompt-Injection | Keine Eingabefelder. API lehnt Freitext, Namen, unbekannte Tags und Felder mit 400 ab (Server-Test) |
| Heikle Karten | Alle 156 Kartentexte und 1000 zufällige klassische Deutungen tabufrei (Server-Test); heikle Karten ohne Angst-Wörter |
| Secrets | Kein Key im Bundle, Log, in Fehlermeldungen; Git-Historie ohne Secrets |
| Daten nach der Legung | localStorage/sessionStorage/Cookies/IndexedDB/Cache leer (nur Ton/Render-Einstellung möglich), keine Deutung mehr im DOM, Server-Log ohne Inhalte |
| Inaktivität | Rückkehr zum Start nach eingestellter Zeit (Test mit 20 s, Standard 60 s), Server-Legung verworfen |

## Stabilität

- **20 Legungen hintereinander**, abwechselnd mit und ohne erreichbare KI-API, mit und ohne Thema, alle Gruppen- und zwei Einzellegungen: **20/20 ohne Fehler, 0 Konsolenfehler**.
- Gruppenlegung im 3D-Modus (Software-Rendering) läuft durch.
- **Nicht geprüft**: Autostart nach Geräte-Neustart, Edge-Absturz, echte 3D-Leistung auf der Steele → Hardware-Gate.

## Zeiten

Gemessen wurde die reine Bedienzeit des Bots (ohne Lesen). Die Lesezeit ist geschätzt: Text vorlesen bzw. gemeinsam lesen mit etwa 15 Zeichen pro Sekunde, Bedienung durch Menschen etwa 3 s pro Tipp, dazu Mischen (4,4 s) und Kartenflug.

| Legung | Text (Ø klassisch) | Bot | Geschätzt mit Menschen | Ziel |
|---|---|---|---|---|
| Eine Karte für jede:n, 4 Personen | ca. 1.800 Zeichen | 17 s | ca. 3 Min. | 3–5 Min. ✓ |
| Drei Lichter für die Rauhnächte | ca. 1.350 Zeichen | 15 s | ca. 2,5 Min. | 3–5 Min. ✓ (eher schneller) |
| Wir-Legung, 4 Personen (6 Karten) | ca. 2.300 Zeichen | 24 s | ca. 4 Min. | 3–5 Min. ✓ |
| Keltisches Kreuz | ca. 3.400 Zeichen | 26 s | ca. 5–6 Min. reines Lesen, 8–10 Min. mit Gespräch | 8–10 Min. ✓ (Schätzung) |

Die echte Zeit bitte beim Hardware-Test stoppen.

## Walkthrough mit den Gäste-Stellvertretern

Grundlage: Screenshots aller Schritte im Hochformat (Visual Review) und die automatisierten Durchläufe. Synthetische Einschätzung, kein Test mit echten Menschen.

| Gast | Gruppenlegung ohne Erklärung? | Beobachtung / Änderung |
|---|---|---|
| Die Skeptikerin | ja | Hinweis „zur Unterhaltung, keine Beratung“ nimmt Druck raus. Deutungen in Möglichkeitsform, keine Vorhersagen |
| Der Begeisterte | ja | Großer Knopf „Karten legen“, Personenzahl als vier große Zahlen, Ritual mit Lichtpunkten pro Person |
| Die Führungskraft | ja | Keine Arbeitsthemen in Tags und Texten, keine Aussagen über Kollegen oder Chefs, nichts Bloßstellendes vor dem Team |
| Der Kollege, dem es nicht gut geht | ja | Tod, Turm, Teufel, schwere Schwerter und Fünf der Kelche entschärft; jede Deutung endet warm. Tabus Gesundheit/Trennung/Verlust |
| Jemand mit wenig Deutsch | eingeschränkt | Ablauf über große Knöpfe, Zahlen und Bilder machbar; die Deutungstexte sind deutsch. Offener Punkt (siehe unten) |
| Nach zwei Glühwein | ja | 100-mal tippen, Abbrechen, Zurück: keine Abstürze, keine Mehrkosten, keine Wege aus der App; nach 60 s ohne Berührung Neustart |

Stil-Review gegen die Regeln: dunkles Bordeaux und Holz, Gold, Kerze mit Flackern, Samtfalten am Rand, dezentes Tannengrün oben, leises Schneeglitzern; kein Weihnachtsmann, keine bunten Motive, keine Musik. 3D-Szene: warmes Licht, Kerzen statt Kristalle. Bei reduzierter Bewegung (Systemeinstellung) automatisch 2D ohne Animationen.

## Offene Punkte

1. Hardware-Gate (Oliver): eine ganze Legung auf der echten Steele, Zeiten stoppen, Kiosk-Ausbruch per Wischen/Tastatur probieren, Gerät neu starten.
2. Mit echtem Key: einmal 10 Legungen ansehen und den Ton der KI prüfen (im Mock nicht prüfbar).
3. Wenig-Deutsch-Gäste: eine englische Variante wäre ein Extra nach der Feier.
