import type { DrawnCard } from "@tarot/shared";

/** Gemeinsame Zeitachse für 3D und 2D. */
export const FLIGHT_MS = 1300;
export const FLIP_MS = 700;

export const cardUrl = (image: string) => new URL(`cards/${image}`, document.baseURI).toString();

/** Zustand einer Karte im Ablauf (Zeitstempel aus performance.now()). */
export interface CardVisual {
  card: DrawnCard;
  drawnAt: number | null;
  openedAt: number | null;
}

export interface StageProps {
  /** Bedienfeld sichtbar (im Querformat rechts als Spalte, die Bühne rückt nach links) */
  withPanel: boolean;
  visuals: CardVisual[];
  focus: number | null;
  /** Stapel sichtbar (noch Karten übrig) */
  deckVisible: boolean;
  /** Stapel leuchtet: jetzt antippen */
  deckActive: boolean;
  shuffleAt: number | null;
  /** Ruhige Darstellung (Fehler) */
  paused: boolean;
  onDeckTap: () => void;
  onCardTap: (i: number) => void;
  onFlip: () => void;
}
