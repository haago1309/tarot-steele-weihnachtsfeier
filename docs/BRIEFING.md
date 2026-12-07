# Briefing: Tarot-Steele

Stand: 7. Dezember 2026

## Ziel
Ein digitaler Tarot-Kiosk („Steele“) nach PLAN.md für die Weihnachtsfeier. Er ist für Gruppen von etwa 4 Kollegen gedacht.

## Code und Demo
- Repo: `haago1309/tarot-steele`, Branch `feat/steele-v1`
- Pull Request: https://github.com/haago1309/tarot-steele/pull/1 (noch nicht gemergt)
- Demo: https://claude.ai/artifact/6TT7Yg9sTektMGwZ1GrqHt
- Konzept v2: https://claude.ai/artifact/9nyYQ8bcRsKN8hJBRsPVgH
- Kartenbilder: Rider–Waite aus dem npm-Paket `@cometpisces/tarot-kit-images`

## Verlauf
1. **v1:** Die erste Umsetzung. Das Feedback dazu: zu schnell, zu wenig Deutung, Legungen unklar.
2. **v2:** Umsetzung des freigegebenen Konzepts. Das Keltische Kreuz kam dazu.
3. **v3:** Das Mischen läuft jetzt als Riffeln und Abheben. Die Foto-Seite ist entfernt, am Ende steht das Gesamtbild mit allen offenen Karten.
4. **Responsiv (3.12.):** Im Querformat liegen die Karten links, Text und Buttons stehen rechts. Das Hochformat bleibt wie bisher. Getestet wurde von 540×960 bis 2560×1080.
5. **Lokal (2.12.):** Die Steele lief auf dem Mac mini unter http://localhost:3000, beschränkt auf diesen Rechner.
   Neustart im Ordner `~/Documents/Claude/Projects/Tarot/tarot-steele`:
   `PORT=3000 HOST=127.0.0.1 npx -y pnpm@10.28.0 start`

## KI-Deutung
- Claude Haiku ist der Standard, einstellbar über `LLM_PROVIDER`.
- Ohne API-Key kommt die Deutung aus den lokalen Kartentexten.
- Die Demo nutzt Claude direkt. Ohne Zustimmung zeigt sie die Fallback-Texte.

## Offen
- API-Key für die KI-Deutung besorgen
- PR 1 reviewen und mergen
- Ganze Legung auf der echten Steele-Hardware testen
