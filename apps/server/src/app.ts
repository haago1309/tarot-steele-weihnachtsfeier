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
}

export function normalizeBase(p: string | undefined): string {
  if (!p || p === "/") return "/";
  return `/${p.replace(/^\/+|\/+$/g, "")}/`;
}

export async function buildApp(opts: AppOptions): Promise<FastifyInstance> {
  const app = Fastify({ logger: opts.logger ?? false, bodyLimit: 4096 });
  const base = normalizeBase(opts.basePath);
  const { store } = opts;

  app.setErrorHandler((err, _req, reply) => {
    if (err instanceof SessionError) return reply.status(err.status).send({ error: err.message });
    const e = err as { validation?: unknown; name?: string };
    if (e.validation || e.name === "ZodError")
      return reply.status(400).send({ error: "Ungültige Eingabe" });
    app.log.error(err);
    return reply.status(500).send({ error: "Interner Fehler" });
  });

  await app.register(
    async (api) => {
      api.addHook("onSend", async (_req, reply) => {
        reply.header("cache-control", "no-store");
      });
      api.get("/health", async () => ({ ok: true, active: store.active, llm: opts.llmName ?? "none" }));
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
