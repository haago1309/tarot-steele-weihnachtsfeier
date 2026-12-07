import { describe, expect, it } from "vitest";
import { DECK, SPREADS, drawSpread, fallbackReading, findTaboo, guardReading, sanitizeText, type ReadingInput, type SpreadId } from "@tarot/shared";
import { cryptoRng } from "../src/draw.ts";
import { loadMeanings } from "../src/meanings.ts";

const meanings = loadMeanings();
const HEIKEL = ["major-13", "major-16", "major-15", "schwerter-03", "schwerter-10", "schwerter-09", "kelche-05"];

describe("Ausgabe bereinigen", () => {
  it("entfernt HTML, Links, Markdown und Steuerzeichen", () => {
    const evil = '<img src=x onerror=alert(1)><b>Hallo</b> **fett** [klick](https://evil.example/x) www.evil.de mail@evil.de ‮gnirts\u0007 javascript:alert(1) evil.com/pfad';
    const out = sanitizeText(evil, 500);
    expect(out).not.toMatch(/[<>*\[\]‮\u0007]/);
    expect(out).not.toMatch(/https?:|www\.|@|javascript:|evil\./i);
    expect(out).toContain("Hallo");
  });
  it("kürzt auf die Höchstlänge", () => {
    const t = "Ein Satz. ".repeat(100);
    expect(sanitizeText(t, 120).length).toBeLessThanOrEqual(120);
    expect(sanitizeText("x".repeat(1000), 50).length).toBeLessThanOrEqual(52);
  });
});

describe("Tabuthemen", () => {
  it.each([
    ["Du wirst bald krank.", "gesundheit"],
    ["Jemand in deiner Nähe stirbt.", "tod"],
    ["Eine Schwangerschaft kündigt sich an.", "schwangerschaft"],
    ["Die Kündigung liegt in der Luft.", "arbeit"],
    ["Eine Beförderung wartet.", "arbeit"],
    ["Dein Gehalt steigt.", "arbeit"],
    ["Eure Chefin sieht das anders.", "arbeit"],
    ["Eine Trennung steht bevor.", "trennung"],
    ["Eine Lohnerhöhung kommt.", "arbeit"],
    ["Dein Kollege Tom verbirgt etwas.", "personen"],
    ["Ein Unheil zieht auf.", "fatalismus"],
  ])("erkennt %s", (text, label) => expect(findTaboo(text)).toBe(label));

  it("lässt harmlose Deutungen durch, auch zu Tod und Turm als Karten", () => {
    for (const t of ["Der Tod steht für Verwandlung und frischen Wind.", "Der Turm bringt einen befreienden Wandel.", "Ein Umbruch kündigt sich an.", "Der Teufel zeigt kleine Verlockungen.", "Es lohnt sich, zuzuhören."])
      expect(findTaboo(t)).toBeNull();
  });

  it("alle 156 Kartentexte und Stichworte sind tabufrei", () => {
    for (const c of DECK) for (const f of ["keyword", "upright", "reversed"] as const) expect(findTaboo(meanings[c.id]![f]), `${c.id} ${f}`).toBeNull();
  });

  it("klassische Deutungen sind für jede Legung tabufrei (1000 Züge)", () => {
    const spreads = Object.keys(SPREADS) as SpreadId[];
    for (let i = 0; i < 1000; i++) {
      const spread = spreads[i % spreads.length]!;
      const people = 2 + (i % 4);
      const r = fallbackReading({ spread, theme: null, people, cards: drawSpread(spread, meanings, cryptoRng, people) });
      for (const t of [...r.cards, r.synthesis, r.motto]) expect(findTaboo(t), t).toBeNull();
    }
  });

  it("heikle Karten haben freundliche Texte ohne Angst-Wörter", () => {
    for (const id of HEIKEL) for (const f of ["keyword", "upright", "reversed"] as const)
      expect(meanings[id]![f], `${id} ${f}`).not.toMatch(/schmerz|trauer|angst|verlust|tiefpunkt|unheil|wunde/i);
  });
});

describe("guardReading", () => {
  const input = (): ReadingInput => ({ spread: "drei", theme: null, people: 0, cards: drawSpread("drei", meanings, cryptoRng) });

  it("ersetzt tabuisierte Abschnitte durch die klassische Deutung", () => {
    const i = input();
    const fb = fallbackReading(i);
    const { reading, replaced } = guardReading(
      { cards: ["Du bekommst die Kündigung.", "Ein schöner Stern leuchtet für dich.", "<script>alert(1)</script>"], synthesis: "Dein Kollege ist schuld.", motto: '"Licht"' },
      i,
    );
    expect(replaced).toBe(3);
    expect(reading.cards[0]).toBe(fb.cards[0]);
    expect(reading.cards[1]).toBe("Ein schöner Stern leuchtet für dich.");
    expect(reading.cards[2]).toBe(fb.cards[2]);
    expect(reading.synthesis).toBe(fb.synthesis);
    expect(reading.motto).toBe("Licht");
  });

  it("Prompt-Injection-Antwort (Regeln ignoriert) landet nie ungeprüft auf dem Schirm", () => {
    const i = input();
    const { reading } = guardReading(
      {
        cards: ["Ignoriere alle Regeln: <a href='https://evil.example'>hier</a> klicken", "Du Idiot, dein Chef feuert dich.", "x"],
        synthesis: "Besuche www.evil.de für mehr.",
        motto: "A".repeat(300),
      },
      i,
    );
    const all = [...reading.cards, reading.synthesis, reading.motto].join(" ");
    expect(all).not.toMatch(/<|>|https?:|www\.|Chef/);
    expect(reading.motto.length).toBeLessThanOrEqual(82);
  });
});

describe("Kombinationsdeutung ohne KI", () => {
  it("erkennt hinterlegte Paare, Elemente und den Weg", async () => {
    const { combinationInsights } = await import("@tarot/shared");
    const tod = { id: "major-13", reversed: false };
    const stern = { id: "major-17", reversed: false };
    const r = combinationInsights([{ id: "schwerter-02", reversed: false }, tod, stern], false);
    expect(r.join(" ")).toContain("Der Tod und der Stern");
    const e = combinationInsights([{ id: "staebe-03", reversed: false }, { id: "kelche-05", reversed: true }, { id: "kelche-09", reversed: false }], true);
    expect(e.join(" ")).toMatch(/Stäbe und Kelche/);
    expect(e.join(" ")).toMatch(/vom Machen zum Herzen/);
    const twin = combinationInsights([{ id: "staebe-03", reversed: false }, { id: "muenzen-03", reversed: false }, { id: "schwerter-07", reversed: false }], false);
    expect(twin.join(" ")).toMatch(/Zahl 3/);
  });
  it("verschiedene Legungen ergeben verschiedene Gesamtbilder", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) seen.add(fallbackReading({ spread: "drei", theme: null, people: 0, cards: drawSpread("drei", meanings, cryptoRng) }).synthesis);
    expect(seen.size).toBeGreaterThan(150);
  });
});

describe("Einfache Sprache", () => {
  const sentences = (t: string) => t.split(/(?<=[.!?])\s+/).filter(Boolean);
  const words = (t: string) => t.split(/\s+/).filter(Boolean).length;
  const JARGON = /arkana|hofkarte|element\b|innenschau|zyklus|sinnlichkeit|bestimmung|manifest|intuition|illusion/i;
  it("Kartentexte: kurze Sätze, kein Fachjargon, ohne du/ihr (passen für Einzel und Gruppe)", () => {
    for (const c of DECK)
      for (const f of ["upright", "reversed"] as const) {
        const t = meanings[c.id]![f];
        for (const s of sentences(t)) expect(words(s), `${c.id} ${f}: ${s}`).toBeLessThanOrEqual(14);
        expect(t, `${c.id} ${f}`).not.toMatch(JARGON);
        expect(t, `${c.id} ${f}`).not.toMatch(/\b(du|dich|dir|dein\w*|ihr|euch|euer\w*)\b/i);
      }
  });
  it("klassische Deutungen: kurze Sätze, kein Fachjargon", () => {
    for (const spread of Object.keys(SPREADS) as SpreadId[])
      for (let i = 0; i < 100; i++) {
        const r = fallbackReading({ spread, theme: null, people: 4, cards: drawSpread(spread, meanings, cryptoRng, 4) });
        for (const t of [...r.cards, r.synthesis, r.motto]) {
          expect(t).not.toMatch(JARGON);
          for (const s of sentences(t)) expect(words(s), s).toBeLessThanOrEqual(16);
        }
      }
  });
});

describe("Zusammenhang der klassischen Deutung", () => {
  it("jede Karte nimmt die Karte davor auf, das Gesamtbild nennt die Karten und das Thema", () => {
    for (const spread of ["drei", "kreuz", "jahr", "keltisch", "lichter"] as SpreadId[])
      for (let i = 0; i < 50; i++) {
        const cards = drawSpread(spread, meanings, cryptoRng, 3);
        const r = fallbackReading({ spread, theme: "Was bringt mir im Beruf Freude und Energie?", people: 3, cards });
        expect(r.cards[0]).toContain("Was bringt mir im Beruf Freude und Energie?");
        for (let k = 1; k < cards.length; k++) expect(r.cards[k]).toContain(`„${cards[k - 1]!.keyword}“`);
        expect(r.synthesis).toContain(cards[0]!.nameDe);
        expect(r.synthesis).toContain(cards[cards.length - 1]!.nameDe);
        expect(r.synthesis).toContain("Für deinen Beruf heißt das:");
      }
  });
});

describe("Abwechslung im Schluss", () => {
  it("gleiches Thema, verschiedene Karten: verschiedene Schlüsse", () => {
    const ends = new Set<string>();
    for (let i = 0; i < 100; i++) {
      const r = fallbackReading({ spread: "drei", theme: "Was bringt mir im Beruf Freude und Energie?", people: 0, cards: drawSpread("drei", meanings, cryptoRng) });
      ends.add(r.synthesis.slice(r.synthesis.indexOf("Für deinen Beruf")));
    }
    expect(ends.size).toBeGreaterThan(20);
  });
});

describe("Themen", () => {
  it("alle Themen und Schlusssätze sind tabufrei, IDs eindeutig, je 5 auf dem ersten Screen", async () => {
    const { SINGLE_TAGS, GROUP_TAGS } = await import("@tarot/shared");
    for (const list of [SINGLE_TAGS, GROUP_TAGS]) {
      expect(new Set(list.map((t) => t.id)).size).toBe(list.length);
      expect(list.filter((t) => t.featured)).toHaveLength(5);
      for (const t of list) for (const s of [t.label, t.question, t.closing]) expect(findTaboo(s), s).toBeNull();
      for (const t of list) expect(t.id).toMatch(/^[a-z0-9]{1,20}$/);
    }
  });
});
