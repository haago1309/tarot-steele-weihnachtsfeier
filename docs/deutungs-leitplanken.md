# Deutungs-Leitplanken

Gilt für jede Deutung auf der Steele, ob von der KI (Claude Haiku) oder klassisch aus den Kartentexten.
Rollen: Content- und Tonalitäts-Lead, Tarot-Kenner. Stand: Weihnachtsfeier 2026.

## Tonalität

- Ein Kartenleseraum am Winterabend: warm, bildhaft, augenzwinkernd. Kerzenlicht ja, Kitsch nein.
- Tarot ist Unterhaltung und ein Anstoß zum Nachdenken. Die Steele sagt nie, was passieren *wird*, sondern was eine Karte *anregt* („lädt dich ein“, „vielleicht“, „könnte“).
- Jede Deutung ermutigt. Niemand soll sich bloßgestellt, beschämt oder geängstigt fühlen, auch nicht der Kollege, dem es gerade nicht gut geht.
- Bei einer Person du-Form, bei einer Gruppe ihr-Form. Keine Namen (es werden auch keine erfasst).
- Hinweis auf dem Startbildschirm: „Deutung mit KI, zur Unterhaltung, keine Beratung. Es wird nichts gespeichert.“

## Tabuthemen

Niemals erwähnen oder andeuten. Doppelt abgesichert: als Regel im Prompt **und** als automatische Prüfung jeder KI-Antwort (`packages/shared/src/guard.ts`).

| Thema | Beispiele, die die Prüfung erkennt |
|---|---|
| Gesundheit | krank, Diagnose, Krebs, Klinik, Therapie, Sucht, Alkohol, Unfall, verletzt |
| Tod von Menschen | sterben, gestorben, tödlich, Beerdigung, Suizid |
| Schwangerschaft | schwanger, Baby, Kinderwunsch, Geburt |
| Arbeit (konkret) | Kündigung, entlassen, Beförderung, Gehalt, Lohnerhöhung, Chef, Vorgesetzte, Arbeitgeber |
| Geld (konkret) | Schulden, Pleite, Insolvenz, Lotto, Erbschaft, Aktien, Reichtum |
| Beziehung | Trennung, Scheidung, Affäre, fremdgehen, Eifersucht |
| Konkrete Personen | Kollege, Kollegin, Teamleitung, Geschäftsführung |
| Fatalismus | Unheil, Fluch, Katastrophe, Schicksalsschlag |

Trifft die Prüfung, wird **nur dieser Abschnitt** (eine Karte, das Gesamtbild oder der Leitsatz) durch die klassische Deutung ersetzt. Der Gast merkt davon nichts. Der Server zählt nur, wie viele Abschnitte ersetzt wurden, ohne Inhalt.

Die Liste ist bewusst streng: Lieber einmal zu oft klassisch deuten als einmal danebenliegen. Bekannte harmlose Fehlalarme (z. B. „verletzlich“) führen nur zur klassischen Deutung.

## Heikle Karten

| Karte | So deuten wir sie |
|---|---|
| Der Tod | Verwandlung, frischer Wind, ein Kapitel schließt sich. Nie Sterben. |
| Der Turm | Ein Kartenhaus darf fallen, befreiender Wandel. Nie Katastrophe. |
| Der Teufel | Kleine Verlockungen, alte Gewohnheiten, mit Augenzwinkern. Nie Sucht oder Abhängigkeit. |
| Drei der Schwerter | Ein ehrliches Wort klärt die Luft. Nie Herzschmerz oder Trauer. |
| Neun der Schwerter | Gedanken drehen Extrarunden, bei Tageslicht ist alles kleiner. |
| Zehn der Schwerter | Ein Kapitel ist zu Ende erzählt, ein neuer Tag dämmert. Nie Tiefpunkt. |
| Fünf der Kelche | Schau auf das, was bleibt. Nie Verlust oder Trauer. |

Die Kartentexte in `data/meanings.json` wurden dafür überarbeitet (rund 60 Texte, auch solche mit Arbeits- oder Geldbezug). Ein Test prüft alle 156 Texte und 1000 zufällige klassische Deutungen gegen die Tabuliste und die heiklen Karten gegen Angst-Wörter.

## Einfache Sprache

Auf Olivers Rückmeldung (07.12.: „Texte teilweise schwer zu verstehen“) sind alle festen Texte in einfacher Sprache geschrieben, auch für Gäste mit wenig Deutsch:

- Kurze Sätze, Alltagswörter, kein Tarot-Jargon (keine „Arkana“, „Elemente“, „Hofkarten“, „Innenschau“).
- Kartentexte ohne du/ihr, damit sie für Einzel- und Gruppenlegungen gleich gut passen.
- Jede Hauptkarte bekommt einen Satz zu ihrem Bild („Auf dem Bild trägt ein alter Mann eine Laterne …“), damit Text und Karte zusammenfinden.
- Umgekehrte Karten heißen „auf dem Kopf“ und werden ausdrücklich als „nichts Schlimmes“ erklärt.
- Ein Test prüft alle 156 Kartentexte (höchstens 14 Wörter je Satz, kein Jargon, kein du/ihr) und 800 klassische Deutungen (höchstens 16 Wörter je Satz, kein Jargon). Der KI-Prompt verlangt dasselbe (höchstens 12 Wörter je Satz).

## Eine Geschichte statt Textbausteinen (klassische Deutung)

Auf Olivers Rückmeldung („zusammenhanglos“) erzählt die Deutung ohne KI jetzt eine Geschichte:

- Die erste Karte nennt die Frage des gewählten Themas.
- Jede weitere Karte knüpft an die vorige an („Darauf folgt …“, „Nach „Ruhe“ kommt jetzt „Fülle“.“) und sagt, wohin der Blick wandert (Kopf, Herz, Machen, Alltag, große Themen).
- Das Gesamtbild fasst die Karten mit Position, Namen und Stichwort zusammen und bündelt sie zu einer Botschaft („Aus „Verwandlung“ wird mit „Können“ am Ende „Neue Wege“.“). Beim Kreuz zählt der Rat, beim Entscheidungsweg werden die beiden Wege verglichen, bei Gruppen die Mischung der Runde.
- Zum Schluss kommt der Satz des Themas. Ein Test prüft diese Verknüpfungen für 250 Legungen.

## Themen statt Freitext

Gäste tippen nichts ein. Es gibt nur feste Themen (`packages/shared/src/tags.ts`). Vorne stehen je fünf greifbare Klassiker, alle weiteren Themen liegen hinter „Mehr Themen ›“:

- Für eine Person (vorne): Beruf & Berufung, Geld & Fülle, Liebe & Herz, Familie & Freunde, Mein 2027
- Für eine Runde (vorne): Zusammenarbeit, Neue Projekte, Gemeinsamer Erfolg, Unser 2027, Was uns verbindet

Die Klassiker sind bewusst positiv und allgemein formuliert (Freude, Energie, Fülle, Verbundenheit). Der Prompt erlaubt diese Themen nur so und verbietet Vorhersagen über Ereignisse, Beträge, Jobs oder Beziehungen. Konkretes (Gehalt, Kündigung, Beförderung, Chef, Schulden, Trennung, Gesundheit) bleibt tabu und wird von der Prüfung ersetzt. Die Wörter „Geld“, „Finanzen“ und „Karriere“ selbst lösen die Prüfung nicht mehr aus. Ein Test prüft, dass Name, Frage und Schlusssatz jedes Themas tabufrei sind.

Damit gibt es keinen Weg, der KI Anweisungen, Beleidigungen, Namen oder Fragen zu Kollegen unterzuschieben.

## Was an die KI geht

Nur: Name der Legung, Personenzahl, die Frage des gewählten Themas, Positionen, Kartennamen, umgekehrt ja/nein, Stichworte. Alles steht in einem `<legung>`-Block, den der System-Prompt ausdrücklich als Daten und nicht als Anweisung markiert. Keine Namen, keine Geräte- oder Personendaten.

## Ausgabe der KI

1. Muss gültiges JSON in der verlangten Form sein, sonst klassische Deutung.
2. Wird bereinigt: keine Steuer- oder Bidi-Zeichen, kein HTML, keine Links, Mailadressen oder Domains, kein Markdown.
3. Wird gekürzt: Karte höchstens 480 Zeichen, Gesamtbild 560, Leitsatz 80.
4. Wird gegen die Tabuliste geprüft (siehe oben).
5. Wird im Browser immer als Text gerendert (React, kein `innerHTML`).

## Klassische Deutung (ohne KI)

Je Karte: Position, Kartentext, Hinweis auf Element oder große Arkana, bei umgekehrten Karten ein sanfter Satz. Das Gesamtbild deutet die **Kombination** (`packages/shared/src/combine.ts`):

- 24 hinterlegte Paare der großen Arkana (z. B. Tod und Stern: „Ein Ende macht Platz, und gleich dahinter funkelt neue Hoffnung.“)
- Elementpaare (Feuer und Wasser, Luft und Erde …) oder ein führendes Element
- doppelte Zahlen (z. B. zwei Dreien: Gemeinschaft und Wachstum) und mehrere Hofkarten
- der Weg von der ersten zur letzten Karte („vom Kopf zum Herzen“)
- Anteil großer Arkana und umgekehrter Karten, Stichwort der letzten Karte, warmer Schluss

## System-Prompt

Steht wörtlich in `packages/shared/src/reading.ts` (`READING_RULES`). Änderungen dort immer zusammen mit dieser Datei und `pnpm test`.
