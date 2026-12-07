/**
 * Kiosk-Sperren auf Seitenebene. Sie ergänzen den Kiosk-Modus des Browsers (Edge --kiosk,
 * siehe docs/runbook-weihnachtsfeier.md) und blockieren alles, was die Seite selbst abfangen kann.
 * Systemweite Kürzel (Strg+Alt+Entf, Win-Taste, Alt+Tab) kann keine Webseite sperren:
 * dafür sorgen Windows-Zugewiesener-Zugriff/Kiosk-Konto und eine abgezogene Tastatur.
 */

const BLOCKED_KEYS = new Set(["F1", "F3", "F5", "F6", "F7", "F10", "F11", "F12", "ContextMenu", "BrowserBack", "BrowserForward", "BrowserRefresh", "BrowserHome", "BrowserSearch"]);

export function isBlockedKey(e: Pick<KeyboardEvent, "key" | "ctrlKey" | "metaKey" | "altKey">): boolean {
  if (BLOCKED_KEYS.has(e.key)) return true;
  // Strg/Cmd + irgendwas (Neu laden, Drucken, Speichern, Öffnen, Suchen, Zoom, neue Fenster, Entwicklertools …)
  if (e.ctrlKey || e.metaKey) return true;
  // Alt + Pfeile (Zurück/Vor), Alt + Pos1 (Startseite)
  if (e.altKey) return true;
  return false;
}

export function installKioskGuards(win: Window = window) {
  const doc = win.document;
  const stop = (e: Event) => {
    e.preventDefault();
    e.stopPropagation();
  };
  win.addEventListener("contextmenu", stop, { capture: true });
  win.addEventListener("keydown", (e) => {
    if (isBlockedKey(e)) stop(e);
  }, { capture: true });
  // Drag & Drop (Bilder herausziehen, Dateien hineinziehen)
  for (const t of ["dragstart", "drop", "dragover", "selectstart", "copy", "cut", "paste"]) win.addEventListener(t, stop, { capture: true });
  // Zoom per Geste und Strg+Mausrad, Mehrfinger-Gesten
  for (const t of ["gesturestart", "gesturechange", "gestureend"]) doc.addEventListener(t, stop, { capture: true });
  win.addEventListener("wheel", (e) => e.ctrlKey && stop(e), { capture: true, passive: false });
  win.addEventListener("touchmove", (e) => e.touches.length > 1 && stop(e), { capture: true, passive: false });
  // Mittlere Maustaste (neuer Tab), Zurück/Vor-Maustasten
  win.addEventListener("auxclick", stop, { capture: true });
  win.addEventListener("mouseup", (e) => (e.button === 3 || e.button === 4) && stop(e), { capture: true });
  // Links gibt es keine; falls doch eins auftaucht, wird es nie geöffnet
  win.addEventListener("click", (e) => {
    const a = (e.target as Element | null)?.closest?.("a[href]");
    if (a) stop(e);
  }, { capture: true });
  // Nie wegnavigieren: Zurück-Taste/Wischgeste bleibt auf der Seite
  win.history.pushState(null, "", win.location.href);
  win.addEventListener("popstate", () => win.history.pushState(null, "", win.location.href));
  // Kein Drucken
  win.addEventListener("beforeprint", () => doc.body.classList.add("no-print"));
  // Fenster-Öffnen unterbinden (nichts in der App nutzt es)
  try {
    win.open = () => null;
  } catch {
    /* egal */
  }
}
