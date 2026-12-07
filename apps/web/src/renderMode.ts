import { load, save } from "./storage.ts";

export type RenderMode = "3d" | "2d";

/** Warum zuletzt 2D gewählt wurde (für das Demo-Abzeichen). */
export let renderReason = "";

/**
 * Entscheidet beim Start: URL-Parameter > gespeicherter Fallback > WebGL-Check.
 * „Bewegung reduzieren“ im Betriebssystem schaltet NICHT mehr auf 2D (Oliver will 3D; ein Kiosk-Windows mit
 * abgeschalteten Animationseffekten soll nicht still auf 2D fallen). Die CSS-Animationen respektieren es weiter.
 */
export function initialRenderMode(): RenderMode {
  const param = new URLSearchParams(location.search).get("render");
  if (param === "2d" || param === "3d") return param;
  // Cloud-Vorschau: gemerkten Fallback ignorieren (dort bremst der Vorschau-Rahmen, nicht die Steele)
  const demo = import.meta.env.VITE_DEMO === "1";
  if (!demo && load("tarot.render.v2") === "2d") {
    renderReason = "gemerkt";
    return "2d";
  }
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2") ?? c.getContext("webgl");
    if (!gl) {
      renderReason = "kein WebGL";
      return "2d";
    }
  } catch {
    renderReason = "kein WebGL";
    return "2d";
  }
  return "3d";
}

/** Merkt sich den Fallback, damit die Steele nicht bei jedem Reload erneut ruckelt. ?render=3d setzt zurück. */
export function rememberFallback() {
  renderReason = "3D-Fehler oder zu langsam";
  if (import.meta.env.VITE_DEMO === "1") return;
  save("tarot.render.v2", "2d");
}
export function clearFallback() {
  save("tarot.render.v2", null);
}
