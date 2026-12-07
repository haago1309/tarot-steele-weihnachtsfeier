import { useEffect, useRef, useState } from "react";
import { FLIGHT_MS, cardUrl, type CardVisual, type StageProps } from "./cardLayout.ts";
import { fitLayout } from "./layout.ts";
import { SHUFFLE_CARDS, SHUFFLE_MS, shufflePose } from "./shuffle.ts";

/** Leichtgewichtiger Fallback ohne WebGL: CSS-Sternenhimmel, Karten fliegen per CSS-Transition. */
export function Stage2D(props: StageProps) {
  const areaRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 360, h: 300 });
  useEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setSize({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  const layout = fitLayout(props.visuals.map((v) => v.card), size.w * 0.96, size.h * 0.94);

  return (
    <div className="stage2d">
      <div className="sky" />
      <div className="moon" />
      <div className="table2d" />
      {props.deckVisible && (
        <button type="button" className={`deck2d ${props.deckActive ? "active" : ""}`} onClick={props.onDeckTap} aria-label="Kartenstapel">
          <Deck2DLayers shuffleAt={props.shuffleAt} />
        </button>
      )}
      <div className="cardarea2d" ref={areaRef}>
        {props.visuals.map((v, i) =>
          v.drawnAt === null ? null : (
            <Card2D
              key={v.card.id}
              visual={v}
              left={size.w / 2 + layout.slots[i]!.cx}
              top={size.h / 2 + layout.slots[i]!.cy}
              w={layout.cardW}
              rotated={layout.slots[i]!.rotated}
              focused={props.focus === i}
              dimmed={props.focus !== null && props.focus !== i && v.openedAt !== null}
              onTap={() => props.onCardTap(i)}
              onFlip={props.onFlip}
            />
          ),
        )}
      </div>
    </div>
  );
}

/** Stapel aus einzelnen Karten; beim Mischen per rAF nach der gemeinsamen Choreografie bewegt. */
function Deck2DLayers({ shuffleAt }: { shuffleAt: number | null }) {
  const refs = useRef<Array<HTMLSpanElement | null>>([]);
  useEffect(() => {
    const apply = (st: number) =>
      refs.current.forEach((el, k) => {
        if (!el) return;
        const p = shufflePose(k, st);
        const lift = Math.abs(Math.sin(p.tilt));
        el.style.transform = `translate(${p.x * 100}%, ${-p.h * 0.45 - lift * 6}%) rotate(${p.yaw * 57.3}deg) perspective(60em) rotateY(${-p.tilt * 57.3}deg)`;
        el.style.zIndex = String(Math.round(p.h * 10));
      });
    if (shuffleAt === null) return apply(1);
    let raf = 0;
    const tick = () => {
      const st = Math.min(1, (performance.now() - shuffleAt) / SHUFFLE_MS);
      apply(st);
      if (st < 1) raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [shuffleAt]);
  return (
    <>
      {Array.from({ length: SHUFFLE_CARDS }, (_, k) => (
        <span key={k} className="deck2d-layer" ref={(el) => void (refs.current[k] = el)} />
      ))}
    </>
  );
}

function Card2D({
  visual,
  left,
  top,
  w,
  rotated,
  focused,
  dimmed,
  onTap,
  onFlip,
}: {
  visual: CardVisual;
  left: number;
  top: number;
  w: number;
  rotated: boolean;
  focused: boolean;
  dimmed: boolean;
  onTap: () => void;
  onFlip: () => void;
}) {
  // Erst am Stapel rendern, im nächsten Frame an den Platz → CSS-Transition = Flug
  const [placed, setPlaced] = useState(() => visual.drawnAt !== null && performance.now() - visual.drawnAt > FLIGHT_MS);
  useEffect(() => {
    if (placed) return;
    const r = requestAnimationFrame(() => requestAnimationFrame(() => setPlaced(true)));
    return () => cancelAnimationFrame(r);
  }, [placed]);
  const open = visual.openedAt !== null;
  const flippedOnce = useRef(open);
  useEffect(() => {
    if (open && !flippedOnce.current) {
      flippedOnce.current = true;
      const t = window.setTimeout(onFlip, 300);
      return () => clearTimeout(t);
    }
  }, [open, onFlip]);

  const style = placed
    ? { left, top, width: w, transform: `translate(-50%, -50%) rotate(${rotated ? 90 : 0}deg) scale(${focused ? 1.07 : 1})` }
    : { left: "50%", top: "150%", width: w, transform: "translate(-50%, -50%) rotate(-8deg) scale(0.8)" };

  return (
    <button
      type="button"
      className={`card2d ${open ? "open" : ""} ${focused ? "focused" : ""} ${dimmed ? "dimmed" : ""}`}
      style={style}
      onClick={onTap}
      aria-label={open ? `${visual.card.position}: ${visual.card.nameDe}` : `${visual.card.position}: verdeckte Karte, tippen zum Aufdecken`}
    >
      <div className="card2d-inner">
        <div className="card2d-back" />
        <img className={`card2d-front ${visual.card.reversed ? "reversed" : ""}`} src={cardUrl(visual.card.image)} alt="" draggable={false} />
      </div>
      {!open && placed && <span className="tap-hint2d">Tippen</span>}
    </button>
  );
}
