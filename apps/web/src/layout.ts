/** Rechnet die Lege-Koordinaten einer Legung in Positionen und Kartengröße für eine Fläche um. */
export const CARD_RATIO = 527 / 300; // Höhe / Breite
const STEP_X = 1.14;
const STEP_Y = 1.07;

export interface Slot {
  /** Mittelpunkt relativ zur Flächenmitte; y wächst nach UNTEN (Bildschirm-Koordinaten) */
  cx: number;
  cy: number;
  rotated: boolean;
}

export interface FittedLayout {
  cardW: number;
  cardH: number;
  slots: Slot[];
}

export function fitLayout(cards: Array<{ x: number; y: number; rotated?: boolean }>, availW: number, availH: number): FittedLayout {
  // In Einheiten von Kartenbreite = 1
  const h = CARD_RATIO;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const c of cards) {
    const px = c.x * STEP_X;
    const py = c.y * STEP_Y * h;
    const hw = c.rotated ? h / 2 : 0.5;
    const hh = c.rotated ? 0.5 : h / 2;
    minX = Math.min(minX, px - hw);
    maxX = Math.max(maxX, px + hw);
    minY = Math.min(minY, py - hh);
    maxY = Math.max(maxY, py + hh);
  }
  const w = maxX - minX;
  const hgt = maxY - minY;
  // Nie größer als bei drei Karten in einer Reihe
  const scale = Math.min(availW / w, availH / hgt, availW / (3 * STEP_X));
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;
  return {
    cardW: scale,
    cardH: scale * h,
    slots: cards.map((c) => ({
      cx: (c.x * STEP_X - midX) * scale,
      cy: (c.y * STEP_Y * h - midY) * scale,
      rotated: !!c.rotated,
    })),
  };
}
