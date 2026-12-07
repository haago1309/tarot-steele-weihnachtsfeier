import { randomUUID } from "node:crypto";
import {
  GROUP_MAX,
  GROUP_MIN,
  SPREADS,
  TIMEOUTS,
  cleanName,
  cleanTheme,
  type ConfigureInput,
  type DrawnCard,
  type Interpretation,
  type ReadingInput,
  type ServerPhase,
  type SessionView,
  type SpreadId,
} from "@tarot/shared";

interface Session {
  id: string;
  phase: ServerPhase;
  spread: SpreadId | null;
  theme: string | null;
  name: string | null;
  names: string[];
  cards: DrawnCard[] | null;
  deadline: number;
  softCapAt: number | null;
  interpretation: Promise<Interpretation> | null;
}

export class SessionError extends Error {
  constructor(
    public status: 400 | 404 | 409,
    message: string,
  ) {
    super(message);
  }
}

export interface SessionStoreOptions {
  now?: () => number;
  draw: (spread: SpreadId, names: string[]) => DrawnCard[];
  interpret: (input: ReadingInput) => Promise<Interpretation>;
  onEvent?: (event: string, id: string) => void;
}

/**
 * Hält genau EINE aktive Session im RAM (Session-Lock).
 * Ein neuer Start ersetzt eine alte – so blockiert ein Reload oder Absturz der Steele nie.
 * Alles, was nach idle geht, wird verworfen (kein Thema, keine Namen, keine Deutung bleibt liegen).
 */
export class SessionStore {
  private current: Session | null = null;
  private readonly now: () => number;

  constructor(private readonly opts: SessionStoreOptions) {
    this.now = opts.now ?? Date.now;
  }

  sweep(): void {
    const s = this.current;
    if (!s) return;
    const t = this.now();
    if (s.phase === "reading" && s.softCapAt !== null && t >= s.softCapAt) {
      this.toFinish(s, "softcap");
      return;
    }
    if (t >= s.deadline) this.discard("timeout");
  }

  start(): SessionView {
    this.sweep();
    if (this.current) this.discard("takeover");
    const t = this.now();
    const s: Session = {
      id: randomUUID(),
      phase: "setup",
      spread: null,
      theme: null,
      name: null,
      names: [],
      cards: null,
      deadline: t + TIMEOUTS.setup,
      softCapAt: null,
      interpretation: null,
    };
    this.current = s;
    this.opts.onEvent?.("start", s.id);
    return this.view(s);
  }

  get(id: string): SessionView {
    return this.view(this.require(id));
  }

  /** Legung, Thema und Namen festlegen, Karten ziehen und die Deutung im Hintergrund starten. */
  configure(id: string, input: ConfigureInput): SessionView {
    const s = this.require(id, ["setup"]);
    const spread = SPREADS[input.spread];
    const names = (input.names ?? []).map(cleanName).filter((n): n is string => !!n);
    if (spread.group && (names.length < GROUP_MIN || names.length > GROUP_MAX))
      throw new SessionError(400, `Die Wir-Legung braucht ${GROUP_MIN} bis ${GROUP_MAX} Namen`);

    s.spread = spread.id;
    s.theme = cleanTheme(input.theme);
    s.name = spread.group ? null : cleanName(input.name);
    s.names = spread.group ? names : [];
    s.cards = this.opts.draw(spread.id, s.names);
    s.phase = "reading";
    s.softCapAt = this.now() + spread.softCapMin * 60_000;
    s.deadline = s.softCapAt + TIMEOUTS.finish;

    const input2: ReadingInput = { spread: spread.id, theme: s.theme, name: s.name, names: s.names, cards: s.cards };
    s.interpretation = this.opts.interpret(input2);
    s.interpretation.catch(() => {}); // nie unbehandelt
    return this.view(s);
  }

  /** Genau ein KI-Call pro Session (beim configure gestartet); hier wird nur gewartet. */
  async interpret(id: string): Promise<Interpretation> {
    const s = this.require(id, ["reading", "finish"]);
    if (!s.interpretation) throw new SessionError(409, "Noch keine Karten gezogen");
    const result = await s.interpretation;
    if (this.current !== s) throw new SessionError(404, "Session beendet");
    return result;
  }

  end(id: string, to: "finish" | "idle"): SessionView | null {
    const s = this.require(id);
    if (to === "idle") {
      this.discard("end");
      return null;
    }
    if (s.phase === "setup") throw new SessionError(409, "Finish erst nach dem Zug");
    this.toFinish(s, "end");
    return this.view(s);
  }

  get active(): boolean {
    this.sweep();
    return this.current !== null;
  }

  private toFinish(s: Session, reason: string) {
    if (s.phase !== "finish") {
      s.phase = "finish";
      s.deadline = this.now() + TIMEOUTS.finish;
      this.opts.onEvent?.(`finish:${reason}`, s.id);
    }
  }

  private discard(reason: string) {
    if (this.current) this.opts.onEvent?.(`discard:${reason}`, this.current.id);
    this.current = null;
  }

  private require(id: string, phases?: ServerPhase[]): Session {
    this.sweep();
    const s = this.current;
    if (!s || s.id !== id) throw new SessionError(404, "Session unbekannt oder abgelaufen");
    if (phases && !phases.includes(s.phase)) throw new SessionError(409, `Aktion in Phase ${s.phase} nicht erlaubt`);
    return s;
  }

  private view(s: Session): SessionView {
    return {
      id: s.id,
      phase: s.phase,
      spread: s.spread,
      theme: s.theme,
      name: s.name,
      names: s.names,
      cards: s.cards,
      deadline: s.deadline,
      softCapAt: s.softCapAt,
      serverNow: this.now(),
    };
  }
}
