import { existsSync } from "node:fs";
import { resolve } from "node:path";
import Fastify, { type FastifyInstance } from "fastify";
import fastifyStatic from "@fastify/static";
import { ConfigureBody } from "@tarot/shared";
import { SessionError, SessionStore } from "./session.ts";

export interface AppOptions {
  store: SessionStore;
  /** Geheimer Pfad, z. B. "/steele-x7k2/". Alles andere liefert 404. */
  basePath?: string;
  /** Verzeichnis mit dem gebauten Web-Client (apps/web/dist) */
  webDist?: string;
  logger?: boolean;
  llmName?: string;
  /** Erlaubte Host-Header, z. B. "steele-server:8790" (Schutz gegen DNS-Rebinding). Leer = alle (nur für Tests). */
  allowedHosts?: string[];
  /** Erlaubte Client-IPs (die Steele). Loopback ist immer erlaubt. Leer = alle (nur für Tests). */
  allowedClients?: string[];
}

const LOOPBACK = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);
const normIp = (ip: string) => ip.replace(/^::ffff:/, "");

/** Content-Security-Policy: nur eigene Dateien, keine fremden Verbindungen, kein Einbetten. */
export const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "connect-src 'self'",
  "worker-src 'self' blob:",
  "font-src 'self'",
  "media-src 'none'",
  "object-src 'none'",
  "frame-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join("; ");

const SECURITY_HEADERS: Record<string, string> = {
  "content-security-policy": CSP,
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "no-referrer",
  "permissions-policy": "camera=(), microphone=(), geolocation=(), usb=(), serial=(), bluetooth=(), payment=(), display-capture=()",
  "cross-origin-opener-policy": "same-origin",
  "cross-origin-resource-policy": "same-origin",
};

export function normalizeBase(p: string | undefined): string {
  if (!p || p === "/") return "/";
  return `/${p.replace(/^\/+|\/+$/g, "")}/`;
}

export async function buildApp(opts: AppOptions): Promise<FastifyInstance> {
  const app = Fastify({ logger: opts.logger ?? false, bodyLimit: 1024, disableRequestLogging: true });
  const base = normalizeBase(opts.basePath);
  const { store } = opts;
  const allowedHosts = opts.allowedHosts?.map((h) => h.toLowerCase());
  const allowedClients = opts.allowedClients?.map(normIp);

  app.addHook("onRequest", async (req, reply) => {
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) reply.header(k, v);
    // Nur die Steele (und der Server selbst) dürfen zugreifen
    if (allowedClients?.length && !LOOPBACK.has(req.ip) && !allowedClients.includes(normIp(req.ip)))
      return reply.status(403).send({ error: "Kein Zugriff" });
    // DNS-Rebinding: Nur Anfragen an localhost/127.0.0.1 annehmen
    if (allowedHosts?.length) {
      const host = (req.headers.host ?? "").toLowerCase();
      if (!allowedHosts.includes(host)) return reply.status(421).send({ error: "Falscher Host" });
    }
    // Fremde Webseiten dürfen nichts auslösen
    if (req.method !== "GET" && req.method !== "HEAD") {
      const origin = req.headers.origin;
      if (origin && allowedHosts?.length && !allowedHosts.some((h) => origin === `http://${h}` || origin === `https://${h}`))
        return reply.status(403).send({ error: "Fremde Herkunft" });
    }
  });
  app.setNotFoundHandler((_req, reply) => reply.status(404).send({ error: "Nicht gefunden" }));

  app.setErrorHandler((err, _req, reply) => {
    if (err instanceof SessionError) return reply.status(err.status).send({ error: err.message });
    const e = err as { validation?: unknown; name?: string };
    if (e.validation || e.name === "ZodError")
      return reply.status(400).send({ error: "Ungültige Eingabe" });
    const status = (err as { statusCode?: number }).statusCode;
    if (status && status >= 400 && status < 500) return reply.status(status).send({ error: "Ungültige Anfrage" });
    app.log.error(err);
    return reply.status(500).send({ error: "Interner Fehler" });
  });

  await app.register(
    async (api) => {
      api.addHook("onSend", async (_req, reply) => {
        reply.header("cache-control", "no-store");
      });
      // Ohne Inhalte: nur, ob eine Legung läuft und ob die KI-Deutung gerade angeboten wird
      api.get("/health", async () => ({ ok: true, active: store.active, ai: store.aiAvailable, llm: opts.llmName ?? "none" }));
      api.post("/session/start", async () => store.start());
      api.get<{ Params: { id: string } }>("/session/:id", async (req) => store.get(req.params.id));
      api.post<{ Params: { id: string } }>("/session/:id/configure", async (req) =>
        store.configure(req.params.id, ConfigureBody.parse(req.body ?? {})),
      );
      api.post<{ Params: { id: string } }>("/session/:id/interpret", async (req) => store.interpret(req.params.id));
      api.post<{ Params: { id: string }; Body: { to?: "finish" | "idle" } }>("/session/:id/end", async (req, reply) => {
        const to = req.body?.to === "finish" ? "finish" : "idle";
        const view = store.end(req.params.id, to);
        return view ?? reply.status(200).send({ ended: true });
      });
    },
    { prefix: `${base}api` },
  );

  const dist = opts.webDist ?? resolve(import.meta.dirname, "../../web/dist");
  if (existsSync(dist)) {
    await app.register(fastifyStatic, { root: dist, prefix: base, index: ["index.html"] });
    if (base !== "/") app.get(base.slice(0, -1), (_req, reply) => reply.redirect(base));
  }

  return app;
}
