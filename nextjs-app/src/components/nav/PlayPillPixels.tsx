"use client";

import { useEffect, useRef } from "react";
import { daHash } from "@/lib/da";

/**
 * Cinq colonnes et quatre rangées de 0.5rem (écarts compris, 48 × 38 px) : des pixels
 * entiers dans les 52 × 44 px de la pastille.
 */
const COLS = 5;
const ROWS = 4;
/** L'écart entre deux pixels (rem) ; leur côté vient de `--da-cell` (0.5rem par défaut). */
const GAP = 0.125;
/** Arrondi des pixels au hasard : celui de `BuildProgress`. */
const RADIUS = "30%";

const GRID = {
  gridTemplateColumns: `repeat(${COLS}, var(--da-cell, 0.5rem))`,
  gridTemplateRows: `repeat(${ROWS}, var(--da-cell, 0.5rem))`,
  gap: `${GAP}rem`,
} as const;

/** Les quatre coins restent blancs : la forme n'est pas un rectangle et suit l'arrondi. */
const isCorner = (i: number) =>
  (i % COLS === 0 || i % COLS === COLS - 1) && (i < COLS || i >= COLS * (ROWS - 1));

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
function RandomField() {
  const cellsRef = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    const cells = cellsRef.current;
    const opacity = new Float32Array(COLS * ROWS).fill(-1);
    const write = (i: number, o: number, lit: number) => {
      const el = cells[i];
      if (!el || Math.abs(opacity[i] - o) <= 0.003) return;
      opacity[i] = o;
      el.style.opacity = o.toFixed(3);
      el.style.transform = `scale(${(0.7 + 0.3 * lit).toFixed(3)})`;
    };

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      for (let i = 0; i < COLS * ROWS; i++) {
        if (!isCorner(i) && Math.random() < 0.55) write(i, newLife(0).strength, 1);
      }
      return;
    }

    const t0 = performance.now();
    // La moitié des cases s'allume dès l'arrivée, les autres un peu plus tard.
    const lives = Array.from({ length: COLS * ROWS }, () =>
      newLife(Math.random() < 0.5 ? Math.random() * 0.4 : 0.6 + Math.random() * 1.6),
    );
    let frame = 0;
    const tick = (now: number) => {
      const t = (now - t0) / 1000;
      for (let i = 0; i < COLS * ROWS; i++) {
        if (isCorner(i)) continue;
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
  }, []);

  return (
    <span className="absolute inset-0 grid place-content-center" style={GRID}>
      {Array.from({ length: COLS * ROWS }, (_, i) => (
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
function HoverField({ seed }: { seed: number }) {
  return (
    <span className="da-field-hover absolute inset-0 grid place-content-center" style={GRID}>
      {Array.from({ length: COLS * ROWS }, (_, i) => {
        if (isCorner(i) || daHash(i * 7.3 + seed * 31.7) >= HOVER_SHARE) return null;
        const col = i % COLS;
        const a = HOVER_MIN + daHash(i * 5.1 + seed * 3.3) * (HOVER_MAX - HOVER_MIN);
        return (
          <span
            key={i}
            className="da-cell"
            style={{
              gridColumn: col + 1,
              gridRow: Math.floor(i / COLS) + 1,
              ["--x" as string]: col / (COLS - 1),
              ["--a" as string]: Math.round(a * 1000) / 1000,
            }}
          />
        );
      })}
    </span>
  );
}

/**
 * Le fond de la pastille « play », en pixels gris (oré la veut en niveaux de gris) :
 *
 * - /play actif : des pixels au hasard, comme la barre « build in progress » (`RandomField`) ;
 * - survol, sur les autres pages : une vague balaie la pastille de gauche à droite (un nouveau tirage à chaque
 *   survol, grâce au `key`) : des pixels s'allument l'un après l'autre, puis s'éteignent.
 */
export function PlayPillPixels({ active, hoverKey }: { active: boolean; hoverKey: number }) {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden rounded-[14px]"
    >
      {active && <RandomField />}
      {!active && hoverKey > 0 && <HoverField key={hoverKey} seed={hoverKey} />}
    </span>
  );
}
