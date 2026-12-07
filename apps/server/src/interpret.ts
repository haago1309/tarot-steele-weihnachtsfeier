import { existsSync } from "node:fs";
import { buildReadingPrompt, fallbackReading, guardReading, parseReading, type Interpretation, type ReadingInput } from "@tarot/shared";
import type { Llm } from "./llm.ts";

export interface InterpreterOptions {
  llm: Llm | null;
  timeoutMs: number;
  maxCallsPerDay: number;
  maxCallsPerHour: number;
  /** Liegt diese Datei vor, ist die KI sofort aus (ohne Neustart). Siehe Runbook. */
  killSwitchFile?: string;
  now?: () => number;
  /** Nur inhaltsfreie Meldungen (kein Thema, keine Karten, keine Deutung) */
  log?: (msg: string) => void;
}

export interface Interpreter {
  (input: ReadingInput, useAi: boolean): Promise<Interpretation>;
  /** Kann gerade eine KI-Deutung angeboten werden? (KI konfiguriert, Schalter an, Budget frei) */
  aiAvailable(): boolean;
}

/** Höchstens ein KI-Call pro Legung, mit Timeout, Stunden- und Tagesbudget, Schalter und Fallback. */
export function createInterpreter(opts: InterpreterOptions): Interpreter {
  const now = opts.now ?? Date.now;
  let day = "";
  let dayCalls = 0;
  let hourCalls: number[] = [];

  const switchedOff = () => !!opts.killSwitchFile && existsSync(opts.killSwitchFile);
  const budgetLeft = () => {
    const t = now();
    const today = new Date(t).toISOString().slice(0, 10);
    if (today !== day) {
      day = today;
      dayCalls = 0;
    }
    hourCalls = hourCalls.filter((c) => t - c < 3_600_000);
    return dayCalls < opts.maxCallsPerDay && hourCalls.length < opts.maxCallsPerHour;
  };
  const aiAvailable = () => !!opts.llm && !switchedOff() && budgetLeft();

  const interpret = async (input: ReadingInput, useAi: boolean): Promise<Interpretation> => {
    if (!useAi || !opts.llm) return fallbackReading(input);
    if (switchedOff()) {
      opts.log?.("KI-Schalter aus, nutze Fallback");
      return fallbackReading(input);
    }
    if (!budgetLeft()) {
      opts.log?.("KI-Budget (Stunde/Tag) erschöpft, nutze Fallback");
      return fallbackReading(input);
    }
    dayCalls++;
    hourCalls.push(now());

    const prompt = buildReadingPrompt(input);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs);
    try {
      const raw = await opts.llm.complete({ ...prompt, signal: ctrl.signal });
      const parsed = parseReading(raw, input.cards.length);
      if (!parsed) {
        opts.log?.("KI-Antwort nicht lesbar, nutze Fallback");
        return fallbackReading(input);
      }
      const { reading, replaced } = guardReading(parsed, input);
      if (replaced) opts.log?.(`Leitplanken: ${replaced} Abschnitt(e) durch klassische Deutung ersetzt`);
      return reading;
    } catch (err) {
      const e = err as { name?: string; status?: number };
      opts.log?.(`KI-Fehler (${e.name === "AbortError" ? "Zeitlimit" : (e.status ?? e.name ?? "unbekannt")}), nutze Fallback`);
      return fallbackReading(input);
    } finally {
      clearTimeout(timer);
    }
  };
  return Object.assign(interpret, { aiAvailable });
}
