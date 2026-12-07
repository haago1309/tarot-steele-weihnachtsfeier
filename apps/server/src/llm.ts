/**
 * Schmale LLM-Schnittstelle. Anbieter per Env `LLM_PROVIDER` (anthropic | openai | none, Standard: none).
 * Der Key bleibt in diesem Modul; Fehlermeldungen enthalten nur den HTTP-Status, nie Antworttexte oder Header.
 */

export class LlmHttpError extends Error {
  constructor(public status: number) {
    super(`LLM HTTP ${status}`);
    this.name = "LlmHttpError";
  }
}

export interface LlmRequest {
  system: string;
  user: string;
  maxTokens: number;
  signal?: AbortSignal;
}

export interface Llm {
  name: string;
  complete(req: LlmRequest): Promise<string>;
}

type Env = Record<string, string | undefined>;

export function createLlm(env: Env, fetchImpl: typeof fetch = fetch): Llm | null {
  // Standard für die Feier: ohne KI. Nur ein ausdrückliches LLM_PROVIDER=anthropic|openai schaltet sie ein.
  const provider = (env.LLM_PROVIDER ?? "none").toLowerCase();
  const key = env.LLM_API_KEY;
  if (provider === "none" || !key) return null;

  if (provider === "anthropic") {
    const model = env.LLM_MODEL || "claude-haiku-5-5";
    const base = env.LLM_BASE_URL || "https://api.anthropic.com";
    return {
      name: `anthropic:${model}`,
      async complete({ system, user, maxTokens, signal }) {
        const res = await fetchImpl(`${base}/v1/messages`, {
          method: "POST",
          signal,
          headers: {
            "content-type": "application/json",
            "x-api-key": key,
            "anthropic-version": "2023-06-01",
          },
          body: JSON.stringify({
            model,
            max_tokens: maxTokens,
            system,
            messages: [{ role: "user", content: user }],
          }),
        });
        if (!res.ok) throw new LlmHttpError(res.status);
        const data = (await res.json()) as { content?: Array<{ type: string; text?: string }> };
        return (data.content ?? []).filter((b) => b.type === "text").map((b) => b.text ?? "").join("");
      },
    };
  }

  if (provider === "openai") {
    const model = env.LLM_MODEL || "gpt-4o-mini";
    const base = env.LLM_BASE_URL || "https://api.openai.com/v1";
    return {
      name: `openai:${model}`,
      async complete({ system, user, maxTokens, signal }) {
        const res = await fetchImpl(`${base}/chat/completions`, {
          method: "POST",
          signal,
          headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
          body: JSON.stringify({
            model,
            max_tokens: maxTokens,
            messages: [
              { role: "system", content: system },
              { role: "user", content: user },
            ],
          }),
        });
        if (!res.ok) throw new LlmHttpError(res.status);
        const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
        return data.choices?.[0]?.message?.content ?? "";
      },
    };
  }

  throw new Error(`Unbekannter LLM_PROVIDER: ${provider}`);
}
