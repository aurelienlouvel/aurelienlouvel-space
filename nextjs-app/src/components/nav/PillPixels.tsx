"use client";

import { useEffect, useRef, useState } from "react";
import { daHash } from "@/lib/da";
import { cn } from "@/lib/utils";

/** Quatre rangées de 0.5rem (écarts compris, 38 px) dans la hauteur d'une pastille. */
const ROWS = 4;
/** Colonnes avant la mesure de la pastille : celles de « play ». */
const DEFAULT_COLS = 5;
/** L'écart entre deux pixels (rem) ; leur côté vient de `--da-cell` (0.5rem par défaut). */
const GAP = 0.125;
/** Arrondi des pixels au hasard : celui de `BuildProgress`. */
const RADIUS = "30%";

const grid = (cols: number) => ({
  gridTemplateColumns: `repeat(${cols}, var(--da-cell, 0.5rem))`,
  gridTemplateRows: `repeat(${ROWS}, var(--da-cell, 0.5rem))`,
  gap: `${GAP}rem`,
});

/** Les quatre coins restent blancs : la forme n'est pas un rectangle et suit l'arrondi. */
const isCorner = (i: number, cols: number) =>
  (i % cols === 0 || i % cols === cols - 1) && (i < cols || i >= cols * (ROWS - 1));

/** Une vie de pixel, en secondes : allumage, tenue, extinction, puis repos avant la suivante. */
type Life = { start: number; hold: number; rest: number; strength: number; twinkle: number };
const FADE_IN = 0.3;
const FADE_OUT = 0.6;

const newLife = (start: number): Life => ({
  start,
  hold: 0.5 + Math.random() * 1.6,
  rest: 0.2 + Math.random() * 1.8,
  // Les mêmes forces que `BuildProgress` : de 7 à 23 % d'opacité.
  strength: 0.07 + Math.random() * 0.16,
  twinkle: Math.random() * Math.PI * 2,
});

const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

/**
 * Des pixels gris qui s'allument au hasard, tiennent en scintillant puis s'éteignent, chacun à
 * son rythme : la matière de `BuildProgress` (la barre de /play en production), sans la
 * progression. Une boucle requestAnimationFrame écrit l'opacité et l'échelle d'une case
 * seulement quand elles changent. Avec prefers-reduced-motion, un tirage figé.
 */
function RandomField({ cols }: { cols: number }) {
  const cellsRef = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    const cells = cellsRef.current;
    const opacity = new Float32Array(cols * ROWS).fill(-1);
    const write = (i: number, o: number, lit: number) => {
      const el = cells[i];
      if (!el || Math.abs(opacity[i] - o) <= 0.003) return;
      opacity[i] = o;
      el.style.opacity = o.toFixed(3);
      el.style.transform = `scale(${(0.7 + 0.3 * lit).toFixed(3)})`;
    };

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      for (let i = 0; i < cols * ROWS; i++) {
        if (!isCorner(i, cols) && Math.random() < 0.55) write(i, newLife(0).strength, 1);
      }
      return;
    }

    const t0 = performance.now();
    // La moitié des cases s'allume dès l'arrivée, les autres un peu plus tard.
    const lives = Array.from({ length: cols * ROWS }, () =>
      newLife(Math.random() < 0.5 ? Math.random() * 0.4 : 0.6 + Math.random() * 1.6),
    );
    let frame = 0;
    const tick = (now: number) => {
      const t = (now - t0) / 1000;
      for (let i = 0; i < cols * ROWS; i++) {
        if (isCorner(i, cols)) continue;
        let life = lives[i];
        const end = FADE_IN + life.hold + FADE_OUT;
        // Vie finie (ou onglet resté en arrière-plan) : un nouveau tirage repart de maintenant.
        if (t - life.start > end + life.rest) life = lives[i] = newLife(t);
        const age = t - life.start;
        const lit = smooth(age / FADE_IN) * (1 - smooth((age - FADE_IN - life.hold) / FADE_OUT));
        const flicker = 0.5 + 0.5 * Math.sin(t * 2.4 + life.twinkle);
        write(i, lit * life.strength * (0.7 + 0.3 * flicker), lit);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [cols]);

  return (
    <span className="absolute inset-0 grid place-content-center" style={grid(cols)}>
      {Array.from({ length: cols * ROWS }, (_, i) => (
        <span
          key={i}
          ref={(el) => {
            cellsRef.current[i] = el;
          }}
          className="da-cell"
          style={{ opacity: 0, transform: "scale(0.7)", borderRadius: RADIUS }}
        />
      ))}
    </span>
  );
}

/** Part des cases que la vague de survol allume, et bornes de leur opacité. */
const HOVER_SHARE = 0.6;
const HOVER_MIN = 0.065;
const HOVER_MAX = 0.145;

/** Les pixels de la vague de survol : un tirage par survol (`seed`). */
function HoverField({ cols, seed }: { cols: number; seed: number }) {
  return (
    <span className="da-field-hover absolute inset-0 grid place-content-center" style={grid(cols)}>
      {Array.from({ length: cols * ROWS }, (_, i) => {
        if (isCorner(i, cols) || daHash(i * 7.3 + seed * 31.7) >= HOVER_SHARE) return null;
        const col = i % cols;
        const a = HOVER_MIN + daHash(i * 5.1 + seed * 3.3) * (HOVER_MAX - HOVER_MIN);
        return (
          <span
            key={i}
            className="da-cell"
            style={{
              gridColumn: col + 1,
              gridRow: Math.floor(i / cols) + 1,
              ["--x" as string]: col / (cols - 1),
              ["--a" as string]: Math.round(a * 1000) / 1000,
            }}
          />
        );
      })}
    </span>
  );
}

/**
 * Le fond des onglets de la barre d'action, en pixels gris (oré les veut en niveaux de gris) :
 *
 * - onglet actif : des pixels au hasard, comme la barre « build in progress » (`RandomField`) ;
 * - survol des autres : une vague balaie la pastille de gauche à droite (un nouveau tirage à chaque
 *   survol, grâce au `key`) : des pixels s'allument l'un après l'autre, puis s'éteignent.
 *
 * Le nombre de colonnes suit la largeur de la pastille. `--da-pixel` change la couleur de la vague.
 */
export function PillPixels({
  active = false,
  hoverKey,
  className,
}: {
  active?: boolean;
  hoverKey: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [cols, setCols] = useState(DEFAULT_COLS);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      setCols(Math.max(3, Math.floor((el.offsetWidth / rem + GAP) / (0.5 + GAP))));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <span
      ref={ref}
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 overflow-hidden rounded-[14px]",
        className,
      )}
    >
      {active && <RandomField key={cols} cols={cols} />}
      {!active && hoverKey > 0 && <HoverField key={hoverKey} cols={cols} seed={hoverKey} />}
    </span>
  );
}
