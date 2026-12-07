import { z } from "zod";
import type { SpreadId } from "./spreads.ts";

export type ServerPhase = "setup" | "reading" | "finish";

/** Timeouts in Millisekunden. */
export const TIMEOUTS = {
  /** Einrichtung (Für wen, Legung, Thema, Deutungsart) */
  setup: 3 * 60_000,
  /** Keine Berührung → zurück in den Ruhezustand, alles gelöscht (clientseitig, per ?idle=… änderbar) */
  idleTouch: 60_000,
  /** Gesamtbild steht nach Ablauf der Legungszeit noch so lange */
  finish: 60_000,
  error: 8_000,
  /** So lange vor dem Soft-Cap erscheint der Hinweis */
  softCapWarnBefore: 60_000,
} as const;

/** Höchstlänge der KI-Texte, die angezeigt werden (Zeichen) */
export const MAX_CARD_TEXT = 480;
export const MAX_SYNTHESIS_TEXT = 560;
export const MAX_MOTTO_TEXT = 80;

export interface DrawnCard {
  id: string;
  nameDe: string;
  image: string;
  position: string;
  /** Was diese Position bedeutet */
  hint: string;
  reversed: boolean;
  keyword: string;
  /** Kurzer Bedeutungstext aus meanings.json */
  detail: string;
  /** Koordinaten im Lege-Muster */
  x: number;
  y: number;
  rotated?: boolean;
}

export interface Interpretation {
  /** Je Karte ein Deutungsabschnitt (3–4 Sätze) */
  cards: string[];
  /** Gesamtbild (ein Absatz) */
  synthesis: string;
  /** Leitsatz für das Gesamtbild */
  motto: string;
  source: "llm" | "fallback";
}

export interface SessionView {
  id: string;
  phase: ServerPhase;
  spread: SpreadId | null;
  /** Frage des gewählten Themen-Tags (fester Text, keine Gästeeingabe) */
  theme: string | null;
  /** Personenzahl bei Gruppenlegungen */
  people: number;
  /** Gast hat der KI-Deutung zugestimmt und die KI ist an */
  ai: boolean;
  cards: DrawnCard[] | null;
  deadline: number;
  softCapAt: number | null;
  serverNow: number;
}

// ---------- Request-Schemas ----------
// Bewusst keine Freitext-Felder: nur IDs, Zahlen und ein Schalter.
export const ConfigureBody = z
  .object({
    spread: z.enum(["drei", "kreuz", "jahr", "entscheidung", "wir", "keltisch", "eine", "lichter"]),
    tag: z.string().regex(/^[a-z0-9]{1,20}$/).nullable().optional(),
    people: z.number().int().min(2).max(5).optional(),
    ai: z.boolean(),
  })
  .strict();
export type ConfigureInput = z.infer<typeof ConfigureBody>;

export interface Meaning {
  keyword: string;
  upright: string;
  reversed: string;
}
export type MeaningsFile = Record<string, Meaning>;
