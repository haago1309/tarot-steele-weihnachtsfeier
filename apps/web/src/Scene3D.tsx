import { Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html, PerformanceMonitor, Sparkles, Stars, useTexture } from "@react-three/drei";
import * as THREE from "three";
import { FLIGHT_MS, FLIP_MS, cardUrl, type CardVisual, type StageProps } from "./cardLayout.ts";
import { CARD_RATIO, fitLayout } from "./layout.ts";
import { SHUFFLE_CARDS, SHUFFLE_MS, shufflePose } from "./shuffle.ts";

const DECK_POS = new THREE.Vector3(0, -1.05, 0.9);
const DECK_CARD_W = 0.62;
const DECK_THICK = 0.008;
const LOOK_AT = new THREE.Vector3(0, 0.15, 0);
/** Fläche für das Lege-Muster (Weltkoordinaten) */
const AREA = { w: 2.9, h: 2.25, cy: 1.02 };
// In der Cloud-Vorschau (Demo) kein FPS-Fallback: Dort bremst der Vorschau-Rahmen die Bildrate, nicht die Steele.
const FALLBACK_OFF = new URLSearchParams(location.search).get("fallback") === "off" || import.meta.env.VITE_DEMO === "1";

export function Scene3D(props: StageProps & { onDecline: () => void }) {
  return (
    <Canvas
      className="stage3d"
      dpr={[1, 1.5]}
      frameloop={props.paused ? "demand" : "always"}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      camera={{ fov: 50, position: [0, 0.9, 6], near: 0.1, far: 120 }}
    >
      {/* FPS-Wächter: dauerhaft unter ~30 fps → automatischer 2D-Fallback. ?fallback=off schaltet ihn ab. */}
      {!FALLBACK_OFF && <PerformanceMonitor bounds={() => [30, 55]} flipflops={2} onFallback={props.onDecline} />}
      <color attach="background" args={["#0e0806"]} />
      <fog attach="fog" args={["#0e0806", 9, 30]} />
      <CameraRig withPanel={props.withPanel} />
      <Observatory />
      <Suspense fallback={null}>
        {props.deckVisible && <Deck active={props.deckActive} shuffleAt={props.shuffleAt} onTap={props.onDeckTap} />}
        <Cards {...props} />
      </Suspense>
    </Canvas>
  );
}

/** Querformat ab diesem Seitenverhältnis: Bedienfeld rechts (wie in styles.css) */
const SIDE_ASPECT = 1.1;

function sidePanelPx(width: number) {
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  return Math.min(width * 0.38, rem * 30);
}

function CameraRig({ withPanel }: { withPanel: boolean }) {
  const { camera, size } = useThree();
  const target = useMemo(() => new THREE.Vector3(), []);
  const shift = useRef(0);
  const panelPx = useMemo(() => sidePanelPx(size.width), [size.width, size.height]);
  useFrame(({ clock }) => {
    const pcam = camera as THREE.PerspectiveCamera;
    const landscape = size.width / size.height >= SIDE_ASPECT;
    // Im Querformat belegt das Bedienfeld rechts eine Spalte: Bild per View-Offset nach links schieben
    const side = landscape && withPanel ? panelPx : 0;
    shift.current += (side / 2 - shift.current) * 0.06;
    if (Math.abs(shift.current) < 0.5 && side === 0) {
      shift.current = 0;
      if (pcam.view) pcam.clearViewOffset();
    } else {
      pcam.setViewOffset(size.width, size.height, shift.current, 0, size.width, size.height);
    }
    const freeW = size.width - shift.current * 2;
    const aspect = freeW / size.height;
    const halfFov = THREE.MathUtils.degToRad(pcam.fov / 2);
    const minDist = 5.4;
    const dist = Math.max(minDist, (AREA.w + 0.3) / 2 / (Math.tan(halfFov) * aspect));
    const t = clock.elapsedTime;
    target.set(Math.sin(t * 0.13) * 0.12, 0.9 + Math.sin(t * 0.21) * 0.05, dist);
    camera.position.lerp(target, 0.04);
    camera.lookAt(LOOK_AT);
  });
  return null;
}

function Observatory() {
  const crystals = useMemo(
    () =>
      Array.from({ length: 14 }, (_, i) => {
        const a = (i / 14) * Math.PI * 2;
        const r = 4.5 + (i % 3) * 1.2;
        return {
          pos: [Math.cos(a) * r, -1.6 + (i % 4) * 0.25, Math.sin(a) * r - 3] as [number, number, number],
          scale: 0.35 + ((i * 37) % 10) / 14,
          rot: i * 1.7,
        };
      }),
    [],
  );
  const group = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (group.current) group.current.rotation.y += dt * 0.02;
  });

  return (
    <>
      <ambientLight intensity={0.32} color="#ffcf9a" />
      <directionalLight position={[-4, 8, 3]} intensity={1.1} color="#ffd9a8" />
      <pointLight position={[0, 0.6, 2.8]} intensity={4} distance={8} color="#ff9a4a" />
      <pointLight position={[0, -0.6, 1.2]} intensity={3} distance={4} color="#ffd27a" />

      <Stars radius={60} depth={30} count={1200} factor={2.5} saturation={0} fade speed={0.3} />
      {/* Sanftes Schneeglitzern */}
      <Sparkles count={70} scale={[7, 6, 4]} position={[0, 1, 0]} size={2} speed={0.18} color="#fff1d6" opacity={0.7} />

      <group position={[0, -1.6, -3]}>
        {[0, 1, 2, 3, 4].map((i) => (
          <mesh key={i} rotation={[0, (i / 5) * Math.PI, 0]}>
            <torusGeometry args={[9, 0.05, 8, 96, Math.PI]} />
            <meshStandardMaterial color="#6b4a22" emissive="#3a1a08" emissiveIntensity={0.5} metalness={0.7} roughness={0.4} />
          </mesh>
        ))}
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <torusGeometry args={[9, 0.08, 8, 128]} />
          <meshStandardMaterial color="#6b4a22" emissive="#3a1a08" emissiveIntensity={0.5} />
        </mesh>
      </group>

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.62, -2]}>
        <circleGeometry args={[14, 64]} />
        <meshStandardMaterial color="#1c0b0c" roughness={0.95} />
      </mesh>

      <group position={[0, -1.6, 0.7]}>
        <mesh position={[0, 0.25, 0]}>
          <cylinderGeometry args={[1.5, 1.6, 0.2, 48]} />
          <meshStandardMaterial color="#4a1420" roughness={0.9} metalness={0.05} />
        </mesh>
        <mesh position={[0, 0.36, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.25, 1.32, 64]} />
          <meshBasicMaterial color="#b89a5a" transparent opacity={0.7} />
        </mesh>
      </group>

      {/* Kerzen im Kreis statt Kristallen */}
      <group ref={group}>
        {crystals.map((c, i) => (
          <group key={i} position={c.pos} scale={c.scale}>
            <mesh position={[0, 0.6, 0]}>
              <cylinderGeometry args={[0.18, 0.2, 1.2, 16]} />
              <meshStandardMaterial color="#efe3c8" roughness={0.8} />
            </mesh>
            <mesh position={[0, 1.32, 0]} scale={[1, 1.8, 1]}>
              <sphereGeometry args={[0.09, 12, 12]} />
              <meshBasicMaterial color="#ffc46b" />
            </mesh>
          </group>
        ))}
      </group>
    </>
  );
}

let backTexture: THREE.CanvasTexture | null = null;
function getBackTexture() {
  if (backTexture) return backTexture;
  const c = document.createElement("canvas");
  c.width = 300;
  c.height = 527;
  const g = c.getContext("2d")!;
  const grad = g.createLinearGradient(0, 0, 300, 527);
  grad.addColorStop(0, "#1a1745");
  grad.addColorStop(1, "#0a0b22");
  g.fillStyle = grad;
  g.fillRect(0, 0, 300, 527);
  g.strokeStyle = "#c9a85c";
  g.lineWidth = 6;
  g.strokeRect(12, 12, 276, 503);
  g.lineWidth = 1.5;
  g.strokeRect(24, 24, 252, 479);
  g.translate(150, 263);
  g.fillStyle = "#c9a85c";
  for (let k = 0; k < 2; k++) {
    g.beginPath();
    for (let i = 0; i < 16; i++) {
      const r = i % 2 === 0 ? 70 - k * 30 : 22 - k * 8;
      const a = (i / 16) * Math.PI * 2 + k * 0.2;
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.closePath();
    if (k === 0) g.stroke();
    else g.fill();
  }
  g.beginPath();
  g.arc(0, 0, 100, 0, Math.PI * 2);
  g.stroke();
  backTexture = new THREE.CanvasTexture(c);
  backTexture.colorSpace = THREE.SRGBColorSpace;
  return backTexture;
}

function CardMesh({ front, w }: { front?: THREE.Texture; w: number }) {
  const back = getBackTexture();
  const h = w * CARD_RATIO;
  return (
    <group>
      <mesh>
        <planeGeometry args={[w, h]} />
        {/* Vorderseite unbeleuchtet: echte Farben der Karte, kein Ausbleichen durch Lichter */}
        <meshBasicMaterial map={front ?? back} toneMapped={false} />
      </mesh>
      <mesh rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial map={back} roughness={0.55} />
      </mesh>
    </group>
  );
}

/** Karte im Stapel mit sichtbarer Kante, damit das Riffeln als Papier lesbar wird. */
function DeckCard() {
  const back = getBackTexture();
  const mats = useMemo(() => {
    const edge = new THREE.MeshStandardMaterial({ color: "#e9e0c6", roughness: 0.8 });
    const face = new THREE.MeshStandardMaterial({ map: back, roughness: 0.55 });
    return [edge, edge, face, face, edge, edge];
  }, [back]);
  return (
    <mesh material={mats}>
      <boxGeometry args={[DECK_CARD_W, DECK_THICK * 0.85, DECK_CARD_W * CARD_RATIO]} />
    </mesh>
  );
}

function Deck({ active, shuffleAt, onTap }: { active: boolean; shuffleAt: number | null; onTap: () => void }) {
  const ref = useRef<THREE.Group>(null);
  const layers = useRef<Array<THREE.Group | null>>([]);
  const glow = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (ref.current) ref.current.position.y = DECK_POS.y + Math.sin(t * 1.2) * 0.02;
    if (glow.current) glow.current.opacity = active ? 0.35 + Math.sin(t * 3) * 0.2 : 0;
    // Mischen: Riffeln, Riffeln, Abheben (Choreografie in shuffle.ts)
    const st = shuffleAt === null ? 1 : (performance.now() - shuffleAt) / SHUFFLE_MS;
    layers.current.forEach((g, i) => {
      if (!g) return;
      const p = shufflePose(i, st < 1 ? st : 1);
      g.position.set(p.x * DECK_CARD_W, p.h * DECK_THICK + Math.abs(Math.sin(p.tilt)) * DECK_CARD_W * 0.45, 0);
      g.rotation.set(0, p.yaw, p.tilt, "YZX");
    });
  });
  return (
    <group
      ref={ref}
      position={DECK_POS}
      onClick={(e) => {
        e.stopPropagation();
        onTap();
      }}
    >
      <mesh position={[0, -0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.75, 48]} />
        <meshBasicMaterial ref={glow} color="#ffd27a" transparent opacity={0} depthWrite={false} />
      </mesh>
      {Array.from({ length: SHUFFLE_CARDS }, (_, i) => (
        <group key={i} ref={(g) => void (layers.current[i] = g)} position={[0, i * DECK_THICK, 0]}>
          <DeckCard />
        </group>
      ))}
    </group>
  );
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function Cards(props: StageProps) {
  const drawn = props.visuals.filter((v) => v.drawnAt !== null);
  const textures = useTexture(props.visuals.map((v) => cardUrl(v.card.image)));
  useEffect(() => {
    textures.forEach((t) => (t.colorSpace = THREE.SRGBColorSpace));
  }, [textures]);
  const layout = useMemo(() => fitLayout(props.visuals.map((v) => v.card), AREA.w, AREA.h), [props.visuals]);
  if (!drawn.length) return null;
  return (
    <>
      {props.visuals.map((v, i) =>
        v.drawnAt === null ? null : (
          <FlyingCard
            key={v.card.id}
            visual={v}
            texture={textures[i]!}
            w={layout.cardW}
            target={new THREE.Vector3(layout.slots[i]!.cx, AREA.cy - layout.slots[i]!.cy, i * 0.004)}
            rotated={layout.slots[i]!.rotated}
            focused={props.focus === i}
            dimmed={props.focus !== null && props.focus !== i && v.openedAt !== null}
            onTap={() => props.onCardTap(i)}
            onFlip={props.onFlip}
          />
        ),
      )}
    </>
  );
}

function FlyingCard({
  visual,
  texture,
  w,
  target,
  rotated,
  focused,
  dimmed,
  onTap,
  onFlip,
}: {
  visual: CardVisual;
  texture: THREE.Texture;
  w: number;
  target: THREE.Vector3;
  rotated: boolean;
  focused: boolean;
  dimmed: boolean;
  onTap: () => void;
  onFlip: () => void;
}) {
  const ref = useRef<THREE.Group>(null);
  const flipped = useRef(false);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  const scaleFrom = DECK_CARD_W / w;

  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g || visual.drawnAt === null) return;
    const now = performance.now();
    const t = THREE.MathUtils.clamp((now - visual.drawnAt) / FLIGHT_MS, 0, 1);
    const e = ease(t);
    tmp.lerpVectors(DECK_POS, target, e);
    tmp.y += Math.sin(e * Math.PI) * 0.7;
    tmp.z += Math.sin(e * Math.PI) * 0.8 + (focused ? 0.25 : 0);
    const hover = t >= 1 ? Math.sin(clock.elapsedTime * 1.1 + target.x * 3) * 0.015 : 0;
    g.position.set(tmp.x, tmp.y + hover, tmp.z);

    const f = visual.openedAt === null ? 0 : ease(THREE.MathUtils.clamp((now - visual.openedAt) / FLIP_MS, 0, 1));
    if (f > 0.5 && !flipped.current) {
      flipped.current = true;
      onFlip();
    }
    const zRot = (rotated ? Math.PI / 2 : 0) + (visual.card.reversed ? Math.PI * f : 0);
    g.rotation.set((-Math.PI / 2) * (1 - e), Math.PI * (1 - f), zRot * e + (1 - e) * 0.3);
    const s = THREE.MathUtils.lerp(scaleFrom, 1, e) * (focused ? 1.08 : 1);
    g.scale.setScalar(s);
  });

  return (
    <group ref={ref} position={DECK_POS.toArray()}>
      <group
        onClick={(ev) => {
          ev.stopPropagation();
          onTap();
        }}
      >
        <CardMesh front={texture} w={w} />
        <mesh visible={false}>
          <planeGeometry args={[w * 1.15, w * CARD_RATIO * 1.08]} />
          <meshBasicMaterial transparent opacity={0} side={THREE.DoubleSide} />
        </mesh>
      </group>
      {dimmed && (
        <mesh position={[0, 0, 0.01]}>
          <planeGeometry args={[w, w * CARD_RATIO]} />
          <meshBasicMaterial color="#000" transparent opacity={0.45} />
        </mesh>
      )}
      {visual.openedAt === null && visual.drawnAt !== null && performance.now() - visual.drawnAt > FLIGHT_MS && (
        <Html center position={[0, 0, 0.02]} zIndexRange={[5, 0]} wrapperClass="tap-hint3d-wrap" style={{ pointerEvents: "none" }}>
          <div className="tap-hint3d">Tippen</div>
        </Html>
      )}
    </group>
  );
}
