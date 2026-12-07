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
const num = (v: string | undefined, d: number) => (v && Number.isFinite(Number(v)) ? Number(v) : d);

const interpret = createInterpreter({
  llm,
  timeoutMs: num(env.LLM_TIMEOUT_MS, 10_000),
  maxCallsPerDay: num(env.LLM_MAX_CALLS_PER_DAY, 300),
  maxCallsPerHour: num(env.LLM_MAX_CALLS_PER_HOUR, 60),
  killSwitchFile: resolve(env.KI_AUS_DATEI ?? resolve(import.meta.dirname, "../../../KI-AUS")),
  log: (msg) => console.warn(`[deutung] ${msg}`),
});

const store = new SessionStore({
  draw: (spread, people) => drawSpread(spread, meanings, cryptoRng, people),
  interpret,
  aiAvailable: interpret.aiAvailable,
  // Bewusst ohne Thema, Karten oder Deutung im Log
  onEvent: (event, id) => console.log(`[legung] ${event} ${id.slice(0, 8)}`),
});

// TTL-Janitor
setInterval(() => store.sweep(), 1000).unref();

const port = num(env.PORT, 8790);
const list = (v: string | undefined) => (v ?? "").split(",").map((x) => x.trim()).filter(Boolean);
// Standard: nur lokal. Für den Betrieb im Firmennetz HOST=0.0.0.0 und STEELE_IPS setzen (siehe Runbook).
const host = env.HOST || "127.0.0.1";
const loopback = host === "127.0.0.1" || host === "::1" || host === "localhost";
const allowedClients = list(env.STEELE_IPS);
if (!loopback && !allowedClients.length && env.ALLOW_ANY_CLIENT !== "1") {
  console.error("[sicherheit] HOST ist nicht lokal, aber STEELE_IPS fehlt. Abbruch, damit nicht das ganze Netz zugreifen kann.");
  process.exit(1);
}
const allowedHosts = [`127.0.0.1:${port}`, `localhost:${port}`, ...list(env.SERVER_NAMES).map((n) => (n.includes(":") ? n : `${n}:${port}`))];

const app = await buildApp({
  store,
  basePath: env.BASE_PATH,
  webDist: env.WEB_DIST ? resolve(env.WEB_DIST) : undefined,
  logger: env.LOG_REQUESTS === "1",
  llmName: llm?.name,
  allowedHosts,
  allowedClients: loopback ? undefined : allowedClients,
});

await app.listen({ port, host });
console.log(`Tarot-Steele läuft auf http://${host}:${port}${normalizeBase(env.BASE_PATH)} (KI: ${llm?.name ?? "aus, klassische Deutung"}; Zugriff: ${loopback ? "nur lokal" : allowedClients.join(", ") || "ALLE"}; Hosts: ${allowedHosts.join(", ")})`);

// Sauber beenden (launchd stoppt mit SIGTERM)
for (const sig of ["SIGTERM", "SIGINT"] as const)
  process.on(sig, () => {
    void app.close().finally(() => process.exit(0));
  });
