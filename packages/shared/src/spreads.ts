/** Legungen (Konzept v2). Layout-Koordinaten in Karten-Einheiten: x = Kartenbreite+Abstand, y = Kartenhöhe+Abstand. */

export type SpreadId = "drei" | "kreuz" | "jahr" | "entscheidung" | "wir" | "keltisch" | "eine" | "lichter";

export interface PositionDef {
  label: string;
  /** Ein Satz, was diese Position bedeutet (Erklärung + Fallback-Deutung) */
  hint: string;
  x: number;
  y: number;
  /** Quer gelegt (Keltisches Kreuz, Position 2) */
  rotated?: boolean;
}

export interface SpreadDef {
  id: SpreadId;
  title: string;
  /** "Gut für …" */
  goodFor: string;
  description: string;
  minutes: string;
  /** Soft-Cap in Minuten */
  softCapMin: number;
  group: boolean;
  positions: PositionDef[];
}

export const SPREADS: Record<SpreadId, SpreadDef> = {
  drei: {
    id: "drei",
    title: "Drei Karten",
    goodFor: "Gut für den ersten Blick",
    description: "Der Klassiker: woher du kommst, wo du stehst, wohin es geht.",
    minutes: "ca. 4 Min.",
    softCapMin: 6,
    group: false,
    positions: [
      { label: "Vergangenheit", hint: "Diese Karte zeigt, was dich hierher gebracht hat.", x: -1, y: 0 },
      { label: "Gegenwart", hint: "Diese Karte zeigt, wo du gerade stehst.", x: 0, y: 0 },
      { label: "Zukunft", hint: "Diese Karte zeigt, wohin es geht.", x: 1, y: 0 },
    ],
  },
  kreuz: {
    id: "kreuz",
    title: "Das Kreuz",
    goodFor: "Gut für eine konkrete Frage",
    description: "Vier Karten: worum es geht, was du lassen und was du tun kannst.",
    minutes: "ca. 5 Min.",
    softCapMin: 7,
    group: false,
    positions: [
      { label: "Darum geht es", hint: "Diese Karte zeigt, worum es wirklich geht.", x: -1, y: 0 },
      { label: "Das solltest du lassen", hint: "Diese Karte zeigt, was dir gerade nicht hilft.", x: 1, y: 0 },
      { label: "Das solltest du tun", hint: "Diese Karte zeigt, was dir jetzt hilft.", x: 0, y: 0.55 },
      { label: "Dahin führt es", hint: "Diese Karte zeigt, wohin der Rat führt.", x: 0, y: -0.55 },
    ],
  },
  jahr: {
    id: "jahr",
    title: "Jahreslegung 2027",
    goodFor: "Gut zum Jahreswechsel – passt für alle",
    description: "Was du 2026 lässt, was du mitnimmst und was dich 2027 begleitet.",
    minutes: "ca. 5 Min.",
    softCapMin: 7,
    group: false,
    positions: [
      { label: "Was ich 2026 loslasse", hint: "Diese Karte zeigt, was du im alten Jahr zurücklassen darfst.", x: -0.55, y: -0.5 },
      { label: "Was ich mitnehme", hint: "Diese Karte zeigt, was du ins neue Jahr mitnimmst.", x: 0.55, y: -0.5 },
      { label: "Was 2027 auf mich wartet", hint: "Diese Karte zeigt ein Thema für 2027.", x: -0.55, y: 0.5 },
      { label: "Mein Leitstern für 2027", hint: "Diese Karte ist dein Kompass für das neue Jahr.", x: 0.55, y: 0.5 },
    ],
  },
  entscheidung: {
    id: "entscheidung",
    title: "Entscheidungsweg",
    goodFor: "Gut, wenn du zwischen zwei Wegen stehst",
    description: "Zwei Wege nebeneinander: was für jeden Weg spricht und wohin er führt.",
    minutes: "ca. 7 Min.",
    softCapMin: 9,
    group: false,
    positions: [
      { label: "Kern der Frage", hint: "Diese Karte zeigt, worum es bei der Entscheidung wirklich geht.", x: 0, y: 0.5 },
      { label: "Weg A: was dafür spricht", hint: "Diese Karte zeigt das Gute am ersten Weg.", x: -1, y: 0 },
      { label: "Weg A: wohin er führt", hint: "Diese Karte zeigt, wohin der erste Weg dich bringt.", x: -1, y: -1 },
      { label: "Weg B: was dafür spricht", hint: "Diese Karte zeigt das Gute am zweiten Weg.", x: 1, y: 0 },
      { label: "Weg B: wohin er führt", hint: "Diese Karte zeigt, wohin der zweite Weg dich bringt.", x: 1, y: -1 },
    ],
  },
  wir: {
    id: "wir",
    title: "Wir-Legung",
    goodFor: "Für Runden, die etwas mehr Zeit haben",
    description: "Jede Person zieht eine Karte für das, was sie mitbringt. Dazu zwei Karten für die ganze Runde.",
    minutes: "ca. 5–8 Min.",
    softCapMin: 10,
    group: true,
    // Personen-Positionen werden aus der Personenzahl erzeugt (siehe groupPositions)
    positions: [
      { label: "Was uns verbindet", hint: "Diese Karte zeigt, was diese Runde zusammenhält.", x: -0.55, y: 0.55 },
      { label: "Was uns 2027 erwartet", hint: "Diese Karte zeigt, was 2027 auf euch wartet.", x: 0.55, y: 0.55 },
    ],
  },
  eine: {
    id: "eine",
    title: "Eine Karte für jede:n",
    goodFor: "Am schnellsten – perfekt für die Party",
    description: "Jede Person zieht eine Karte als Wintergruß. Am Ende gibt es ein Bild für die ganze Runde.",
    minutes: "ca. 3 Min.",
    softCapMin: 6,
    group: true,
    positions: [],
  },
  lichter: {
    id: "lichter",
    title: "Drei Lichter für die Rauhnächte",
    goodFor: "Für die ganze Runde, passend zum Winter",
    description: "Drei Karten wie drei Kerzen: was bleibt, was neu beginnt und was euch 2027 begleitet.",
    minutes: "ca. 4 Min.",
    softCapMin: 7,
    group: true,
    positions: [
      { label: "Das Licht, das wir bewahren", hint: "Diese Karte zeigt, was aus diesem Jahr bleiben darf.", x: -1, y: 0.1 },
      { label: "Das Licht, das wir entzünden", hint: "Diese Karte zeigt, was neu beginnen möchte.", x: 0, y: -0.1 },
      { label: "Das Licht für 2027", hint: "Diese Karte zeigt, was euch durch das neue Jahr begleitet.", x: 1, y: 0.1 },
    ],
  },
  keltisch: {
    id: "keltisch",
    title: "Keltisches Kreuz",
    goodFor: "Die große Legung – dauert etwa 10 Minuten",
    description: "Die bekannteste große Legung. Zehn Karten schauen von allen Seiten auf eine Frage.",
    minutes: "ca. 8–10 Min.",
    softCapMin: 14,
    group: false,
    positions: [
      { label: "Die Situation", hint: "Diese Karte zeigt, worum es gerade geht.", x: -0.6, y: 0 },
      { label: "Was dich kreuzt", hint: "Diese Karte zeigt, was gerade im Weg liegt.", x: -0.6, y: 0, rotated: true },
      { label: "Die Wurzel", hint: "Diese Karte zeigt, woher alles kommt.", x: -0.6, y: 1 },
      { label: "Was hinter dir liegt", hint: "Diese Karte zeigt, was langsam vorbeigeht.", x: -1.6, y: 0 },
      { label: "Was über dir steht", hint: "Diese Karte zeigt dein Ziel.", x: -0.6, y: -1 },
      { label: "Was vor dir liegt", hint: "Diese Karte zeigt, was als Nächstes kommt.", x: 0.4, y: 0 },
      { label: "Du selbst", hint: "Diese Karte zeigt, wie es dir damit geht.", x: 1.55, y: 1.05 },
      { label: "Dein Umfeld", hint: "Diese Karte zeigt, was die Menschen um dich herum beitragen.", x: 1.55, y: 0.35 },
      { label: "Hoffnungen und Ängste", hint: "Diese Karte zeigt, was du dir wünschst oder fürchtest.", x: 1.55, y: -0.35 },
      { label: "Wohin es führt", hint: "Diese Karte zeigt, wie es ausgehen kann.", x: 1.55, y: -1.05 },
    ],
  },
};

export const SINGLE_SPREADS: SpreadId[] = ["drei", "jahr", "kreuz", "entscheidung", "keltisch"];
export const GROUP_SPREADS: SpreadId[] = ["eine", "lichter", "wir"];

export const GROUP_MIN = 2;
export const GROUP_MAX = 5;

/** Personen-Positionen einer Gruppenlegung: je Person eine Karte, nebeneinander. */
function personPositions(people: number, y: number, what: string, hint: (n: number) => string): PositionDef[] {
  return Array.from({ length: people }, (_, i) => ({
    label: `Person ${i + 1}${what}`,
    hint: hint(i + 1),
    x: (i - (people - 1) / 2) * (people > 3 ? 0.92 : 1),
    y,
  }));
}

export function groupPositions(spread: SpreadId, people: number): PositionDef[] {
  const n = Math.min(GROUP_MAX, Math.max(GROUP_MIN, Math.round(people) || GROUP_MIN));
  if (spread === "eine") return personPositions(n, 0, "", () => "Diese Karte ist dein Wintergruß.");
  if (spread === "wir")
    return [...personPositions(n, -0.5, ": was ich einbringe", () => "Diese Karte zeigt, was du in die Runde mitbringst."), ...SPREADS.wir.positions];
  return SPREADS[spread].positions;
}

export function positionsFor(spread: SpreadId, people = 0): PositionDef[] {
  return SPREADS[spread].group ? groupPositions(spread, people) : SPREADS[spread].positions;
}

/** Kartenzahl einer Legung */
export function cardCount(spread: SpreadId, people = 0): number {
  return positionsFor(spread, people).length;
}
