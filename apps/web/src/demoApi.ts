/**
 * Demo-Modus (VITE_DEMO=1): bildet den Server komplett im Browser nach, damit die Steele
 * ohne Backend als statische Seite läuft. Als claude.ai-Artifact mit der Fähigkeit "sample"
 * kommt die Deutung von Claude (auf dem Konto der betrachtenden Person); sonst lokaler Fallback.
 */
import {
  GROUP_MIN,
  SPREADS,
  TIMEOUTS,
  buildReadingPrompt,
  drawSpread,
  fallbackReading,
  findTag,
  guardReading,
  parseReading,
  type ConfigureInput,
  type Interpretation,
  type MeaningsFile,
  type ReadingInput,
  type SessionView,
} from "@tarot/shared";
import meaningsJson from "../../../data/meanings.json";
import { ApiError } from "./apiError.ts";

const meanings = meaningsJson as MeaningsFile;

type SampleFn = ((input: string, opts?: Record<string, unknown>) => Promise<{ text: string }>) & {
  json: (input: string, opts?: Record<string, unknown>) => Promise<unknown>;
};

let samplePromise: Promise<SampleFn | null> | null = null;
function getSample(): Promise<SampleFn | null> {
  // VITE_DEMO_AI=0: Vorschau ganz ohne KI (nur klassische Deutung)
  if (import.meta.env.VITE_DEMO_AI === "0") return Promise.resolve(null);
  const c = (window as unknown as { claude?: { use?: (n: string) => Promise<unknown> } }).claude;
  if (!c?.use) return Promise.resolve(null);
  samplePromise ??= c.use("sample").then((s) => (s as SampleFn | null) ?? null).catch(() => null);
  return samplePromise;
}
// früh anstoßen, damit die Fähigkeit bereitsteht
void getSample();

interface S extends SessionView {
  interpretation: Promise<Interpretation> | null;
}
let current: S | null = null;

const rnd = (max: number) => {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0]! % max;
};

function sweep() {
  if (!current) return;
  const t = Date.now();
  if (current.phase === "reading" && current.softCapAt && t >= current.softCapAt) {
    current.phase = "finish";
    current.deadline = t + TIMEOUTS.finish;
  } else if (t >= current.deadline) current = null;
}

function need(id: string): S {
  sweep();
  if (!current || current.id !== id) throw new ApiError(404, "Session unbekannt oder abgelaufen");
  return current;
}

const view = (s: S): SessionView => {
  const { interpretation: _i, ...rest } = s;
  return { ...rest, serverNow: Date.now() };
};
const wait = <T>(v: T, ms = 120) => new Promise<T>((r) => setTimeout(() => r(v), ms));

async function interpretWithClaude(input: ReadingInput, useAi: boolean): Promise<Interpretation> {
  if (!useAi) return wait(fallbackReading(input), 300);
  const sample = await getSample();
  if (!sample) return wait(fallbackReading(input), 1200);
  const p = buildReadingPrompt(input);
  try {
    const value = await sample.json(`${p.system}\n\n${p.user}`, { cache: false });
    const parsed = parseReading(value, input.cards.length);
    if (parsed) return guardReading(parsed, input).reading;
  } catch {
    /* not_granted, rate_limited, … → Fallback */
  }
  return fallbackReading(input);
}

export const demoApi = {
  health: async () => ({ ok: true, active: !!current, ai: import.meta.env.VITE_DEMO_AI !== "0", llm: "demo" }),
  start: async () => {
    const t = Date.now();
    current = {
      id: crypto.randomUUID?.() ?? String(t),
      phase: "setup",
      spread: null,
      theme: null,
      people: 0,
      ai: false,
      cards: null,
      deadline: t + TIMEOUTS.setup,
      softCapAt: null,
      serverNow: t,
      interpretation: null,
    };
    return wait(view(current));
  },
  get: async (id: string) => view(need(id)),
  configure: async (id: string, input: ConfigureInput) => {
    const s = need(id);
    const spread = SPREADS[input.spread];
    s.spread = spread.id;
    s.theme = findTag(input.tag, spread.group)?.question ?? null;
    s.people = spread.group ? (input.people ?? GROUP_MIN) : 0;
    s.ai = input.ai;
    s.cards = drawSpread(spread.id, meanings, rnd, s.people);
    s.phase = "reading";
    s.softCapAt = Date.now() + spread.softCapMin * 60_000;
    s.deadline = s.softCapAt + TIMEOUTS.finish;
    s.interpretation = interpretWithClaude({ spread: spread.id, theme: s.theme, people: s.people, cards: s.cards }, s.ai);
    return wait(view(s));
  },
  interpret: async (id: string): Promise<Interpretation> => {
    const s = need(id);
    const r = await s.interpretation!;
    if (current !== s) throw new ApiError(404, "Session beendet");
    return r;
  },
  end: async (id: string, to: "finish" | "idle") => {
    const s = need(id);
    if (to === "idle") {
      current = null;
      return { ended: true };
    }
    s.phase = "finish";
    s.deadline = Date.now() + TIMEOUTS.finish;
    return view(s);
  },
};
