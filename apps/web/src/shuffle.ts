/**
 * Choreografie für ein realistisches Mischen, gemeinsam für 3D und 2D:
 * zweimal Riffeln (abheben, Kanten anheben, Karten abwechselnd fallen lassen,
 * zusammenschieben) und zum Schluss einmal Abheben.
 *
 * Einheiten der Pose: x in Kartenbreiten, h in Kartendicken (Stapelhöhe),
 * yaw = Drehung um die Hochachse, tilt = angehobene Innenkante (Radiant, positiv hebt die rechte Kante).
 */
export const SHUFFLE_MS = 4400;
export const SHUFFLE_CARDS = 16;

export interface ShufflePose {
  x: number;
  h: number;
  yaw: number;
  tilt: number;
}

const N = SHUFFLE_CARDS;
const HALF = N / 2;
const CUT = HALF - 1;

/** Zeitfenster der drei Abschnitte (Anteil an SHUFFLE_MS) */
const SEGMENTS = [
  { kind: "riffle" as const, from: 0, to: 0.37 },
  { kind: "riffle" as const, from: 0.37, to: 0.74 },
  { kind: "cut" as const, from: 0.74, to: 1 },
];

/** Unregelmäßiges Fallmuster (wie echte Daumen: mal eine, mal zwei Karten) */
function rifflePattern(seed: number): Array<"L" | "R"> {
  let s = seed;
  const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
  const out: Array<"L" | "R"> = [];
  let l = HALF;
  let r = HALF;
  let side: "L" | "R" = rnd() < 0.5 ? "L" : "R";
  while (l + r > 0) {
    const clump = rnd() < 0.3 ? 2 : 1;
    for (let c = 0; c < clump; c++) {
      if (side === "L" && l > 0) (out.push("L"), l--);
      else if (side === "R" && r > 0) (out.push("R"), r--);
    }
    side = side === "L" ? "R" : "L";
  }
  return out;
}

/** order → neue order nach dem Riffeln */
function riffleMap(seed: number): number[] {
  const pattern = rifflePattern(seed);
  const map = Array<number>(N);
  let l = 0;
  let r = 0;
  pattern.forEach((side, pos) => {
    if (side === "L") map[l++] = pos;
    else map[HALF + r++] = pos;
  });
  return map;
}

const RIFFLES = [riffleMap(7), riffleMap(23)];
const cutMap = (o: number) => (o >= CUT ? o - CUT : o + (N - CUT));

/** Reihenfolge jeder Karte zu Beginn jedes Abschnitts (Karte k startet bei order k) */
const ORDERS: number[][] = (() => {
  const orders = [Array.from({ length: N }, (_, k) => k)];
  orders.push(orders[0]!.map((o) => RIFFLES[0]![o]!));
  orders.push(orders[1]!.map((o) => RIFFLES[1]![o]!));
  orders.push(orders[2]!.map(cutMap));
  return orders;
})();

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const span = (t: number, a: number, b: number) => ease(clamp01((t - a) / (b - a)));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

const SPLIT_X = 0.62;
const MERGE_X = 0.3;
const YAW = 0.2;
const TILT = 0.32;
const DROP_FROM = 0.27;
const DROP_TO = 0.72;

const dropAt = (next: number) => DROP_FROM + (DROP_TO - DROP_FROM - 0.04) * (next / N);

function rifflePose(o: number, next: number, t: number, map: number[]): ShufflePose {
  const left = o < HALF;
  const side = left ? -1 : 1;
  const j = left ? o : o - HALF;
  // Karten darunter, die schon gefallen sind, lassen das Paket in der Hand sinken
  let gone = 0;
  for (let b = 0; b < j; b++) {
    const td = dropAt(map[left ? b : HALF + b]!);
    gone += span(t, td, td + 0.04);
  }
  // 1) Abheben: rechte Hälfte wandert hoch und nach rechts, linke nach links
  const split = span(t, 0, 0.16);
  const arc = !left ? Math.sin(split * Math.PI) * 3 : 0;
  let x = side * SPLIT_X * split;
  let h = mix(o, j, split) + arc - gone;
  let yaw = side * -YAW * split;
  // 2) Daumen heben die Innenkanten an
  let tilt = -side * TILT * span(t, 0.16, 0.26);
  // 3) Karten fallen von unten nach oben abwechselnd in die Mitte
  const td = dropAt(next);
  const drop = span(t, td, td + 0.04);
  if (drop > 0) {
    x = mix(x, side * MERGE_X, drop);
    h = mix(h + 1.5, next, drop);
    tilt = mix(tilt, 0, drop);
  }
  // 4) Zusammenschieben und ausrichten
  const push = span(t, 0.76, 0.94);
  if (push > 0) {
    x = mix(x, 0, push);
    yaw = mix(yaw, 0, push);
  }
  return { x, h, yaw, tilt };
}

function cutPose(o: number, next: number, t: number): ShufflePose {
  const top = o >= CUT;
  const away = -0.95;
  let x = 0;
  let h = o;
  if (top) {
    // oberes Paket abheben und links ablegen
    const k = span(t, 0.02, 0.36);
    x = away * k;
    h = mix(o, next, k) + Math.sin(k * Math.PI) * 4;
  } else {
    // unteres Paket obendrauf legen
    const k = span(t, 0.4, 0.72);
    x = away * k;
    h = mix(o, next, k) + Math.sin(k * Math.PI) * 6;
  }
  const back = span(t, 0.76, 0.98);
  x = mix(x, 0, back);
  return { x, h, yaw: Math.sin(span(t, 0.76, 0.98) * Math.PI) * 0.05, tilt: 0 };
}

/** Pose der Karte k (0 = unterste) zum Fortschritt st ∈ [0, 1]. */
export function shufflePose(k: number, st: number): ShufflePose {
  if (st <= 0) return { x: 0, h: k, yaw: 0, tilt: 0 };
  if (st >= 1) return { x: 0, h: ORDERS[3]![k]!, yaw: 0, tilt: 0 };
  const i = SEGMENTS.findIndex((s) => st < s.to);
  const seg = SEGMENTS[i]!;
  const t = (st - seg.from) / (seg.to - seg.from);
  const o = ORDERS[i]![k]!;
  const next = ORDERS[i + 1]![k]!;
  return seg.kind === "riffle" ? rifflePose(o, next, t, RIFFLES[i]!) : cutPose(o, next, t);
}

/** Zeitpunkte (ms ab Start), an denen Karten aufschlagen – für das Riffel-Geräusch. */
export function riffleTicks(): number[] {
  const ticks: number[] = [];
  SEGMENTS.forEach((seg, i) => {
    if (seg.kind !== "riffle") return;
    for (let next = 0; next < N; next++) {
      const td = dropAt(next) + 0.03;
      ticks.push((seg.from + td * (seg.to - seg.from)) * SHUFFLE_MS);
    }
    ticks.push((seg.from + 0.9 * (seg.to - seg.from)) * SHUFFLE_MS);
  });
  ticks.push((SEGMENTS[2]!.from + 0.34 * (SEGMENTS[2]!.to - SEGMENTS[2]!.from)) * SHUFFLE_MS);
  ticks.push((SEGMENTS[2]!.from + 0.7 * (SEGMENTS[2]!.to - SEGMENTS[2]!.from)) * SHUFFLE_MS);
  return ticks;
}
