import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  GROUP_MAX,
  GROUP_MIN,
  GROUP_SPREADS,
  GROUP_TAGS,
  SINGLE_SPREADS,
  SINGLE_TAGS,
  SPREADS,
  TIMEOUTS,
  cardCount,
  type Interpretation,
  type SessionView,
  type SpreadId,
} from "@tarot/shared";
import { api, ApiError } from "./api.ts";
import { ambient } from "./audio.ts";
import { FLIGHT_MS, type CardVisual, type StageProps } from "./cardLayout.ts";
import { clearFallback, initialRenderMode, rememberFallback, renderReason, type RenderMode } from "./renderMode.ts";
import { Stage2D } from "./Stage2D.tsx";
import { SHUFFLE_MS, riffleTicks } from "./shuffle.ts";
import { SpreadSketch } from "./SpreadSketch.tsx";
import { RevealText } from "./RevealText.tsx";

/** Inaktivität bis zum Zurücksetzen; zum Testen per ?idle=Sekunden änderbar (20–600). */
const IDLE_MS = (() => {
  const v = Number(new URLSearchParams(location.search).get("idle"));
  return Number.isFinite(v) && v >= 20 && v <= 600 ? v * 1000 : TIMEOUTS.idleTouch;
})();

const Scene3D = lazy(() => import("./Scene3D.tsx").then((m) => ({ default: m.Scene3D })));

type Phase = "idle" | "audience" | "people" | "spread" | "theme" | "shuffle" | "reading" | "summary" | "finish" | "error";
type Audience = "single" | "group";

interface State {
  phase: Phase;
  audience: Audience;
  spread: SpreadId | null;
  people: number;
  tag: string | null;
  /** Gruppen-Ritual: wie viele Personen schon auf den Stapel getippt haben */
  taps: number;
  session: SessionView | null;
  offset: number;
  interp: Interpretation | null;
  interpFailed: boolean;
  drawnAt: number[];
  openedAt: number[];
  focus: number | null;
  shuffleAt: number | null;
  shuffled: boolean;
}

const INITIAL: State = {
  phase: "idle",
  audience: "single",
  spread: null,
  people: 0,
  tag: null,
  taps: 0,
  session: null,
  offset: 0,
  interp: null,
  interpFailed: false,
  drawnAt: [],
  openedAt: [],
  focus: null,
  shuffleAt: null,
  shuffled: false,
};

export function App() {
  const [state, setState] = useState<State>(INITIAL);
  const [render, setRender] = useState<RenderMode>(initialRenderMode);
  const [muted, setMuted] = useState(ambient.muted);
  const [busy, setBusyState] = useState(false);
  const [now, setNow] = useState(Date.now());
  const busyRef = useRef(false);
  const setBusy = (b: boolean) => {
    busyRef.current = b;
    setBusyState(b);
  };
  const sessionRef = useRef<string | null>(null);
  sessionRef.current = state.session?.id ?? null;
  const lastTouch = useRef(Date.now());

  useEffect(() => ambient.subscribe(setMuted), []);
  useEffect(() => {
    if (new URLSearchParams(location.search).get("render") === "3d") clearFallback();
    const touch = () => (lastTouch.current = Date.now());
    window.addEventListener("pointerdown", touch);
    window.addEventListener("keydown", touch);
    return () => {
      window.removeEventListener("pointerdown", touch);
      window.removeEventListener("keydown", touch);
    };
  }, []);

  /** Zurück in den Ruhezustand: alles verwerfen, Server-Session beenden. */
  const reset = useCallback(() => {
    const id = sessionRef.current;
    sessionRef.current = null;
    if (id) void api.end(id, "idle").catch(() => {});
    setState(INITIAL);
    setBusy(false);
    (document.activeElement as HTMLElement | null)?.blur?.();
  }, []);

  const fail = useCallback((e: unknown) => {
    setBusy(false);
    if (e instanceof ApiError && e.status === 404) {
      setState(INITIAL);
      return;
    }
    setState((s) => ({ ...s, phase: "error" }));
  }, []);

  const withSession = (s: State, session: SessionView): State => ({ ...s, session, offset: session.serverNow - Date.now() });

  // ---------- Ablauf ----------
  /** Neue Session (Ruhe → "Für wen?" oder "Wer ist als Nächstes dran?") */
  const begin = async () => {
    if (busyRef.current) return;
    ambient.ensureStarted();
    setBusy(true);
    const old = sessionRef.current;
    if (old) void api.end(old, "idle").catch(() => {});
    try {
      const session = await api.start();
      setState({ ...withSession(INITIAL, session), phase: "audience" });
    } catch (e) {
      fail(e);
    }
    setBusy(false);
  };

  const chooseAudience = (audience: Audience) =>
    setState((s) => ({ ...s, audience, spread: null, people: audience === "group" ? s.people : 0, phase: audience === "group" ? "people" : "spread" }));
  const choosePeople = (people: number) => setState((s) => ({ ...s, people, phase: "spread" }));
  const chooseSpread = (spread: SpreadId) => setState((s) => ({ ...s, spread, phase: "theme" }));
  // Keine Einwilligungsfrage: Es gehen nur Legung, Karten und Themen-Tag an die KI, nie Daten über Gäste.
  // Der Server entscheidet (Key, Schalter, Budget), ob KI oder klassische Deutung.
  const chooseTag = (tag: string | null) => void configure(tag, true);

  const configure = async (tag: string | null, ai: boolean) => {
    if (busyRef.current || !state.session || !state.spread) return;
    (document.activeElement as HTMLElement | null)?.blur?.();
    setBusy(true);
    const id = state.session.id;
    const group = SPREADS[state.spread].group;
    try {
      const session = await api.configure(id, { spread: state.spread, tag, ai, ...(group ? { people: state.people } : {}) });
      const n = session.cards?.length ?? 0;
      setState((s) => ({
        ...withSession(s, session),
        phase: "shuffle",
        drawnAt: Array(n).fill(-1),
        openedAt: Array(n).fill(-1),
      }));
      // Die Deutung entsteht jetzt im Hintergrund
      api
        .interpret(id)
        .then((interp) => sessionRef.current === id && setState((s) => ({ ...s, interp })))
        .catch(() => sessionRef.current === id && setState((s) => ({ ...s, interpFailed: true })));
    } catch (e) {
      fail(e);
    }
    setBusy(false);
  };

  const cards = state.session?.cards ?? [];
  const drawnCount = state.drawnAt.filter((t) => t >= 0).length;
  const openedCount = state.openedAt.filter((t) => t >= 0).length;
  const current = drawnCount > 0 ? drawnCount - 1 : null;

  const group = state.spread ? SPREADS[state.spread].group : false;
  /** Gruppen-Ritual: Jede Person tippt einmal auf den Stapel, dann wird gemischt. */
  const tapsNeeded = group ? state.people : 1;
  const shuffle = () => {
    if (state.phase !== "shuffle" || state.shuffleAt !== null) return;
    if (state.taps + 1 < tapsNeeded) {
      ambient.chime();
      setState((s) => ({ ...s, taps: s.taps + 1 }));
      return;
    }
    ambient.riffle(riffleTicks());
    setState((s) => ({ ...s, taps: tapsNeeded, shuffleAt: performance.now() }));
    window.setTimeout(() => {
      setState((s) => (s.phase === "shuffle" ? { ...s, shuffled: true, phase: "reading" } : s));
    }, SHUFFLE_MS);
  };

  const drawNext = () => {
    if (state.phase !== "reading" || drawnCount !== openedCount || drawnCount >= cards.length) return;
    setState((s) => {
      const drawnAt = [...s.drawnAt];
      drawnAt[drawnCount] = performance.now();
      return { ...s, drawnAt, focus: drawnCount };
    });
  };

  const openCard = (i: number) => {
    if (state.drawnAt[i]! < 0) return;
    if (state.openedAt[i]! >= 0) {
      setState((s) => ({ ...s, focus: s.focus === i && s.phase === "summary" ? null : i }));
      return;
    }
    // Früh angetippt (Karte fliegt noch): nicht ignorieren, sondern beim Landen aufdecken
    const at = Math.max(performance.now(), state.drawnAt[i]! + FLIGHT_MS * 0.8);
    setState((s) => {
      const openedAt = [...s.openedAt];
      openedAt[i] = at;
      return { ...s, openedAt, focus: i };
    });
  };

  const onDeckTap = () => {
    if (state.phase === "idle") void begin();
    else if (state.phase === "shuffle") shuffle();
    else if (state.phase === "reading") {
      if (drawnCount > openedCount && current !== null) openCard(current);
      else drawNext();
    }
  };

  const toSummary = () => setState((s) => ({ ...s, phase: "summary", focus: null }));

  const toFinish = useCallback(async () => {
    const id = sessionRef.current;
    if (!id) return;
    setState(revealAll);
    try {
      const session = await api.end(id, "finish");
      setState((s) => withSession(s, session as SessionView));
    } catch (e) {
      fail(e);
    }
  }, [fail]);

  // ---------- Uhr, Timeouts, Abgleich mit Server ----------
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (state.phase === "idle") return;
    if (state.phase === "error") {
      const t = window.setTimeout(reset, TIMEOUTS.error);
      return () => clearTimeout(t);
    }
    const t = window.setInterval(async () => {
      const id = sessionRef.current;
      if (!id) return;
      try {
        const session = await api.get(id);
        if (sessionRef.current !== id) return;
        setState((s) => {
          const next = withSession(s, session);
          if (session.phase === "finish" && s.phase !== "finish") return revealAll(next);
          return next;
        });
      } catch (e) {
        if (e instanceof ApiError && e.status === 404 && sessionRef.current === id) reset();
      }
    }, 3000);
    return () => clearInterval(t);
  }, [state.phase, reset]);

  const serverNow = now + state.offset;
  const remaining = state.session ? state.session.deadline - serverNow : Infinity;
  const softCapLeft = state.session?.softCapAt ? state.session.softCapAt - serverNow : Infinity;
  const softWarn = (state.phase === "reading" || state.phase === "summary") && softCapLeft < TIMEOUTS.softCapWarnBefore;

  useEffect(() => {
    if (state.phase === "idle" || state.phase === "error" || !state.session) return;
    if (state.phase !== "finish" && now - lastTouch.current > IDLE_MS) return reset();
    if ((state.phase === "reading" || state.phase === "summary" || state.phase === "shuffle") && softCapLeft <= 0) void toFinish();
    else if (remaining <= -3000) reset();
  }, [now, remaining, softCapLeft, state.phase, state.session, reset, toFinish]);

  const onDecline = useCallback(() => {
    rememberFallback();
    setRender("2d");
  }, []);
  const onFlip = useCallback(() => ambient.chime(), []);

  const visuals: CardVisual[] = useMemo(
    () =>
      cards.map((card, i) => ({
        card,
        drawnAt: (state.drawnAt[i] ?? -1) >= 0 ? state.drawnAt[i]! : null,
        openedAt: (state.openedAt[i] ?? -1) >= 0 ? state.openedAt[i]! : null,
      })),
    [cards, state.drawnAt, state.openedAt],
  );

  const inReading = state.phase === "shuffle" || state.phase === "reading" || state.phase === "summary" || state.phase === "finish";
  const withPanel = state.phase !== "error";
  const stageProps: StageProps = {
    withPanel,
    visuals: inReading ? visuals : [],
    focus: state.focus,
    deckVisible: state.phase === "idle" || state.phase === "audience" || ((state.phase === "shuffle" || state.phase === "reading") && drawnCount < cards.length),
    deckActive: (state.phase === "shuffle" && state.shuffleAt === null) || (state.phase === "reading" && drawnCount === openedCount && drawnCount < cards.length),
    shuffleAt: state.shuffleAt,
    paused: state.phase === "error",
    onDeckTap,
    onCardTap: openCard,
    onFlip,
  };

  return (
    <div className={`app phase-${state.phase} render-${render} ${withPanel ? "with-panel" : ""}`}>
      {render === "3d" ? (
        <Suspense fallback={<Stage2D {...stageProps} />}>
          <Scene3D {...stageProps} onDecline={onDecline} />
        </Suspense>
      ) : (
        <Stage2D {...stageProps} />
      )}

      <div className="topbar">
        {state.phase !== "idle" && state.phase !== "summary" && state.phase !== "finish" && (
          <button type="button" className="ghost" onClick={reset}>
            Abbrechen
          </button>
        )}
        {import.meta.env.VITE_DEMO === "1" && state.phase === "idle" && <span className="demo-badge">Demo · {__BUILD__} · {render === "3d" ? "3D" : `2D${renderReason ? ` (${renderReason})` : ""}`}</span>}
        <span className="spacer" />
        {inReading && cards.length > 0 && (
          <span className="progress">
            Karte {Math.max(1, drawnCount)} von {cards.length}
          </span>
        )}
        <button type="button" className="ghost round" onClick={() => ambient.setMuted(!muted)} aria-label={muted ? "Ton an" : "Ton aus"}>
          {muted ? "♪̸" : "♪"}
        </button>
      </div>

      {state.phase === "idle" && <IdleScreen onBegin={begin} />}
      {state.phase === "audience" && <AudienceScreen onChoose={chooseAudience} />}
      {state.phase === "spread" && (
        <SpreadScreen
          group={state.audience === "group"}
          people={state.people}
          onChoose={chooseSpread}
          onBack={() => setState((s) => ({ ...s, phase: s.audience === "group" ? "people" : "audience" }))}
        />
      )}
      {state.phase === "people" && <PeopleScreen onChoose={choosePeople} onBack={() => setState((s) => ({ ...s, phase: "audience" }))} />}
      {state.phase === "theme" && state.spread && (
        <ThemeScreen spread={state.spread} people={state.people} busy={busy} onChoose={chooseTag} onBack={() => setState((s) => ({ ...s, phase: "spread" }))} />
      )}
      {state.phase === "shuffle" && (
        <div className="screen panel-bottom compact fade-in">
          <p className="eyebrow">{SPREADS[state.spread!].title}</p>
          <h2>{state.shuffleAt !== null ? "Die Karten werden gemischt …" : group ? "Mischt gemeinsam." : "Atme einmal tief durch."}</h2>
          <p className="lead small">
            {state.shuffleAt !== null
              ? group
                ? "Gleich zieht ihr die erste Karte."
                : "Gleich ziehst du deine erste Karte."
              : group
                ? `Jede Person tippt einmal auf den Stapel.${state.session?.theme ? ` Denkt an „${state.session.theme}“.` : ""}`
                : state.session?.theme
                  ? `Denk an „${state.session.theme}“ und tippe dann auf den Stapel, um zu mischen.`
                  : "Denk an dein Thema. Tippe dann auf den Stapel zum Mischen."}
          </p>
          {state.shuffleAt === null && group && (
            <div className="ritual" aria-label={`${state.taps} von ${tapsNeeded}`}>
              {Array.from({ length: tapsNeeded }, (_, i) => (
                <span key={i} className={`ritual-dot ${i < state.taps ? "on" : ""}`}>
                  {i + 1}
                </span>
              ))}
            </div>
          )}
          {state.shuffleAt === null && (
            <button type="button" className="cta" onClick={shuffle}>
              {group ? (state.taps + 1 < tapsNeeded ? `Person ${state.taps + 1}: einmal tippen` : `Person ${tapsNeeded}: mischen!`) : "Karten mischen"}
            </button>
          )}
        </div>
      )}
      {state.phase === "reading" && (
        <ReadingPanel
          state={state}
          drawnCount={drawnCount}
          openedCount={openedCount}
          softWarn={softWarn}
          onDraw={drawNext}
          onOpen={() => current !== null && openCard(current)}
          onSummary={toSummary}
          onBackToCurrent={() => setState((s) => ({ ...s, focus: current }))}
        />
      )}
      {(state.phase === "summary" || state.phase === "finish") && (
        <SummaryPanel
          state={state}
          softWarn={softWarn}
          secondsLeft={state.phase === "finish" ? Math.max(0, Math.ceil(remaining / 1000)) : null}
          busy={busy}
          onNext={begin}
          onEnd={reset}
          onCloseFocus={() => setState((s) => ({ ...s, focus: null }))}
        />
      )}
      {state.phase === "error" && <ErrorScreen onBack={reset} />}
    </div>
  );
}

/** Zeit abgelaufen: alle Karten liegen offen, das Gesamtbild bleibt bis zum Zurücksetzen stehen. */
function revealAll(s: State): State {
  const now = performance.now();
  const drawnAt = s.drawnAt.map((t) => (t >= 0 ? t : now));
  const openedAt = s.openedAt.map((t, i) => (t >= 0 ? t : (drawnAt[i] ?? now) + FLIGHT_MS));
  return { ...s, phase: "finish", focus: null, drawnAt, openedAt };
}

// ---------------- Screens ----------------

function IdleScreen({ onBegin }: { onBegin: () => void }) {
  // Hinweis "mit KI" nur, wenn der Server wirklich eine KI nutzt (Standard für die Feier: ohne KI)
  const [ai, setAi] = useState(false);
  useEffect(() => {
    let alive = true;
    api.health().then((h) => alive && setAi(h.ai)).catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return (
    <div className="screen idle fade-in" onClick={onBegin}>
      <div className="idle-title">
        <p className="eyebrow">Der Kartenleseraum · Winterabend</p>
        <h1>Was flüstern die Karten?</h1>
        <p className="lead">Tippt auf den Stapel. Die Karten werden für euch gelegt, allein oder als Runde.</p>
      </div>
      <button type="button" className="cta pulse">
        Karten legen
      </button>
      <p className="hint">{ai ? "Deutung mit KI, zur Unterhaltung, keine Beratung." : "Zur Unterhaltung, keine Beratung."} Es wird nichts gespeichert.</p>
    </div>
  );
}

function AudienceScreen({ onChoose }: { onChoose: (a: Audience) => void }) {
  return (
    <div className="screen panel-bottom fade-in">
      <p className="eyebrow">Willkommen im Kartenleseraum</p>
      <h2>Für wen legen wir die Karten?</h2>
      <div className="choice-grid">
        <button type="button" className="choice primary" onClick={() => onChoose("group")}>
          <span className="choice-title">Für uns als Runde</span>
          <span className="choice-sub">2 bis 5 Personen. Schnell und gesellig, mit einer Deutung für alle.</span>
        </button>
        <button type="button" className="choice" onClick={() => onChoose("single")}>
          <span className="choice-title">Nur für mich</span>
          <span className="choice-sub">Eine Person, die anderen schauen zu. Kurze und lange Legungen.</span>
        </button>
      </div>
    </div>
  );
}

function PeopleScreen({ onChoose, onBack }: { onChoose: (n: number) => void; onBack: () => void }) {
  const counts = Array.from({ length: GROUP_MAX - GROUP_MIN + 1 }, (_, i) => GROUP_MIN + i);
  return (
    <div className="screen panel-bottom fade-in">
      <h2>Wie viele seid ihr?</h2>
      <div className="count-grid">
        {counts.map((n) => (
          <button key={n} type="button" className="count" onClick={() => onChoose(n)}>
            {n}
          </button>
        ))}
      </div>
      <button type="button" className="link" onClick={onBack}>
        ← zurück
      </button>
    </div>
  );
}

function SpreadScreen({ group, people, onChoose, onBack }: { group: boolean; people: number; onChoose: (s: SpreadId) => void; onBack: () => void }) {
  const list = group ? GROUP_SPREADS : SINGLE_SPREADS;
  return (
    <div className="screen panel-bottom tall fade-in">
      <h2>{group ? "Welche Legung möchtet ihr?" : "Welche Legung möchtest du?"}</h2>
      <p className="lead small">Die erste ist die schnellste.</p>
      <div className="spread-list">
        {list.map((id) => {
          const s = SPREADS[id];
          return (
            <button key={id} type="button" className="spread-card" onClick={() => onChoose(id)}>
              <SpreadSketch spread={id} people={people} />
              <span className="spread-text">
                <span className="spread-title">{s.title}</span>
                <span className="spread-desc">{s.description}</span>
                <span className="spread-meta">
                  {cardCount(id, people)} Karten · {s.minutes} · {s.goodFor}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      <button type="button" className="link" onClick={onBack}>
        ← zurück
      </button>
    </div>
  );
}

function ThemeScreen({
  spread,
  people,
  busy,
  onChoose,
  onBack,
}: {
  spread: SpreadId;
  people: number;
  busy: boolean;
  onChoose: (tag: string | null) => void;
  onBack: () => void;
}) {
  const def = SPREADS[spread];
  const tags = def.group ? GROUP_TAGS : SINGLE_TAGS;
  const [more, setMore] = useState(false);

  if (more)
    return (
      <div className="screen panel-bottom full fade-in" key="more">
        <p className="eyebrow">Alle Themen</p>
        <h2>{def.group ? "Welches Thema wählt ihr?" : "Welches Thema wählst du?"}</h2>
        <div className="tag-grid more-grid">
          {tags.map((t) => (
            <button key={t.id} type="button" className={`tag ${t.featured ? "featured" : ""}`} disabled={busy} onClick={() => onChoose(t.id)}>
              {t.label}
            </button>
          ))}
        </div>
        <div className="row">
          <button type="button" className="secondary" onClick={() => setMore(false)}>
            Zurück
          </button>
          <button type="button" className="cta" disabled={busy} onClick={() => onChoose(null)}>
            Ohne Thema weiter
          </button>
        </div>
      </div>
    );

  return (
    <div className="screen panel-bottom tall fade-in" key="main">
      <p className="eyebrow">
        {def.title} · {cardCount(spread, people)} Karten
      </p>
      <h2>{def.group ? "Welches Thema wählt ihr?" : "Welches Thema wählst du?"}</h2>
      <div className="tag-grid">
        {tags
          .filter((t) => t.featured)
          .map((t) => (
            <button key={t.id} type="button" className="tag" disabled={busy} onClick={() => onChoose(t.id)}>
              {t.label}
            </button>
          ))}
        <button type="button" className="tag tag-more" onClick={() => setMore(true)}>
          Mehr Themen ›
        </button>
      </div>
      <div className="row">
        <button type="button" className="secondary" onClick={onBack}>
          Zurück
        </button>
        <button type="button" className="cta" disabled={busy} onClick={() => onChoose(null)}>
          Ohne Thema weiter
        </button>
      </div>
    </div>
  );
}

function drawLabel(state: State, index: number): string {
  const card = state.session!.cards![index]!;
  if (state.spread && SPREADS[state.spread].group) {
    const who = card.position.match(/^Person (\d)/);
    return who ? `Person ${who[1]}, zieh deine Karte` : "Gemeinsame Karte ziehen";
  }
  return index === 0 ? "Erste Karte ziehen" : "Nächste Karte ziehen";
}

function ReadingPanel({
  state,
  drawnCount,
  openedCount,
  softWarn,
  onDraw,
  onOpen,
  onSummary,
  onBackToCurrent,
}: {
  state: State;
  drawnCount: number;
  openedCount: number;
  softWarn: boolean;
  onDraw: () => void;
  onOpen: () => void;
  onSummary: () => void;
  onBackToCurrent: () => void;
}) {
  const cards = state.session!.cards!;
  const total = cards.length;
  const current = drawnCount - 1;
  const waitingForDraw = drawnCount === openedCount;
  const focus = state.focus ?? current;

  // Noch keine Karte oder die aktuelle ist aufgedeckt und gelesen → nächste ziehen
  if (drawnCount === 0) {
    const next = cards[0]!;
    return (
      <div className="screen panel-bottom compact fade-in">
        {softWarn && <SoftWarn />}
        <p className="eyebrow">Position 1 · {next.position}</p>
        <p className="lead small">{next.hint}</p>
        <button type="button" className="cta" onClick={onDraw}>
          {drawLabel(state, 0)}
        </button>
        <p className="hint">Du kannst auch auf den Stapel tippen.</p>
      </div>
    );
  }

  if (!waitingForDraw) {
    const c = cards[current]!;
    return (
      <div className="screen panel-bottom compact fade-in" key={`hidden-${current}`}>
        {softWarn && <SoftWarn />}
        <p className="eyebrow">
          Position {current + 1} · {c.position}
        </p>
        <h2>Die Karte liegt verdeckt vor dir.</h2>
        <p className="lead small">{c.hint} Tippe auf die Karte, um sie aufzudecken.</p>
        <button type="button" className="cta" onClick={onOpen}>
          Aufdecken
        </button>
      </div>
    );
  }

  const c = cards[focus]!;
  const isCurrent = focus === current;
  const text = state.interp?.cards[focus];
  return (
    <div className="screen panel-bottom reading fade-in" key={`open-${focus}`}>
      {softWarn && <SoftWarn />}
      <div className="reading-scroll">
        <p className="eyebrow">
          Position {focus + 1} · {c.position}
        </p>
        <h2>
          {c.nameDe}
          {c.reversed && <span className="rev"> · umgekehrt</span>}
        </h2>
        <p className="keyword">{c.keyword}</p>
        {text ? (
          <RevealText text={text} />
        ) : state.interpFailed ? (
          <RevealText text={`${c.hint} ${c.detail}`} />
        ) : (
          <>
            <p className="detail-text">{c.detail}</p>
            <div className="loading">
              <span className="orb" />
              Die Sterne formen deine Deutung …
            </div>
          </>
        )}
      </div>
      {!isCurrent ? (
        <button type="button" className="secondary wide" onClick={onBackToCurrent}>
          Zurück zur aktuellen Karte
        </button>
      ) : drawnCount < total ? (
        <button type="button" className="cta" onClick={onDraw}>
          {drawLabel(state, drawnCount)}
        </button>
      ) : (
        <button type="button" className="cta" onClick={onSummary}>
          Alle Karten zusammen ansehen
        </button>
      )}
      {drawnCount < total && isCurrent && (
        <p className="hint">
          Als Nächstes: {cards[drawnCount]!.position}
        </p>
      )}
    </div>
  );
}

function SummaryPanel({
  state,
  softWarn,
  secondsLeft,
  busy,
  onNext,
  onEnd,
  onCloseFocus,
}: {
  state: State;
  softWarn: boolean;
  /** gesetzt, wenn die Zeit abgelaufen ist und gleich zurückgesetzt wird */
  secondsLeft: number | null;
  busy: boolean;
  onNext: () => void;
  onEnd: () => void;
  onCloseFocus: () => void;
}) {
  const cards = state.session!.cards!;
  if (state.focus !== null) {
    const c = cards[state.focus]!;
    return (
      <div className="screen panel-bottom reading fade-in" key={`sum-${state.focus}`}>
        <div className="reading-scroll">
          <p className="eyebrow">{c.position}</p>
          <h2>
            {c.nameDe}
            {c.reversed && <span className="rev"> · umgekehrt</span>}
          </h2>
          <p className="detail-text">{state.interp?.cards[state.focus] ?? `${c.hint} ${c.detail}`}</p>
        </div>
        <button type="button" className="secondary wide" onClick={onCloseFocus}>
          Zurück zur Übersicht
        </button>
      </div>
    );
  }
  return (
    <div className="screen panel-bottom reading fade-in">
      {softWarn && <SoftWarn />}
      <div className="reading-scroll">
        <p className="eyebrow">Alle Karten zusammen</p>
        {state.interp ? (
          <>
            <p className="motto">{state.interp.motto}</p>
            <RevealText text={state.interp.synthesis} />
          </>
        ) : (
          <div className="loading">
            <span className="orb" />
            Die Sterne fügen alles zusammen …
          </div>
        )}
        <p className="hint left">Tippe eine Karte an, um ihre Deutung noch einmal zu lesen.</p>
      </div>
      <div className="summary-actions">
        <button type="button" className="cta" onClick={onNext} disabled={busy}>
          Wer ist als Nächstes dran?
        </button>
        <button type="button" className="link" onClick={onEnd}>
          Beenden
        </button>
      </div>
      {secondsLeft !== null && <p className="hint">Die Kerzen werden neu entzündet in {secondsLeft} s.</p>}
    </div>
  );
}

function SoftWarn() {
  return <div className="softcap">Gleich ist eure Zeit um.</div>;
}

function ErrorScreen({ onBack }: { onBack: () => void }) {
  return (
    <div className="screen center fade-in">
      <h2>Kurz hat etwas nicht geklappt.</h2>
      <p className="lead small">Gleich geht es von vorne los.</p>
      <button type="button" className="cta" onClick={onBack}>
        Zurück zum Anfang
      </button>
    </div>
  );
}
