import type { ConfigureInput, Interpretation, SessionView } from "@tarot/shared";
import { ApiError } from "./apiError.ts";
import { demoApi } from "./demoApi.ts";

export { ApiError };

const url = (path: string) => new URL(`api/${path}`, document.baseURI).toString();

async function call<T>(method: "GET" | "POST", path: string, body?: unknown, timeoutMs = 20_000): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url(path), {
      method,
      signal: ctrl.signal,
      headers: body !== undefined ? { "content-type": "application/json" } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });
    if (!res.ok) {
      const msg = await res.json().then((j) => j.error as string).catch(() => res.statusText);
      throw new ApiError(res.status, msg);
    }
    return (await res.json()) as T;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError(0, "Netzwerkfehler");
  } finally {
    clearTimeout(timer);
  }
}

export interface Health {
  ok: boolean;
  active: boolean;
  ai: boolean;
  llm: string;
}

const serverApi = {
  health: () => call<Health>("GET", "health", undefined, 4000),
  start: () => call<SessionView>("POST", "session/start"),
  get: (id: string) => call<SessionView>("GET", `session/${id}`),
  configure: (id: string, input: ConfigureInput) => call<SessionView>("POST", `session/${id}/configure`, input),
  interpret: (id: string) => call<Interpretation>("POST", `session/${id}/interpret`, undefined, 60_000),
  end: (id: string, to: "finish" | "idle") => call<unknown>("POST", `session/${id}/end`, { to }),
};

/** VITE_DEMO=1 → alles im Browser, ohne Server (für eine statische Vorschau). */
export const api: typeof serverApi = import.meta.env.VITE_DEMO === "1" ? demoApi : serverApi;
