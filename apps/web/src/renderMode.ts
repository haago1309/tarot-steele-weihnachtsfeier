import { load, save } from "./storage.ts";

export type RenderMode = "3d" | "2d";

/** Entscheidet beim Start: URL-Parameter > gespeicherter Fallback > WebGL-Check. */
export function initialRenderMode(): RenderMode {
  const param = new URLSearchParams(location.search).get("render");
  if (param === "2d" || param === "3d") return param;
  if (load("tarot.render") === "2d") return "2d";
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return "2d";
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2") ?? c.getContext("webgl");
    if (!gl) return "2d";
  } catch {
    return "2d";
  }
  return "3d";
}

/** Merkt sich den Fallback, damit die Steele nicht bei jedem Reload erneut ruckelt. ?render=3d setzt zurück. */
export function rememberFallback() {
  save("tarot.render", "2d");
}
export function clearFallback() {
  save("tarot.render", null);
}
