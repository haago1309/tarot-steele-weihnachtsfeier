import { load, save } from "./storage.ts";

/**
 * Prozedurales Ambient (kein Audio-File nötig): weicher, langsam atmender Pad-Klang
 * plus gelegentliches Kristall-Glöckchen. Startet erst nach der ersten Berührung (Autoplay-Regeln).
 */
class Ambient {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private chimeTimer: number | null = null;
  muted = load("tarot.muted") === "1";
  private listeners = new Set<(m: boolean) => void>();

  readonly volume = 0.22;

  ensureStarted() {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    try {
      const ctx = new AudioContext();
      this.ctx = ctx;
      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : this.volume;
      master.connect(ctx.destination);
      this.master = master;

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 700;
      filter.Q.value = 0.7;
      filter.connect(master);

      // Langsamer LFO auf den Filter = "Atmen"
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.05;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 280;
      lfo.connect(lfoGain).connect(filter.frequency);
      lfo.start();

      // Akkord: A2, E3, A3, C#4 (leicht verstimmt)
      for (const [f, det, g] of [
        [110, -4, 0.28],
        [164.81, 3, 0.2],
        [220, -2, 0.16],
        [277.18, 5, 0.08],
      ] as const) {
        const o = ctx.createOscillator();
        o.type = "sawtooth";
        o.frequency.value = f;
        o.detune.value = det;
        const gain = ctx.createGain();
        gain.gain.value = g * 0.35;
        o.connect(gain).connect(filter);
        o.start();
      }
      this.scheduleChime();
    } catch {
      this.ctx = null;
    }
  }

  private scheduleChime() {
    const delay = 6000 + Math.random() * 9000;
    this.chimeTimer = window.setTimeout(() => {
      this.chime(0.06);
      this.scheduleChime();
    }, delay);
  }

  /** Kurzer Glockenton, z. B. beim Aufdecken einer Karte. */
  chime(level = 0.12) {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const notes = [880, 1108.73, 1318.51, 1760];
    const f = notes[Math.floor(Math.random() * notes.length)]!;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.value = f;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 3);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + 3.1);
  }

  /** Papiergeräusch beim Riffeln: kurze, gefilterte Rauschimpulse zu den angegebenen Zeitpunkten (ms). */
  riffle(ticksMs: number[], level = 0.5) {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const len = Math.floor(ctx.sampleRate * 0.03);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    const t0 = ctx.currentTime + 0.02;
    for (const ms of ticksMs) {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = 0.8 + Math.random() * 0.5;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 2200 + Math.random() * 1800;
      bp.Q.value = 0.9;
      const g = ctx.createGain();
      g.gain.value = level * (0.6 + Math.random() * 0.4);
      src.connect(bp).connect(g).connect(this.master);
      src.start(t0 + ms / 1000);
    }
  }

  setMuted(m: boolean) {
    this.muted = m;
    save("tarot.muted", m ? "1" : "0");
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(m ? 0 : this.volume, this.ctx.currentTime, 0.3);
    this.listeners.forEach((l) => l(m));
  }

  subscribe(l: (m: boolean) => void) {
    this.listeners.add(l);
    return () => void this.listeners.delete(l);
  }

  dispose() {
    if (this.chimeTimer) clearTimeout(this.chimeTimer);
    void this.ctx?.close();
  }
}

export const ambient = new Ambient();
