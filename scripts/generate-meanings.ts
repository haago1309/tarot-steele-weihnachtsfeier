/**
 * Offline-Skript: erzeugt data/meanings.json (78 Karten × upright/reversed = 156 Kurztexte) per KI.
 * Wird einmalig vor dem Event ausgeführt, nicht zur Laufzeit.
 *
 *   LLM_API_KEY=... pnpm generate:meanings            # alle Karten neu
 *   LLM_API_KEY=... pnpm generate:meanings major-13   # nur einzelne Karten
 *
 * Nutzt dieselben Env-Variablen wie der Server (LLM_PROVIDER, LLM_MODEL, LLM_BASE_URL).
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { DECK, type MeaningsFile } from "@tarot/shared";
import { createLlm } from "../apps/server/src/llm.ts";

const OUT = resolve(import.meta.dirname, "../data/meanings.json");

const SYSTEM = `Du schreibst kurze Tarot-Bedeutungen auf Deutsch für eine Party-Steele.
Ton: warm, zugewandt, mit Tiefe, aber nie fatalistisch oder angstmachend. Keine Gesundheits-, Rechts- oder Finanzratschläge.
Antworte NUR mit JSON: {"keyword": string (1–2 Wörter), "upright": string (1–2 Sätze, max 160 Zeichen), "reversed": string (1–2 Sätze, max 160 Zeichen)}`;

async function main() {
  const llm = createLlm(process.env);
  if (!llm) throw new Error("LLM_API_KEY und LLM_PROVIDER setzen.");
  const only = new Set(process.argv.slice(2));
  const existing: MeaningsFile = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : {};
  const cards = DECK.filter((c) => only.size === 0 || only.has(c.id));

  for (const card of cards) {
    const raw = await llm.complete({
      system: SYSTEM,
      user: `Karte: ${card.nameDe} (${card.nameEn}), Rider–Waite.`,
      maxTokens: 300,
    });
    const json = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
    if (!json.keyword || !json.upright || !json.reversed) throw new Error(`Ungültige Antwort für ${card.id}: ${raw}`);
    existing[card.id] = { keyword: json.keyword, upright: json.upright, reversed: json.reversed };
    console.log(`✓ ${card.id} ${card.nameDe} – ${json.keyword}`);
    writeFileSync(OUT, JSON.stringify(existing, null, 2) + "\n");
  }
  console.log(`Fertig: ${Object.keys(existing).length} Karten in ${OUT}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
