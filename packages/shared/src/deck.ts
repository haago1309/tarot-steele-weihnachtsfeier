/** Die 78 Karten des Rider–Waite-Decks mit stabilen IDs und deutschen Namen. */

export type Suit = "kelche" | "staebe" | "schwerter" | "muenzen";
export type Arcana = "major" | "minor";

export interface CardDef {
  /** Stabile ID, z. B. "major-00" oder "kelche-07" */
  id: string;
  arcana: Arcana;
  suit?: Suit;
  /** 0–21 für große Arkana, 1–14 für kleine (11 Bube, 12 Ritter, 13 Königin, 14 König) */
  number: number;
  nameDe: string;
  nameEn: string;
  /** Dateiname unter /cards */
  image: string;
}

const MAJORS: Array<[string, string]> = [
  ["Der Narr", "The Fool"],
  ["Der Magier", "The Magician"],
  ["Die Hohepriesterin", "The High Priestess"],
  ["Die Herrscherin", "The Empress"],
  ["Der Herrscher", "The Emperor"],
  ["Der Hierophant", "The Hierophant"],
  ["Die Liebenden", "The Lovers"],
  ["Der Wagen", "The Chariot"],
  ["Die Kraft", "Strength"],
  ["Der Eremit", "The Hermit"],
  ["Das Rad des Schicksals", "Wheel of Fortune"],
  ["Die Gerechtigkeit", "Justice"],
  ["Der Gehängte", "The Hanged Man"],
  ["Der Tod", "Death"],
  ["Die Mäßigkeit", "Temperance"],
  ["Der Teufel", "The Devil"],
  ["Der Turm", "The Tower"],
  ["Der Stern", "The Star"],
  ["Der Mond", "The Moon"],
  ["Die Sonne", "The Sun"],
  ["Das Gericht", "Judgement"],
  ["Die Welt", "The World"],
];

const SUITS: Array<{ suit: Suit; de: string; en: string }> = [
  { suit: "staebe", de: "Stäbe", en: "Wands" },
  { suit: "kelche", de: "Kelche", en: "Cups" },
  { suit: "schwerter", de: "Schwerter", en: "Swords" },
  { suit: "muenzen", de: "Münzen", en: "Pentacles" },
];

const RANKS_DE = ["Ass", "Zwei", "Drei", "Vier", "Fünf", "Sechs", "Sieben", "Acht", "Neun", "Zehn", "Bube", "Ritter", "Königin", "König"];
const RANKS_EN = ["Ace", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Page", "Knight", "Queen", "King"];

const pad = (n: number) => String(n).padStart(2, "0");

export const DECK: readonly CardDef[] = Object.freeze([
  ...MAJORS.map(([de, en], i): CardDef => ({
    id: `major-${pad(i)}`,
    arcana: "major",
    number: i,
    nameDe: de,
    nameEn: en,
    image: `major-${pad(i)}.jpg`,
  })),
  ...SUITS.flatMap(({ suit, de, en }) =>
    RANKS_DE.map((rank, i): CardDef => ({
      id: `${suit}-${pad(i + 1)}`,
      arcana: "minor",
      suit,
      number: i + 1,
      nameDe: `${rank} der ${de}`,
      nameEn: `${RANKS_EN[i]} of ${en}`,
      image: `${suit}-${pad(i + 1)}.jpg`,
    })),
  ),
]);

export const CARD_BY_ID: ReadonlyMap<string, CardDef> = new Map(DECK.map((c) => [c.id, c]));

export function getCard(id: string): CardDef {
  const c = CARD_BY_ID.get(id);
  if (!c) throw new Error(`Unbekannte Karte: ${id}`);
  return c;
}
