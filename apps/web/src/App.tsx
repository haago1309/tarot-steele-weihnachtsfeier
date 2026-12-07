import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  GROUP_MAX,
  GROUP_MIN,
  GROUP_TAGS,
  NAME_MAX_LEN,
  SINGLE_SPREADS,
  SINGLE_TAGS,
  SPREADS,
  THEME_MAX_LEN,
  TIMEOUTS,
  type Interpretation,
  type SessionView,
  type SpreadId,
} from "@tarot/shared";
import { api, ApiError } from "./api.ts";
import { ambient } from "./audio.ts";
import { FLIGHT_MS, type CardVisual, type StageProps } from "./cardLayout.ts";
import { clearFallback, initialRenderMode, rememberFallback, type RenderMode } from "./renderMode.ts";
import { Stage2D } from "./Stage2D.tsx";
import { SHUFFLE_MS, riffleTicks } from "./shuffle.ts";
import { SpreadSketch } from "./SpreadSketch.tsx";
import { RevealText } from "./RevealText.tsx";

const Scene3D = lazy(() => import("./Scene3D.tsx").then((m) => ({ default: m.Scene3D })));

type Phase = "idle" | "audience" | "spread" | "details" | "shuffle" | "reading" | "summary" | "finish" | "error";
type Audience = "single" | "group";

interface State {
  phase: Phase;
  audience: Audience;
  spread: SpreadId | null;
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
    setState((s) => ({ ...s, audience, spread: audience === "group" ? "wir" : null, phase: audience === "group" ? "details" : "spread" }));
  const chooseSpread = (spread: SpreadId) => setState((s) => ({ ...s, spread, phase: "details" }));

  const configure = async (theme: string | null, name: string | null, names: string[]) => {
    if (busyRef.current || !state.session || !state.spread) return;
    (document.activeElement as HTMLElement | null)?.blur?.();
    setBusy(true);
    const id = state.session.id;
    try {
      const session = await api.configure(id, { spread: state.spread, theme, name, names });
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

  const shuffle = () => {
    if (state.phase !== "shuffle" || state.shuffleAt !== null) return;
    ambient.riffle(riffleTicks());
    setState((s) => ({ ...s, shuffleAt: performance.now() }));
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
    if (state.phase !== "finish" && now - lastTouch.current > TIMEOUTS.idleTouch) return reset();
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
        {import.meta.env.VITE_DEMO === "1" && state.phase === "idle" && <span className="demo-badge">Demo</span>}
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
      {state.phase === "spread" && <SpreadScreen onChoose={chooseSpread} onBack={() => setState((s) => ({ ...s, phase: "audience" }))} />}
      {state.phase === "details" && state.spread && (
        <DetailsScreen
          spread={state.spread}
          busy={busy}
          onSubmit={configure}
          onBack={() => setState((s) => ({ ...s, phase: s.audience === "group" ? "audience" : "spread" }))}
        />
      )}
      {state.phase === "shuffle" && (
        <div className="screen panel-bottom compact fade-in">
          <p className="eyebrow">{SPREADS[state.spread!].title}</p>
          <h2>{state.shuffleAt === null ? "Atme einmal tief durch." : "Die Karten werden gemischt …"}</h2>
          <p className="lead small">
            {state.shuffleAt === null
              ? state.session?.theme
                ? `Denk an „${state.session.theme}“ und tippe dann auf den Stapel, um zu mischen.`
                : "Denk an das, was dich gerade beschäftigt, und tippe dann auf den Stapel, um zu mischen."
              : "Gleich ziehst du deine erste Karte."}
          </p>
          {state.shuffleAt === null && (
            <button type="button" className="cta" onClick={shuffle}>
              Karten mischen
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
  return (
    <div className="screen idle fade-in" onClick={onBegin}>
      <div className="idle-title">
        <p className="eyebrow">Das Kristall-Observatorium</p>
        <h1>Was flüstern die Karten?</h1>
        <p className="lead">Allein oder als Gruppe: Zieh deine Karten, eine nach der anderen.</p>
      </div>
      <button type="button" className="cta pulse">
        Lesung beginnen
      </button>
      <p className="hint">Zum Spaß gedacht – mit ein bisschen Tiefe.</p>
    </div>
  );
}

function AudienceScreen({ onChoose }: { onChoose: (a: Audience) => void }) {
  return (
    <div className="screen panel-bottom fade-in">
      <p className="eyebrow">Willkommen im Observatorium</p>
      <h2>Für wen legen wir die Karten?</h2>
      <div className="choice-grid">
        <button type="button" className="choice" onClick={() => onChoose("single")}>
          <span className="choice-title">Nur für mich</span>
          <span className="choice-sub">Eine Person, eine Frage. Die anderen dürfen zuschauen.</span>
        </button>
        <button type="button" className="choice" onClick={() => onChoose("group")}>
          <span className="choice-title">Für uns als Gruppe</span>
          <span className="choice-sub">2 bis 5 Personen. Jede zieht eine Karte, dazu zwei gemeinsame.</span>
        </button>
      </div>
    </div>
  );
}

function SpreadScreen({ onChoose, onBack }: { onChoose: (s: SpreadId) => void; onBack: () => void }) {
  return (
    <div className="screen panel-bottom tall fade-in">
      <h2>Welche Legung ruft dich?</h2>
      <p className="lead small">Jede Legung stellt eine andere Frage an die Karten.</p>
      <div className="spread-list">
        {SINGLE_SPREADS.map((id) => {
          const s = SPREADS[id];
          return (
            <button key={id} type="button" className="spread-card" onClick={() => onChoose(id)}>
              <SpreadSketch spread={id} />
              <span className="spread-text">
                <span className="spread-title">{s.title}</span>
                <span className="spread-desc">{s.description}</span>
                <span className="spread-meta">
                  {s.positions.length} Karten · {s.minutes} · {s.goodFor}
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

function DetailsScreen({
  spread,
  busy,
  onSubmit,
  onBack,
}: {
  spread: SpreadId;
  busy: boolean;
  onSubmit: (theme: string | null, name: string | null, names: string[]) => void;
  onBack: () => void;
}) {
  const def = SPREADS[spread];
  const [theme, setTheme] = useState("");
  const [name, setName] = useState("");
  const [names, setNames] = useState<string[]>(["", ""]);
  const tags = def.group ? GROUP_TAGS : SINGLE_TAGS;
  const filledNames = names.map((n) => n.trim()).filter(Boolean);
  const canSubmit = !def.group || (filledNames.length >= GROUP_MIN && filledNames.length <= GROUP_MAX);

  return (
    <div className="screen panel-bottom tall fade-in">
      <p className="eyebrow">
        {def.title} · {def.group ? `${filledNames.length || 2}+2 Karten` : `${def.positions.length} Karten`}
      </p>
      {def.group ? (
        <>
          <h2>Wer ist dabei?</h2>
          <div className="names">
            {names.map((n, i) => (
              <input
                key={i}
                className="text-input"
                value={n}
                maxLength={NAME_MAX_LEN}
                placeholder={`Vorname ${i + 1}`}
                autoComplete="off"
                onChange={(e) => setNames((arr) => arr.map((x, j) => (j === i ? e.target.value : x)))}
              />
            ))}
            {names.length < GROUP_MAX && (
              <button type="button" className="secondary small" onClick={() => setNames((a) => [...a, ""])}>
                + Person
              </button>
            )}
          </div>
        </>
      ) : (
        <>
          <h2>Was bewegt dich?</h2>
          <input
            className="text-input name-input"
            value={name}
            maxLength={NAME_MAX_LEN}
            onChange={(e) => setName(e.target.value)}
            placeholder="Dein Vorname (optional)"
            autoComplete="off"
          />
        </>
      )}
      <input
        className="text-input"
        value={theme}
        maxLength={THEME_MAX_LEN}
        onChange={(e) => setTheme(e.target.value)}
        placeholder={def.group ? "Eure Frage (optional)" : "Deine Frage oder ein Thema (optional)"}
        autoComplete="off"
        spellCheck={false}
      />
      <div className="tags">
        {tags.map((t) => (
          <button key={t.label} type="button" className={`tag ${theme === t.question ? "on" : ""}`} onClick={() => setTheme(theme === t.question ? "" : t.question)}>
            {t.label}
          </button>
        ))}
      </div>
      <p className="hint left">Namen und Thema werden nach der Lesung sofort vergessen.</p>
      <div className="row">
        <button type="button" className="secondary" onClick={onBack}>
          Zurück
        </button>
        <button
          type="button"
          className="cta"
          disabled={busy || !canSubmit}
          onClick={() => onSubmit(theme.trim() || null, name.trim() || null, filledNames)}
        >
          Weiter
        </button>
      </div>
    </div>
  );
}

function drawLabel(state: State, index: number): string {
  const card = state.session!.cards![index]!;
  if (state.spread === "wir") {
    const who = state.session!.names.find((n) => card.position.startsWith(`${n}:`));
    return who ? `${who}, zieh deine Karte` : "Gemeinsame Karte ziehen";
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
          Das Gesamtbild ansehen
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
          Zurück zum Gesamtbild
        </button>
      </div>
    );
  }
  return (
    <div className="screen panel-bottom reading fade-in">
      {softWarn && <SoftWarn />}
      <div className="reading-scroll">
        <p className="eyebrow">Das Gesamtbild</p>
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
      {secondsLeft !== null && <p className="hint">Das Observatorium ruht wieder in {secondsLeft} s.</p>}
    </div>
  );
}

function SoftWarn() {
  return <div className="softcap">Die Sterne ziehen weiter – gleich ist eure Zeit um.</div>;
}

function ErrorScreen({ onBack }: { onBack: () => void }) {
  return (
    <div className="screen center fade-in">
      <h2>Die Sterne sind kurz verhangen.</h2>
      <p className="lead small">Etwas hat nicht geklappt. Gleich geht es von vorne los.</p>
      <button type="button" className="cta" onClick={onBack}>
        Zurück zum Anfang
      </button>
    </div>
  );
}
