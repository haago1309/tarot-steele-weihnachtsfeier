import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { DECK, type MeaningsFile } from "@tarot/shared";

export function loadMeanings(path = resolve(import.meta.dirname, "../../../data/meanings.json")): MeaningsFile {
  const m = JSON.parse(readFileSync(path, "utf8")) as MeaningsFile;
  const missing = DECK.filter((c) => !m[c.id]).map((c) => c.id);
  if (missing.length) throw new Error(`meanings.json unvollständig, es fehlen: ${missing.join(", ")}`);
  return m;
}
