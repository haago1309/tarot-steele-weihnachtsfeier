/** Legungen (Konzept v2). Layout-Koordinaten in Karten-Einheiten: x = Kartenbreite+Abstand, y = Kartenhöhe+Abstand. */

export type SpreadId = "drei" | "kreuz" | "jahr" | "entscheidung" | "wir" | "keltisch";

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
      { label: "Vergangenheit", hint: "Sie zeigt, was dich hierher gebracht hat.", x: -1, y: 0 },
      { label: "Gegenwart", hint: "Sie beschreibt, wo du gerade stehst.", x: 0, y: 0 },
      { label: "Zukunft", hint: "Sie deutet an, wohin sich die Dinge bewegen.", x: 1, y: 0 },
    ],
  },
  kreuz: {
    id: "kreuz",
    title: "Das Kreuz",
    goodFor: "Gut für eine konkrete Frage",
    description: "Vier Karten, die klar sagen, worum es geht, was du lassen und was du tun solltest.",
    minutes: "ca. 5 Min.",
    softCapMin: 7,
    group: false,
    positions: [
      { label: "Darum geht es", hint: "Sie zeigt den Kern deiner Frage.", x: -1, y: 0 },
      { label: "Das solltest du lassen", hint: "Sie warnt vor einem Weg, der dich nicht weiterbringt.", x: 1, y: 0 },
      { label: "Das solltest du tun", hint: "Sie zeigt, was dich jetzt weiterbringt.", x: 0, y: 0.55 },
      { label: "Dahin führt es", hint: "Sie zeigt, wohin es führt, wenn du dem Rat folgst.", x: 0, y: -0.55 },
    ],
  },
  jahr: {
    id: "jahr",
    title: "Jahreslegung 2027",
    goodFor: "Gut zum Jahreswechsel – passt für alle",
    description: "Was du 2026 zurücklässt, was du mitnimmst und welcher Stern dich durch 2027 führt.",
    minutes: "ca. 5 Min.",
    softCapMin: 7,
    group: false,
    positions: [
      { label: "Was ich 2026 loslasse", hint: "Sie zeigt, was du im alten Jahr zurücklassen darfst.", x: -0.55, y: -0.5 },
      { label: "Was ich mitnehme", hint: "Sie zeigt die Kraft, die du ins neue Jahr trägst.", x: 0.55, y: -0.5 },
      { label: "Was 2027 auf mich wartet", hint: "Sie deutet an, welches Thema 2027 anklopft.", x: -0.55, y: 0.5 },
      { label: "Mein Leitstern für 2027", hint: "Sie ist dein Kompass für das kommende Jahr.", x: 0.55, y: 0.5 },
    ],
  },
  entscheidung: {
    id: "entscheidung",
    title: "Entscheidungsweg",
    goodFor: "Gut, wenn du zwischen zwei Wegen stehst",
    description: "Zwei Wege nebeneinander: was jeweils dafür spricht und wohin er führt.",
    minutes: "ca. 7 Min.",
    softCapMin: 9,
    group: false,
    positions: [
      { label: "Kern der Frage", hint: "Sie zeigt, worum es bei der Entscheidung wirklich geht.", x: 0, y: 0.5 },
      { label: "Weg A: was dafür spricht", hint: "Sie zeigt die Stärke des ersten Weges.", x: -1, y: 0 },
      { label: "Weg A: wohin er führt", hint: "Sie zeigt, wohin der erste Weg dich bringt.", x: -1, y: -1 },
      { label: "Weg B: was dafür spricht", hint: "Sie zeigt die Stärke des zweiten Weges.", x: 1, y: 0 },
      { label: "Weg B: wohin er führt", hint: "Sie zeigt, wohin der zweite Weg dich bringt.", x: 1, y: -1 },
    ],
  },
  wir: {
    id: "wir",
    title: "Wir-Legung",
    goodFor: "Gut für 2–5 Kolleg:innen zusammen",
    description: "Jede Person zieht eine Karte für das, was sie einbringt. Dazu zwei gemeinsame Karten für die Gruppe.",
    minutes: "ca. 6–10 Min.",
    softCapMin: 12,
    group: true,
    // Personen-Positionen werden aus den Namen erzeugt (siehe wirPositions)
    positions: [
      { label: "Was uns verbindet", hint: "Sie zeigt, was diese Runde zusammenhält.", x: -0.55, y: 0.55 },
      { label: "Was uns 2027 erwartet", hint: "Sie deutet an, was auf euch als Gruppe zukommt.", x: 0.55, y: 0.55 },
    ],
  },
  keltisch: {
    id: "keltisch",
    title: "Keltisches Kreuz",
    goodFor: "Für Mutige mit Zeit – die große Legung",
    description: "Die bekannteste große Legung: zehn Karten beleuchten eine Frage von allen Seiten.",
    minutes: "ca. 12–15 Min.",
    softCapMin: 18,
    group: false,
    positions: [
      { label: "Die Situation", hint: "Sie beschreibt, worum es gerade geht.", x: -0.6, y: 0 },
      { label: "Was dich kreuzt", hint: "Sie zeigt die Herausforderung, die sich quer stellt.", x: -0.6, y: 0, rotated: true },
      { label: "Die Wurzel", hint: "Sie zeigt, was tief darunter liegt.", x: -0.6, y: 1 },
      { label: "Was hinter dir liegt", hint: "Sie zeigt, was gerade abklingt.", x: -1.6, y: 0 },
      { label: "Was über dir steht", hint: "Sie zeigt dein bewusstes Ziel.", x: -0.6, y: -1 },
      { label: "Was vor dir liegt", hint: "Sie zeigt, was als Nächstes kommt.", x: 0.4, y: 0 },
      { label: "Du selbst", hint: "Sie zeigt, wie du dich in der Sache erlebst.", x: 1.55, y: 1.05 },
      { label: "Dein Umfeld", hint: "Sie zeigt, wie andere die Lage beeinflussen.", x: 1.55, y: 0.35 },
      { label: "Hoffnungen und Ängste", hint: "Sie zeigt, was du dir wünschst oder fürchtest.", x: 1.55, y: -0.35 },
      { label: "Wohin es führt", hint: "Sie zeigt das mögliche Ergebnis.", x: 1.55, y: -1.05 },
    ],
  },
};

export const SINGLE_SPREADS: SpreadId[] = ["drei", "jahr", "kreuz", "entscheidung", "keltisch"];

export const GROUP_MIN = 2;
export const GROUP_MAX = 5;

/** Positionen der Wir-Legung: je Person eine Karte (oben), dann zwei gemeinsame (unten). */
export function wirPositions(names: string[]): PositionDef[] {
  const n = names.length;
  const persons = names.map((name, i) => ({
    label: `${name}: was ich einbringe`,
    hint: `Sie zeigt, was ${name} in die Runde einbringt.`,
    x: (i - (n - 1) / 2) * (n > 3 ? 0.92 : 1),
    y: -0.5,
  }));
  return [...persons, ...SPREADS.wir.positions];
}

export function positionsFor(spread: SpreadId, names: string[] = []): PositionDef[] {
  return spread === "wir" ? wirPositions(names) : SPREADS[spread].positions;
}
