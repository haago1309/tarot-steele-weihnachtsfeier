import { resolve } from "node:path";
import { buildApp, normalizeBase } from "./app.ts";
import { drawSpread } from "@tarot/shared";
import { cryptoRng } from "./draw.ts";
import { createInterpreter } from "./interpret.ts";
import { createLlm } from "./llm.ts";
import { loadMeanings } from "./meanings.ts";
import { SessionStore } from "./session.ts";

const env = process.env;
const meanings = loadMeanings();
const llm = createLlm(env);

const store = new SessionStore({
  draw: (spread, names) => drawSpread(spread, meanings, cryptoRng, names),
  interpret: createInterpreter({
    llm,
    timeoutMs: Number(env.LLM_TIMEOUT_MS ?? 12_000),
    maxCallsPerDay: Number(env.LLM_MAX_CALLS_PER_DAY ?? 500),
    log: (msg, extra) => console.warn(`[interpret] ${msg}`, extra ?? ""),
  }),
  // Bewusst ohne Thema/Deutung im Log
  onEvent: (event, id) => console.log(`[session] ${event} ${id.slice(0, 8)}`),
});

// TTL-Janitor
setInterval(() => store.sweep(), 1000).unref();

const app = await buildApp({
  store,
  basePath: env.BASE_PATH,
  webDist: env.WEB_DIST ? resolve(env.WEB_DIST) : undefined,
  logger: env.LOG_REQUESTS === "1",
  llmName: llm?.name,
});

const port = Number(env.PORT ?? 8080);
const host = env.HOST ?? "0.0.0.0";
await app.listen({ port, host });
console.log(`Tarot-Steele läuft auf http://${host}:${port}${normalizeBase(env.BASE_PATH)} (KI: ${llm?.name ?? "aus, Fallback"})`);
