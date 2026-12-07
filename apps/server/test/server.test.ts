import { describe, expect, it, vi } from "vitest";
import {
  DECK,
  SPREADS,
  buildReadingPrompt,
  cleanTheme,
  drawSpread,
  fallbackReading,
  parseReading,
  type ReadingInput,
  type SpreadId,
} from "@tarot/shared";
import { cryptoRng } from "../src/draw.ts";
import { createInterpreter } from "../src/interpret.ts";
import { loadMeanings } from "../src/meanings.ts";
import { SessionError, SessionStore } from "../src/session.ts";
import { buildApp } from "../src/app.ts";
import type { Llm } from "../src/llm.ts";

const meanings = loadMeanings();

function makeStore(interpret = vi.fn(async (i: ReadingInput) => fallbackReading(i))) {
  let t = 1_000_000;
  const clock = { now: () => t, advance: (ms: number) => (t += ms) };
  const store = new SessionStore({
    now: clock.now,
    draw: (spread, names) => drawSpread(spread, meanings, cryptoRng, names),
    interpret,
  });
  return { store, clock, interpret };
}

const input = (spread: SpreadId = "drei", names: string[] = []): ReadingInput => ({
  spread,
  theme: "Umzug",
  name: spread === "wir" ? null : "Anna",
  names,
  cards: drawSpread(spread, meanings, cryptoRng, names),
});

describe("Deck, Legungen, Zug", () => {
  it("hat 78 eindeutige Karten mit Bedeutungen", () => {
    expect(DECK).toHaveLength(78);
    expect(new Set(DECK.map((c) => c.id)).size).toBe(78);
    for (const c of DECK) expect(meanings[c.id]?.upright.length).toBeGreaterThan(10);
  });

  it.each(Object.keys(SPREADS) as SpreadId[])("zieht für %s die richtige Zahl verschiedener Karten", (spread) => {
    const names = spread === "wir" ? ["Tom", "Anna", "Mo"] : [];
    const expected = spread === "wir" ? 5 : SPREADS[spread].positions.length;
    for (let i = 0; i < 50; i++) {
      const cards = drawSpread(spread, meanings, cryptoRng, names);
      expect(cards).toHaveLength(expected);
      expect(new Set(cards.map((c) => c.id)).size).toBe(expected);
    }
  });

  it("hat ein Keltisches Kreuz mit 10 Karten und einer quer liegenden", () => {
    const cards = drawSpread("keltisch", meanings, cryptoRng);
    expect(cards).toHaveLength(10);
    expect(cards.filter((c) => c.rotated)).toHaveLength(1);
  });

  it("benennt Wir-Positionen nach den Personen", () => {
    const cards = drawSpread("wir", meanings, cryptoRng, ["Tom", "Anna"]);
    expect(cards.map((c) => c.position)).toEqual(["Tom: was ich einbringe", "Anna: was ich einbringe", "Was uns verbindet", "Was uns 2027 erwartet"]);
  });

  it("nutzt den reversed-Text bei umgekehrten Karten", () => {
    const cards = drawSpread("drei", meanings, () => 1);
    for (const c of cards) expect(c.detail).toBe(c.reversed ? meanings[c.id]!.reversed : meanings[c.id]!.upright);
  });
});

describe("Deutung", () => {
  it("Fallback liefert je Karte mehrere Sätze, Gesamtbild und Leitsatz", () => {
    const r = fallbackReading(input("keltisch"));
    expect(r.cards).toHaveLength(10);
    for (const c of r.cards) expect(c.split(/[.!?]\s/).length).toBeGreaterThanOrEqual(3);
    expect(r.synthesis.length).toBeGreaterThan(80);
    expect(r.motto.length).toBeGreaterThan(3);
  });

  it("Prompt enthält Positionen, Thema und Namen und skaliert max_tokens", () => {
    const p = buildReadingPrompt(input("wir", ["Tom", "Anna"]));
    expect(p.user).toContain("Tom: was ich einbringe");
    expect(p.user).toContain('"Umzug"');
    expect(buildReadingPrompt(input("keltisch")).maxTokens).toBeGreaterThan(p.maxTokens);
  });

  it("parst JSON auch mit Text drumherum und prüft die Kartenzahl", () => {
    const raw = 'Hier: {"cards":["a","b","c"],"synthesis":"s","motto":"m"} fertig';
    expect(parseReading(raw, 3)?.motto).toBe("m");
    expect(parseReading(raw, 4)).toBeNull();
    expect(parseReading("kein json", 3)).toBeNull();
  });

  it("nutzt die KI und fällt bei Fehler, Budget und Timeout zurück", async () => {
    const ok: Llm = { name: "fake", complete: async () => '{"cards":["x","y","z"],"synthesis":"s","motto":"m"}' };
    const interp = createInterpreter({ llm: ok, timeoutMs: 1000, maxCallsPerDay: 1 });
    expect((await interp(input())).source).toBe("llm");
    expect((await interp(input())).source).toBe("fallback");

    const bad: Llm = { name: "bad", complete: async () => { throw new Error("down"); } };
    expect((await createInterpreter({ llm: bad, timeoutMs: 1000, maxCallsPerDay: 9 })(input())).source).toBe("fallback");

    const hang: Llm = {
      name: "hang",
      complete: ({ signal }) => new Promise((_, rej) => signal?.addEventListener("abort", () => rej(new Error("abort")))),
    };
    expect((await createInterpreter({ llm: hang, timeoutMs: 20, maxCallsPerDay: 9 })(input())).source).toBe("fallback");
  });

  it("bereinigt Themen", () => {
    expect(cleanTheme("   ")).toBeNull();
    expect(cleanTheme("a".repeat(500))).toHaveLength(140);
    expect(cleanTheme("<b>Job</b>")).toBe("b Job /b");
  });
});

describe("SessionStore", () => {
  it("läuft den Happy Path durch und startet die Deutung genau einmal beim Konfigurieren", async () => {
    const { store, interpret } = makeStore();
    const s = store.start();
    expect(s.phase).toBe("setup");
    const r = store.configure(s.id, { spread: "jahr", theme: "  Neues\n Jahr ", name: "Anna" });
    expect(r.phase).toBe("reading");
    expect(r.cards).toHaveLength(4);
    expect(r.theme).toBe("Neues Jahr");
    expect(interpret).toHaveBeenCalledTimes(1);
    const a = await store.interpret(s.id);
    expect(await store.interpret(s.id)).toBe(a);
    expect(interpret).toHaveBeenCalledTimes(1);
    expect(store.end(s.id, "finish")?.phase).toBe("finish");
    store.end(s.id, "idle");
    expect(store.active).toBe(false);
  });

  it("verlangt 2–5 Namen für die Wir-Legung", () => {
    const { store } = makeStore();
    const s = store.start();
    expect(() => store.configure(s.id, { spread: "wir", names: ["Tom"] })).toThrow(/2 bis 5/);
    expect(store.configure(s.id, { spread: "wir", names: ["Tom", " ", "Anna"] }).names).toEqual(["Tom", "Anna"]);
  });

  it("hält nur eine Session – ein neuer Start ersetzt die alte", () => {
    const { store } = makeStore();
    const a = store.start();
    const b = store.start();
    expect(() => store.get(a.id)).toThrow(SessionError);
    expect(store.get(b.id).id).toBe(b.id);
  });

  it("verwirft die Session nach Setup-Timeout", () => {
    const { store, clock } = makeStore();
    store.start();
    clock.advance(3 * 60_000 + 1);
    expect(store.active).toBe(false);
  });

  it("erzwingt nach dem Soft-Cap der Legung das Finish und danach idle", () => {
    const { store, clock } = makeStore();
    const s = store.start();
    store.configure(s.id, { spread: "drei" });
    clock.advance(SPREADS.drei.softCapMin * 60_000 - 1000);
    expect(store.get(s.id).phase).toBe("reading");
    clock.advance(1000);
    expect(store.get(s.id).phase).toBe("finish");
    clock.advance(60_001);
    expect(store.active).toBe(false);
  });

  it("verbietet Aktionen in falscher Phase", () => {
    const { store } = makeStore();
    const s = store.start();
    expect(() => store.end(s.id, "finish")).toThrow(SessionError);
    store.configure(s.id, { spread: "drei" });
    expect(() => store.configure(s.id, { spread: "drei" })).toThrow(/Phase reading/);
  });

  it("liefert keine Geister-Deutung, wenn die Session während des KI-Calls endet", async () => {
    let resolve!: (v: unknown) => void;
    const slow = vi.fn(() => new Promise((r) => (resolve = r)));
    const { store } = makeStore(slow as never);
    const s = store.start();
    const v = store.configure(s.id, { spread: "drei" });
    const p = store.interpret(s.id);
    store.end(s.id, "idle");
    resolve(fallbackReading({ spread: "drei", theme: null, name: null, names: [], cards: v.cards! }));
    await expect(p).rejects.toThrow(/beendet/);
  });
});

describe("HTTP-API", () => {
  it("läuft unter dem geheimen Basispfad", async () => {
    const { store } = makeStore();
    const app = await buildApp({ store, basePath: "geheim", webDist: "/nonexistent" });
    expect((await app.inject({ method: "GET", url: "/api/health" })).statusCode).toBe(404);
    expect((await app.inject({ method: "GET", url: "/geheim/api/health" })).json()).toMatchObject({ ok: true, active: false });

    const s = (await app.inject({ method: "POST", url: "/geheim/api/session/start" })).json();
    const bad = await app.inject({ method: "POST", url: `/geheim/api/session/${s.id}/configure`, payload: { spread: "x" } });
    expect(bad.statusCode).toBe(400);
    const wirBad = await app.inject({ method: "POST", url: `/geheim/api/session/${s.id}/configure`, payload: { spread: "wir", names: ["A"] } });
    expect(wirBad.statusCode).toBe(400);
    const conf = (await app.inject({ method: "POST", url: `/geheim/api/session/${s.id}/configure`, payload: { spread: "kreuz", theme: "Job" } })).json();
    expect(conf.cards).toHaveLength(4);
    const interp = (await app.inject({ method: "POST", url: `/geheim/api/session/${s.id}/interpret` })).json();
    expect(interp.cards).toHaveLength(4);
    const ended = await app.inject({ method: "POST", url: `/geheim/api/session/${s.id}/end`, payload: { to: "idle" } });
    expect(ended.statusCode).toBe(200);
    expect((await app.inject({ method: "GET", url: `/geheim/api/session/${s.id}` })).statusCode).toBe(404);
    await app.close();
  });
});
