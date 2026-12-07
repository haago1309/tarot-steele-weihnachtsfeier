import { useEffect, useState } from "react";

/** Blendet einen Text Satz für Satz ein – entschleunigt das Lesen. */
export function RevealText({ text, stepMs = 1100 }: { text: string; stepMs?: number }) {
  const sentences = text.match(/[^.!?…]+[.!?…]+["“”«»]*\s*|[^.!?…]+$/g) ?? [text];
  const [shown, setShown] = useState(1);
  useEffect(() => {
    setShown(1);
    const t = window.setInterval(() => setShown((n) => (n >= sentences.length ? n : n + 1)), stepMs);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);
  return (
    <p className="detail-text reveal-text">
      {sentences.map((s, i) => (
        <span key={i} className={i < shown ? "sentence in" : "sentence"}>
          {s}
        </span>
      ))}
    </p>
  );
}
