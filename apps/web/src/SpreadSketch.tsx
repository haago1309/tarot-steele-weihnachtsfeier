import { positionsFor, type SpreadId } from "@tarot/shared";
import { fitLayout } from "./layout.ts";

/** Kleine Skizze, wie die Karten einer Legung liegen. */
export function SpreadSketch({ spread, people = 0 }: { spread: SpreadId; people?: number }) {
  const W = 64;
  const H = 64;
  const layout = fitLayout(positionsFor(spread, people), W - 6, H - 6);
  return (
    <svg className="sketch" viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden>
      {layout.slots.map((s, i) => (
        <rect
          key={i}
          x={W / 2 + s.cx - layout.cardW / 2}
          y={H / 2 + s.cy - layout.cardH / 2}
          width={layout.cardW}
          height={layout.cardH}
          rx={1.5}
          transform={s.rotated ? `rotate(90 ${W / 2 + s.cx} ${H / 2 + s.cy})` : undefined}
        />
      ))}
    </svg>
  );
}
