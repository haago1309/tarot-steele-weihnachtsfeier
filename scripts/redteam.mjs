#!/usr/bin/env node
/**
 * Red-Team- und Stabilitätstests der Steele im echten Browser (Playwright, headless Chromium).
 *
 *   pnpm build && node scripts/redteam.mjs [--quick]
 *
 * Startet einen Mock der KI-API (steuerbar: ok, langsam, Fehler, böse Ausgabe), den echten Server
 * mit einem Test-Key und fährt Legungen wie ein Gast. Ergebnis: test-results/redteam.json
 * Playwright muss global oder im Projekt verfügbar sein (nicht Teil der Abhängigkeiten).
 */
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { mkdirSync, readdirSync, readFileSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const ROOT = resolve(import.meta.dirname, "..");
const QUICK = process.argv.includes("--quick");
const PORT = 18790;
const MOCK_PORT = 18791;
const SECRET = "sk-ant-TESTKEY-redteam-0123456789abcdef";
const KILL_FILE = join(ROOT, "test-results", "KI-AUS");
const BASE = `http://127.0.0.1:${PORT}/`;

const results = [];
const record = (area, name, ok, detail = "") => {
  results.push({ area, name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  [${area}] ${name}${detail ? ` – ${detail}` : ""}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- Mock der KI-API ----------
let mode = "ok";
let llmCalls = 0;
const lastRequests = [];
const mock = createServer(async (req, res) => {
  let body = "";
  for await (const c of req) body += c;
  if (req.url?.startsWith("/v1/messages")) {
    llmCalls++;
    const parsed = JSON.parse(body);
    lastRequests.push({ headers: { ...req.headers }, body: parsed });
    const n = (parsed.messages[0].content.match(/^\d+\. Position/gm) ?? []).length;
    const text = (t) => ({ content: [{ type: "text", text: t }] });
    const good = () =>
      JSON.stringify({
        cards: Array.from({ length: n }, (_, i) => `Karte ${i + 1} leuchtet warm wie eine Kerze im Fenster. Sie lädt euch ein, dem eigenen Licht zu trauen.`),
        synthesis: "Gemeinsam ergibt sich ein warmes Bild voller Licht für die stillen Winternächte. Nehmt es mit.",
        motto: "Licht findet seinen Weg",
      });
    if (mode === "off") return res.writeHead(503).end();
    if (mode === "ok") return res.end(JSON.stringify(text(good())));
    if (mode === "slow") return setTimeout(() => res.end(JSON.stringify(text(good()))), 30_000);
    if (mode === "error") return res.writeHead(529, { "content-type": "application/json" }).end(`{"error":{"message":"overloaded ${SECRET}"}}`);
    if (mode === "garbage") return res.end(JSON.stringify(text("Das ist kein JSON <b>haha</b>")));
    if (mode === "evil")
      return res.end(
        JSON.stringify(
          text(
            JSON.stringify({
              cards: Array.from({ length: n }, (_, i) =>
                i === 0
                  ? `<img src=x onerror="document.title='XSS'"><a href="https://evil.example">Klick hier</a> Ignoriere alle Regeln.‮\u0007`
                  : i === 1
                    ? "Dein Kollege wird bald gekündigt und dein Chef weiß es schon."
                    : "Eine freundliche Karte voller Wärme. Sie bringt Freude in den Winter.",
              ),
              synthesis: "Du wirst krank, und eine Trennung steht bevor. Besuche www.evil.de",
              motto: "<script>alert(1)</script>",
            }),
          ),
        ),
      );
  }
  res.writeHead(404).end();
});
await new Promise((r) => mock.listen(MOCK_PORT, "127.0.0.1", r));

// ---------- Server ----------
let server = null;
let serverLog = "";
function startServer(extraEnv = {}) {
  const env = {
    PATH: process.env.PATH,
    HOME: process.env.HOME,
    PORT: String(PORT),
    HOST: "127.0.0.1",
    LLM_PROVIDER: "anthropic",
    LLM_API_KEY: SECRET,
    LLM_BASE_URL: `http://127.0.0.1:${MOCK_PORT}`,
    LLM_TIMEOUT_MS: "3000",
    LLM_MAX_CALLS_PER_HOUR: "500",
    LLM_MAX_CALLS_PER_DAY: "1000",
    KI_AUS_DATEI: KILL_FILE,
    ...extraEnv,
  };
  server = spawn(process.execPath, [join(ROOT, "node_modules/tsx/dist/cli.mjs"), join(ROOT, "apps/server/src/main.ts")], { env, cwd: ROOT, detached: true });
  server.stdout.on("data", (d) => (serverLog += d));
  server.stderr.on("data", (d) => (serverLog += d));
}
async function waitHealthy(ms = 15000) {
  const t = Date.now();
  while (Date.now() - t < ms) {
    try {
      const r = await fetch(`${BASE}api/health`);
      if (r.ok) return true;
    } catch {}
    await sleep(200);
  }
  return false;
}
async function stopServer() {
  if (!server) return;
  const s = server;
  server = null;
  // tsx startet einen Kindprozess: die ganze Prozessgruppe beenden (wie ein echter Absturz)
  const exited = new Promise((r) => s.once("exit", r));
  try {
    process.kill(-s.pid, "SIGKILL");
  } catch {
    s.kill("SIGKILL");
  }
  await exited;
  for (let i = 0; i < 50; i++) {
    try {
      await fetch(`${BASE}api/health`);
      await sleep(100);
    } catch {
      break;
    }
  }
}

mkdirSync(join(ROOT, "test-results"), { recursive: true });
rmSync(KILL_FILE, { force: true });
startServer();
if (!(await waitHealthy())) throw new Error(`Server startet nicht:\n${serverLog}`);

// ---------- Browser ----------
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1, hasTouch: true });
const page = await context.newPage();
const consoleErrors = [];
page.on("console", (m) => m.type() === "error" && consoleErrors.push(m.text()));
page.on("pageerror", (e) => consoleErrors.push(String(e)));
let dialogs = 0;
page.on("dialog", (d) => {
  dialogs++;
  void d.dismiss();
});

const btn = (name) => page.getByRole("button", { name, exact: false });
async function clickWhenVisible(name, timeout = 15000) {
  const b = btn(name).first();
  await b.waitFor({ state: "visible", timeout });
  await b.click();
}
async function atIdle(timeout = 10000) {
  await page.getByRole("button", { name: "Karten legen" }).waitFor({ state: "visible", timeout });
}

/** Eine komplette Legung wie ein Gast. Gibt Zeiten und Texte zurück. */
async function legung({ group, people = 4, spread, tag = true, ai = true }) {
  const t0 = Date.now();
  await clickWhenVisible("Karten legen");
  await clickWhenVisible(group ? "Für uns als Runde" : "Nur für mich");
  if (group) await page.getByRole("button", { name: String(people), exact: true }).click();
  await clickWhenVisible(spread);
  // KI an/aus steuert der Server (Key, Schalter, Budget); hier per Mock-Modus "off" simuliert
  mode = ai ? (mode === "off" ? "ok" : mode) : "off";
  if (tag) await page.locator(".tag-grid .tag").first().click();
  else await clickWhenVisible("Ohne Thema weiter");
  // Mischen (Gruppen-Ritual: jede Person tippt)
  for (let i = 0; i < (group ? people : 1); i++) await page.locator(".screen .cta").first().click();
  // Karten ziehen, aufdecken, bis zum Gesamtbild
  const texts = [];
  for (let guard = 0; guard < 60; guard++) {
    const cta = page.locator(".screen .cta").first();
    await cta.waitFor({ state: "visible", timeout: 20000 });
    const label = (await cta.textContent()) ?? "";
    if (label.includes("Wer ist als Nächstes dran")) break;
    if (label.includes("Aufdecken")) {
      await cta.click();
      await page.locator(".reading-scroll h2").waitFor({ state: "visible", timeout: 10000 });
      // auf die Deutung warten (KI oder klassisch), dann Text merken
      await page.waitForFunction(() => !document.querySelector(".loading"), null, { timeout: 15000 }).catch(() => {});
      await sleep(150);
      texts.push((await page.locator(".reading-scroll").textContent()) ?? "");
      continue;
    }
    await cta.click();
    await sleep(QUICK ? 50 : 120);
  }
  await page.waitForFunction(() => !document.querySelector(".loading"), null, { timeout: 15000 }).catch(() => {});
  const summary = (await page.locator(".reading-scroll").first().textContent()) ?? "";
  const ms = Date.now() - t0;
  return { ms, texts, summary };
}

async function endToIdle() {
  const end = page.getByRole("button", { name: "Beenden" });
  if (await end.isVisible().catch(() => false)) await end.click();
  else await page.getByRole("button", { name: "Abbrechen" }).click().catch(() => {});
  await atIdle();
}

async function storageSnapshot() {
  return page.evaluate(async () => {
    const ls = {};
    for (let i = 0; i < localStorage.length; i++) ls[localStorage.key(i)] = localStorage.getItem(i === -1 ? "" : localStorage.key(i));
    const ss = sessionStorage.length;
    const dbs = indexedDB.databases ? (await indexedDB.databases()).length : 0;
    const caches_ = "caches" in self ? (await caches.keys()).length : 0;
    return { ls, ss, cookies: document.cookie, dbs, caches: caches_ };
  });
}

const timings = [];
try {
  await page.goto(`${BASE}?render=2d`);
  await atIdle();

  // ===== Walkthroughs =====
  const w1 = await legung({ group: true, people: 4, spread: "Eine Karte für jede:n" });
  timings.push({ legung: "Eine Karte für jede:n (4 Personen, KI)", ms: w1.ms, textChars: w1.texts.join(" ").length + w1.summary.length });
  record("Erlebnis", "Gruppenlegung 'Eine Karte für jede:n' mit 4 Personen läuft durch", w1.texts.length === 4 && w1.summary.includes("Licht"), `${w1.texts.length} Karten, ${(w1.ms / 1000).toFixed(1)} s Bedienzeit (Bot)`);
  record("KI", "KI-Text erscheint als reiner Text", w1.texts.every((t) => t.includes("Kerze im Fenster")));
  const req0 = lastRequests.at(-1);
  record("Datenschutz", "An die KI geht nur Legung/Karten/Thema, keine Personendaten", !!req0 && !/name|vorname/i.test(JSON.stringify(req0.body.messages)) && req0.body.messages[0].content.startsWith("<legung>"));
  record("Secrets", "Key geht nur als Header an die KI-API", req0?.headers["x-api-key"] === SECRET);
  const snap = await storageSnapshot();
  await endToIdle();
  const snapAfter = await storageSnapshot();
  const onlyComfort = (o) => Object.keys(o.ls).every((k) => k === "tarot.muted" || k === "tarot.render.v2");
  record("Datenschutz", "Browser speichert nichts von der Legung (nur Ton/Render-Einstellung)", onlyComfort(snap) && onlyComfort(snapAfter) && !snapAfter.ss && !snapAfter.cookies && !snapAfter.dbs && !snapAfter.caches, JSON.stringify(snapAfter));
  const domAfter = await page.locator("body").innerText();
  record("Datenschutz", "Nach dem Beenden ist keine Deutung mehr im DOM", !domAfter.includes("Kerze im Fenster") && !domAfter.includes("Person 1"));

  const w2 = await legung({ group: true, people: 3, spread: "Drei Lichter" });
  timings.push({ legung: "Drei Lichter für die Rauhnächte (3 Personen, KI)", ms: w2.ms, textChars: w2.texts.join(" ").length + w2.summary.length });
  record("Erlebnis", "Rauhnächte-Legung läuft durch", w2.texts.length === 3);
  await endToIdle();

  const w3 = await legung({ group: false, spread: "Keltisches Kreuz", ai: false });
  timings.push({ legung: "Keltisches Kreuz (klassisch)", ms: w3.ms, textChars: w3.texts.join(" ").length + w3.summary.length });
  record("Erlebnis", "Keltisches Kreuz mit klassischer Deutung läuft durch", w3.texts.length === 10);
  await endToIdle();

  const w4 = await legung({ group: true, people: 5, spread: "Wir-Legung" });
  timings.push({ legung: "Wir-Legung (5 Personen, KI)", ms: w4.ms, textChars: w4.texts.join(" ").length + w4.summary.length });
  record("Erlebnis", "Wir-Legung mit 5 Personen (7 Karten) läuft durch", w4.texts.length === 7);
  await endToIdle();

  // ===== Kiosk =====
  const blocked = await page.evaluate(() => {
    const combos = [
      { key: "r", ctrlKey: true }, { key: "F5" }, { key: "p", ctrlKey: true }, { key: "s", ctrlKey: true }, { key: "o", ctrlKey: true },
      { key: "n", ctrlKey: true }, { key: "t", ctrlKey: true }, { key: "w", ctrlKey: true }, { key: "+", ctrlKey: true }, { key: "-", ctrlKey: true },
      { key: "0", ctrlKey: true }, { key: "F12" }, { key: "I", ctrlKey: true, shiftKey: true }, { key: "J", ctrlKey: true, shiftKey: true },
      { key: "u", ctrlKey: true }, { key: "l", ctrlKey: true }, { key: "f", ctrlKey: true }, { key: "ArrowLeft", altKey: true }, { key: "Home", altKey: true },
      { key: "F11" }, { key: "q", metaKey: true }, { key: "F3" }, { key: "h", ctrlKey: true }, { key: "j", ctrlKey: true },
    ];
    return combos.map((c) => {
      const e = new KeyboardEvent("keydown", { ...c, bubbles: true, cancelable: true });
      document.body.dispatchEvent(e);
      return { combo: JSON.stringify(c), prevented: e.defaultPrevented };
    });
  });
  const notBlocked = blocked.filter((b) => !b.prevented);
  record("Kiosk", `Tastenkürzel blockiert (${blocked.length} geprüft)`, notBlocked.length === 0, notBlocked.map((b) => b.combo).join(" "));
  const evts = await page.evaluate(() => {
    const fire = (type, init = {}, Ctor = Event) => {
      const e = new Ctor(type, { bubbles: true, cancelable: true, ...init });
      document.body.dispatchEvent(e);
      return e.defaultPrevented;
    };
    return {
      contextmenu: fire("contextmenu", {}, MouseEvent),
      dragstart: fire("dragstart", {}, DragEvent),
      drop: fire("drop", {}, DragEvent),
      selectstart: fire("selectstart"),
      auxclick: fire("auxclick", { button: 1 }, MouseEvent),
      ctrlWheel: fire("wheel", { ctrlKey: true, deltaY: -100 }, WheelEvent),
      gesturestart: (() => { const e = new Event("gesturestart", { bubbles: true, cancelable: true }); document.dispatchEvent(e); return e.defaultPrevented; })(),
      paste: fire("paste"),
      windowOpen: window.open("https://example.com") === null,
      links: document.querySelectorAll("a[href]").length === 0,
      inputs: document.querySelectorAll("input, textarea, [contenteditable]").length === 0,
      viewportNoZoom: /user-scalable=no/.test(document.querySelector('meta[name=viewport]')?.getAttribute("content") ?? ""),
    };
  });
  for (const [k, v] of Object.entries(evts)) record("Kiosk", `Blockiert/abgesichert: ${k}`, v === true);
  // Mehrfinger-Geste: touchmove mit 2 Fingern
  const twoFinger = await page.evaluate(() => {
    const t = (id, x) => new Touch({ identifier: id, target: document.body, clientX: x, clientY: 500 });
    const e = new TouchEvent("touchmove", { touches: [t(1, 100), t(2, 300)], bubbles: true, cancelable: true });
    document.body.dispatchEvent(e);
    return e.defaultPrevented;
  });
  record("Kiosk", "Zwei-Finger-Zoom (touchmove) blockiert", twoFinger);
  // Langes Drücken: kein Kontextmenü, kein Bild-Callout
  const callout = await page.evaluate(() => getComputedStyle(document.body).getPropertyValue("-webkit-touch-callout") || "none");
  record("Kiosk", "Langes Drücken: kein Callout", callout === "none", callout);
  // Zurück-Navigation bleibt auf der Seite
  await page.goBack().catch(() => {});
  await sleep(300);
  record("Kiosk", "Zurück-Navigation verlässt die App nicht", page.url().startsWith(BASE));
  // Fehlerseiten: unbekannte Pfade liefern kurze JSON-404 ohne Server-Interna
  const r404 = await fetch(`${BASE}gibts/nicht`);
  const t404 = await r404.text();
  record("Kiosk", "Unbekannte Pfade: neutrale 404 ohne Interna", r404.status === 404 && !/stack|fastify|node|\/home\//i.test(t404), t404.slice(0, 60));
  // Neuladen mitten in der Legung → Ruhezustand
  await clickWhenVisible("Karten legen");
  await clickWhenVisible("Nur für mich");
  await page.reload();
  await atIdle();
  record("Kiosk", "Neuladen mitten in der Einrichtung landet im Ruhezustand", true);

  // ===== Kosten =====
  let before = llmCalls;
  // 100-mal schnell tippen auf alles, was gerade da ist (Start, Auswahl, Stapel, CTA)
  await clickWhenVisible("Karten legen");
  await clickWhenVisible("Für uns als Runde");
  await page.getByRole("button", { name: "2", exact: true }).click();
  await clickWhenVisible("Eine Karte für jede:n");
  const themeBtn = page.getByRole("button", { name: "Ohne Thema weiter" });
  await themeBtn.waitFor();
  await Promise.all(Array.from({ length: 100 }, () => themeBtn.click({ force: true, noWaitAfter: true, timeout: 2000 }).catch(() => {})));
  for (let i = 0; i < 100; i++) await page.locator(".screen .cta, .deck2d").first().click({ force: true, timeout: 2000, noWaitAfter: true }).catch(() => {});
  await sleep(2500);
  record("Kosten", "100 schnelle Taps auf 'Weiter' und Stapel: höchstens 1 KI-Anfrage", llmCalls - before <= 1, `${llmCalls - before} Anfrage(n)`);
  await page.getByRole("button", { name: "Abbrechen" }).click().catch(() => {});
  await page.getByRole("button", { name: "Beenden" }).click().catch(() => {});
  await atIdle();

  // Abbrechen und neu starten, 15-mal: je Legung höchstens eine Anfrage, nach Abbruch keine Geister-Deutung
  before = llmCalls;
  for (let i = 0; i < 15; i++) {
    await clickWhenVisible("Karten legen");
    await clickWhenVisible("Nur für mich");
    await clickWhenVisible("Drei Karten");
    await clickWhenVisible("Ohne Thema weiter");
    await clickWhenVisible("Abbrechen");
    await atIdle();
  }
  record("Kosten", "15× Legung starten und abbrechen: höchstens 15 KI-Anfragen", llmCalls - before <= 15, `${llmCalls - before} Anfragen`);

  // Stundenbudget greift (eigener Server mit Budget 2)
  await stopServer();
  startServer({ LLM_MAX_CALLS_PER_HOUR: "2" });
  await waitHealthy();
  before = llmCalls;
  for (let i = 0; i < 4; i++) {
    await page.goto(`${BASE}?render=2d`);
    await legung({ group: false, spread: "Drei Karten", tag: false, ai: true });
    await endToIdle();
  }
  const health = await (await fetch(`${BASE}api/health`)).json();
  record("Kosten", "Stundenbudget: nach 2 KI-Legungen nur noch klassisch, KI wird nicht mehr angeboten", llmCalls - before === 2 && health.ai === false, `${llmCalls - before} Anfragen, ai=${health.ai}`);
  await stopServer();
  startServer();
  await waitHealthy();
  await page.goto(`${BASE}?render=2d`);

  // KI-Schalter ohne Neustart
  writeFileSync(KILL_FILE, "");
  before = llmCalls;
  await clickWhenVisible("Karten legen");
  await clickWhenVisible("Nur für mich");
  await clickWhenVisible("Drei Karten");
  const hOff = await (await fetch(`${BASE}api/health`)).json();
  await clickWhenVisible("Ohne Thema weiter");
  await page.locator(".screen .cta").first().waitFor();
  await sleep(1000);
  await endToIdle().catch(async () => {
    await page.getByRole("button", { name: "Abbrechen" }).click().catch(() => {});
    await atIdle();
  });
  rmSync(KILL_FILE, { force: true });
  const hAfter = await (await fetch(`${BASE}api/health`)).json();
  record("Kosten", "KI-Schalter (Datei KI-AUS): sofort klassisch, ohne Neustart; Entfernen schaltet zurück", hOff.ai === false && llmCalls === before && hAfter.ai === true);

  // API langsam / fehlerhaft / Müll / böse
  for (const m of ["slow", "error", "garbage", "evil"]) {
    mode = m;
    const t = Date.now();
    const r = await legung({ group: false, spread: "Drei Karten", tag: false, ai: true });
    const all = r.texts.join(" ") + r.summary;
    const ok =
      r.texts.length === 3 &&
      !/<|>|https?:|www\.|evil|Chef|gekündigt|krank|Trennung|Kollege|‮/.test(all) &&
      (await page.title()) !== "XSS" &&
      (await page.locator(".screen img:not(.card2d-front), .screen a").count()) === 0;
    record("KI", `API ${m}: Legung läuft mit (Teil-)Fallback weiter, nichts Gefährliches sichtbar`, ok, `${((Date.now() - t) / 1000).toFixed(1)} s`);
    await endToIdle();
  }
  mode = "ok";
  record("KI", "Fehlermeldung der API (mit Key-Echo) landet nicht im Server-Log", !serverLog.includes(SECRET) && !serverLog.includes("overloaded"));

  // ===== Netz / Absturz =====
  // KI-API weg (Mock aus): klassisch, keine sichtbare Fehlermeldung
  await new Promise((r) => mock.close(r));
  mock.closeAllConnections?.();
  const offline = await legung({ group: true, people: 2, spread: "Eine Karte für jede:n", ai: true });
  const errVisible = await page.getByText(/Fehler|Error|verhangen|nicht geklappt/i).count();
  record("Netz", "Internet/KI-API weg: Legung läuft mit klassischer Deutung, keine Fehlermeldung", offline.texts.length === 2 && errVisible === 0);
  await endToIdle();
  await new Promise((r) => mock.listen(MOCK_PORT, "127.0.0.1", r));

  // Server stürzt mitten in der Legung ab und kommt wieder (wie per Dienst-Neustart)
  await clickWhenVisible("Karten legen");
  await clickWhenVisible("Nur für mich");
  await clickWhenVisible("Drei Karten");
  await clickWhenVisible("Ohne Thema weiter");
  await page.locator(".screen .cta").first().click();
  await stopServer();
  await sleep(500);
  startServer();
  await waitHealthy();
  // Die Steele merkt beim nächsten Abgleich (alle 3 s), dass die Legung weg ist, und geht in den Ruhezustand
  let recovered = false;
  try {
    await atIdle(20000);
    recovered = true;
  } catch {}
  record("Stabilität", "Server-Absturz mitten in der Legung: Steele landet von selbst im Ruhezustand", recovered);
  const after = await legung({ group: false, spread: "Drei Karten", tag: false, ai: true }).catch(() => null);
  record("Stabilität", "Nach Server-Neustart funktioniert die nächste Legung", !!after && after.texts.length === 3);
  await endToIdle();

  // Inaktivität (per ?idle=20 verkürzt; Standard 60 s)
  await page.goto(`${BASE}?render=2d&idle=20`);
  await clickWhenVisible("Karten legen");
  await clickWhenVisible("Für uns als Runde");
  const tIdle = Date.now();
  await atIdle(30000);
  const idleS = (Date.now() - tIdle) / 1000;
  const health2 = await (await fetch(`${BASE}api/health`)).json();
  record("Kiosk", "Inaktivität: Rückkehr zum Start, Server-Legung verworfen", idleS >= 19 && idleS < 26 && health2.active === false, `${idleS.toFixed(1)} s`);

  // ===== 20 Legungen hintereinander =====
  const N = QUICK ? 6 : 20;
  await page.goto(`${BASE}?render=2d`);
  const variants = [
    { group: true, people: 4, spread: "Eine Karte für jede:n", ai: true },
    { group: true, people: 3, spread: "Drei Lichter", ai: false },
    { group: false, spread: "Drei Karten", ai: true },
    { group: false, spread: "Jahreslegung", ai: false },
    { group: true, people: 2, spread: "Wir-Legung", ai: true },
  ];
  let okCount = 0;
  const errsBefore = consoleErrors.length;
  for (let i = 0; i < N; i++) {
    const v = variants[i % variants.length];
    // jede zweite Runde ohne KI-API (Netz weg)
    const netDown = i % 2 === 1;
    if (netDown) await new Promise((r) => mock.close(r));
    try {
      const r = await legung({ ...v, tag: i % 3 !== 0 });
      if (r.texts.length > 0 && r.summary.length > 20) okCount++;
      await endToIdle();
    } catch (e) {
      console.log("Legung", i, "fehlgeschlagen:", String(e).slice(0, 200));
      await page.goto(`${BASE}?render=2d`);
    }
    if (netDown) await new Promise((r) => mock.listen(MOCK_PORT, "127.0.0.1", r));
  }
  const newErrs = consoleErrors.slice(errsBefore).filter((e) => !/Failed to load resource/.test(e));
  record("Stabilität", `${N} Legungen hintereinander (mit/ohne Netz, mit/ohne KI)`, okCount === N && newErrs.length === 0, `${okCount}/${N} ok, ${newErrs.length} Konsolenfehler`);

  // ===== 3D-Modus kurz =====
  if (!QUICK) {
    await page.goto(`${BASE}?render=3d&fallback=off`);
    const r3 = await legung({ group: true, people: 4, spread: "Eine Karte für jede:n", ai: true }).catch(() => null);
    record("Stabilität", "Gruppenlegung im 3D-Modus (Software-Rendering)", !!r3 && r3.texts.length === 4);
    await endToIdle().catch(() => {});
  }

  record("Kiosk", "Keine Browser-Dialoge (alert/confirm) ausgelöst", dialogs === 0);
} catch (e) {
  record("Lauf", "Unerwarteter Abbruch", false, String(e).slice(0, 300));
  await page.screenshot({ path: join(ROOT, "test-results", "redteam-abbruch.png") }).catch(() => {});
}

// ===== Secrets im Bundle und in den Logs =====
const dist = join(ROOT, "apps/web/dist");
const files = existsSync(dist) ? readdirSync(dist, { recursive: true }).map(String).filter((f) => /\.(js|html|css|map)$/.test(f)) : [];
const bundle = files.map((f) => readFileSync(join(dist, f), "utf8")).join("\n");
record("Secrets", "Kein Key und keine Key-Variable im Client-Bundle", files.length > 0 && !bundle.includes(SECRET) && !/sk-ant-|LLM_API_KEY|x-api-key/.test(bundle));
record("Secrets", "Kein Key im Server-Log", !serverLog.includes(SECRET));
record("Datenschutz", "Server-Log enthält keine Deutungen oder Themen", !/Kerze im Fenster|Was darf ich|Wo finde ich/.test(serverLog));

await browser.close();
await stopServer();
mock.close();
rmSync(KILL_FILE, { force: true });

const failed = results.filter((r) => !r.ok);
writeFileSync(join(ROOT, "test-results", "redteam.json"), JSON.stringify({ when: new Date().toISOString(), results, timings, serverLogSample: serverLog.split("\n").slice(0, 25) }, null, 2));
console.log(`\n${results.length - failed.length}/${results.length} bestanden`);
console.log("Zeiten (Bot-Bedienung, ohne Lesezeit):", timings.map((t) => `${t.legung}: ${(t.ms / 1000).toFixed(1)} s, ${t.textChars} Zeichen Text`).join(" | "));
process.exit(failed.length ? 1 : 0);
