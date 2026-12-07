import { z } from "zod";
import type { SpreadId } from "./spreads.ts";

export type ServerPhase = "setup" | "reading" | "finish";

/** Timeouts in Millisekunden. */
export const TIMEOUTS = {
  /** Einrichtung (Für wen, Legung, Thema) */
  setup: 3 * 60_000,
  /** Keine Berührung während einer Lesung → zurück in den Ruhezustand (clientseitig) */
  idleTouch: 3 * 60_000,
  finish: 60_000,
  error: 30_000,
  /** So lange vor dem Soft-Cap erscheint der Hinweis */
  softCapWarnBefore: 60_000,
} as const;

export const THEME_MAX_LEN = 140;
export const NAME_MAX_LEN = 20;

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
  /** Leitsatz für das Foto-Finish */
  motto: string;
  source: "llm" | "fallback";
}

export interface SessionView {
  id: string;
  phase: ServerPhase;
  spread: SpreadId | null;
  theme: string | null;
  name: string | null;
  names: string[];
  cards: DrawnCard[] | null;
  deadline: number;
  softCapAt: number | null;
  serverNow: number;
}

// ---------- Request-Schemas ----------
export const ConfigureBody = z.object({
  spread: z.enum(["drei", "kreuz", "jahr", "entscheidung", "wir", "keltisch"]),
  theme: z.string().max(500).nullable().optional(),
  name: z.string().max(100).nullable().optional(),
  names: z.array(z.string().max(100)).max(5).optional(),
});
export type ConfigureInput = z.infer<typeof ConfigureBody>;

export interface Meaning {
  keyword: string;
  upright: string;
  reversed: string;
}
export type MeaningsFile = Record<string, Meaning>;
