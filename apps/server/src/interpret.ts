import { buildReadingPrompt, fallbackReading, parseReading, type Interpretation, type ReadingInput } from "@tarot/shared";
import type { Llm } from "./llm.ts";

export interface InterpreterOptions {
  llm: Llm | null;
  timeoutMs: number;
  maxCallsPerDay: number;
  now?: () => number;
  log?: (msg: string, extra?: unknown) => void;
}

/** Ein KI-Call pro Session, mit Timeout, Tagesbudget und Fallback. */
export function createInterpreter(opts: InterpreterOptions) {
  const now = opts.now ?? Date.now;
  let day = "";
  let calls = 0;

  return async function interpret(input: ReadingInput): Promise<Interpretation> {
    if (!opts.llm) return fallbackReading(input);

    const today = new Date(now()).toISOString().slice(0, 10);
    if (today !== day) {
      day = today;
      calls = 0;
    }
    if (calls >= opts.maxCallsPerDay) {
      opts.log?.("LLM-Tagesbudget erschöpft, nutze Fallback");
      return fallbackReading(input);
    }
    calls++;

    const prompt = buildReadingPrompt(input);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs);
    try {
      const raw = await opts.llm.complete({ ...prompt, signal: ctrl.signal });
      const parsed = parseReading(raw, input.cards.length);
      if (!parsed) {
        opts.log?.("LLM-Antwort nicht parsebar, nutze Fallback");
        return fallbackReading(input);
      }
      return { ...parsed, source: "llm" };
    } catch (err) {
      opts.log?.("LLM-Fehler, nutze Fallback", String(err));
      return fallbackReading(input);
    } finally {
      clearTimeout(timer);
    }
  };
}
