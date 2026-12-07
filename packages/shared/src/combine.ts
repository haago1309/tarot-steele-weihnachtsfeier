/**
 * Regelbasierte Kombinationsdeutung für die klassische Deutung (ohne KI):
 * hinterlegte Kartenpaare, Elemente und ihre Paarungen, der Weg von der ersten zur letzten Karte,
 * doppelte Zahlen und Hofkarten. Alle Texte sind freundlich, ohne Tabuthemen (Test: guard.test.ts).
 */
import { getCard, type CardDef, type Suit } from "./deck.ts";

const ELEMENT: Record<Suit, { name: string; realm: string; from: string; to: string }> = {
  staebe: { name: "Stäbe", realm: "Mut und Tatkraft", from: "vom Machen", to: "zum Machen" },
  kelche: { name: "Kelche", realm: "Herz und Gefühl", from: "vom Herzen", to: "zum Herzen" },
  schwerter: { name: "Schwerter", realm: "Kopf und Gedanken", from: "vom Kopf", to: "zum Kopf" },
  muenzen: { name: "Münzen", realm: "Alltag und Zuhause", from: "vom Alltag", to: "zum Alltag" },
};
const MAJOR_REALM = { realm: "große Themen", from: "von den großen Themen", to: "zu den großen Themen" };

/** Paare von Farben, die gemeinsam auftauchen (alphabetisch sortiert verschlüsselt) */
const ELEMENT_PAIRS: Record<string, string> = {
  "kelche+staebe": "Stäbe und Kelche: Mut trifft auf Gefühl. Zusammen geben sie viel Wärme.",
  "schwerter+staebe": "Stäbe und Schwerter: Ideen und Tatkraft. Da kommt schnell etwas in Bewegung.",
  "muenzen+staebe": "Stäbe und Münzen: Aus Schwung wird etwas, das man anfassen kann.",
  "kelche+schwerter": "Kelche und Schwerter: Kopf und Herz reden miteinander. Beide haben etwas zu sagen.",
  "kelche+muenzen": "Kelche und Münzen: Herz und Geduld. Zusammen lassen sie etwas wachsen.",
  "muenzen+schwerter": "Schwerter und Münzen: Gute Gedanken werden im Alltag wahr.",
};

const NUMBER_THEME: Record<number, string> = {
  1: "einen neuen Anfang",
  2: "Begegnung und Balance",
  3: "Gemeinschaft und Wachstum",
  4: "Ruhe und Halt",
  5: "Bewegung und Veränderung",
  6: "Harmonie und Austausch",
  7: "die Suche nach dem eigenen Weg",
  8: "Tempo und Fortschritt",
  9: "ein Ziel, das schon nah ist",
  10: "eine Ernte, die fertig ist",
};

/** Hinterlegte Paare der Hauptkarten (Nummern, beliebige Reihenfolge) */
const MAJOR_PAIRS: Array<[number, number, string]> = [
  [13, 17, "Der Tod und der Stern: Altes geht, und gleich dahinter leuchtet neue Hoffnung."],
  [16, 17, "Der Turm und der Stern: Erst wird es wild, dann wird der Himmel klar."],
  [16, 19, "Der Turm und die Sonne: Nach dem Wirbel kommt viel Licht."],
  [13, 0, "Der Tod und der Narr: Eine Geschichte endet, eine neue beginnt fröhlich."],
  [15, 6, "Der Teufel und die Liebenden: Es geht um Herzensfragen. Was zieht wirklich an?"],
  [15, 8, "Der Teufel und die Kraft: Kleine Versuchung, große sanfte Stärke. Die Stärke gewinnt."],
  [18, 19, "Der Mond und die Sonne: Aus Nebel wird Klarheit, aus Träumen wird Licht."],
  [18, 17, "Der Mond und der Stern: Eine Nacht voller Träume, mit einem Stern, der den Weg zeigt."],
  [0, 1, "Der Narr und der Magier: Mut zum Neuen und alles, was man dafür braucht."],
  [0, 21, "Der Narr und die Welt: Anfang und Ende liegen zusammen. Ein Kreis schließt sich, ein neuer beginnt."],
  [1, 2, "Der Magier und die Hohepriesterin: Machen und Spüren passen gut zusammen."],
  [3, 4, "Die Herrscherin und der Herrscher: Wärme und Ordnung gehen Hand in Hand."],
  [9, 17, "Der Eremit und der Stern: Ein stiller Moment führt zu einem hellen Licht."],
  [10, 21, "Das Rad und die Welt: Die Dinge drehen sich in eine gute Richtung."],
  [10, 19, "Das Rad und die Sonne: Das Glück dreht sich zum Hellen."],
  [12, 13, "Der Gehängte und der Tod: Ein neuer Blick macht das Loslassen leicht."],
  [14, 11, "Die Mäßigkeit und die Gerechtigkeit: Ausgleich und Fairness. Alles ist im Gleichgewicht."],
  [7, 8, "Der Wagen und die Kraft: Ziel und Herz ziehen in dieselbe Richtung."],
  [19, 21, "Die Sonne und die Welt: Ein starkes Zeichen. Etwas fühlt sich rund und richtig an."],
  [20, 13, "Das Gericht und der Tod: Ein Weckruf und eine Verwandlung. Zeit für etwas Neues."],
  [6, 19, "Die Liebenden und die Sonne: Viel Wärme und Nähe in diesen Karten."],
  [2, 18, "Die Hohepriesterin und der Mond: Das Bauchgefühl ist laut. Gut, darauf zu hören."],
  [9, 0, "Der Eremit und der Narr: Zwischen Ruhe und Aufbruch liegt ein spannender Weg."],
  [16, 13, "Der Turm und der Tod: Hier wird kräftig aufgeräumt, damit frische Luft hereinkommt."],
];

export interface ComboCard {
  id: string;
  reversed: boolean;
}

export const realmOf = (c: CardDef) => (c.arcana === "major" ? MAJOR_REALM : ELEMENT[c.suit!]);

/** Bis zu drei Sätze, die die Karten miteinander verbinden. */
export function combinationInsights(cards: ComboCard[], group: boolean): string[] {
  const defs = cards.map((c) => getCard(c.id));
  const out: string[] = [];

  // 1. Hinterlegte Paare (höchstens eins, das erste passende)
  const majors = new Set(defs.filter((d) => d.arcana === "major").map((d) => d.number));
  const pair = MAJOR_PAIRS.find(([a, b]) => majors.has(a) && majors.has(b));
  if (pair) out.push(pair[2]);

  // 2. Elemente: Paarung zweier Elemente oder ein klar führendes
  const count = new Map<Suit, number>();
  for (const d of defs) if (d.suit) count.set(d.suit, (count.get(d.suit) ?? 0) + 1);
  const sorted = [...count.entries()].sort((a, b) => b[1] - a[1]);
  if (sorted.length === 2) {
    const key = [sorted[0]![0], sorted[1]![0]].sort().join("+");
    out.push(ELEMENT_PAIRS[key]!);
  } else if (sorted[0] && sorted[0][1] >= 2 && (!sorted[1] || sorted[0][1] > sorted[1][1])) {
    const el = ELEMENT[sorted[0][0]];
    out.push(`Viele Karten sind ${el.name}. Es geht viel um ${el.realm}.`);
  }

  // 3. Doppelte Zahlen oder viele Hofkarten
  const nums = new Map<number, number>();
  for (const d of defs) if (d.arcana === "minor" && d.number <= 10) nums.set(d.number, (nums.get(d.number) ?? 0) + 1);
  const twin = [...nums.entries()].find(([, n]) => n >= 2);
  const courts = defs.filter((d) => d.arcana === "minor" && d.number > 10).length;
  if (twin) out.push(`Die Zahl ${twin[0]} kommt mehrmals vor. Sie steht für ${NUMBER_THEME[twin[0]]}.`);
  else if (courts >= 2)
    out.push(`Mehrere Personenkarten liegen hier, zum Beispiel König oder Königin. Sie zeigen verschiedene Seiten von ${group ? "euch" : "dir"}.`);

  // 4. Der Weg von der ersten zur letzten Karte
  if (defs.length >= 2) {
    const first = defs[0]!;
    const last = defs[defs.length - 1]!;
    const a = realmOf(first);
    const b = realmOf(last);
    if (a !== b) out.push(`Der Weg geht ${a.from} ${b.to}.`);
    else if (first.arcana === "minor") out.push(`Erste und letzte Karte gehören zusammen. Beide sprechen von ${a.realm}.`);
  }

  return out.slice(0, 3);
}
