"use client";

import { useEffect, useRef } from "react";

/**
 * La barre de pixels sous « Build in Progress » (/play en production) : un rectangle de
 * carrés gris, dans la DA de la pastille « play » de la nav, entre une barre de progression
 * et un loader. Les pixels s'allument de gauche à droite, mais pas en ligne : chacun a son
 * seuil, tiré au hasard autour de sa colonne, donc le front avance en dents de scie et
 * change à chaque passage. La progression accélère, cale, repart (jamais linéaire), une
 * vague balaie les pixels allumés pendant qu'elle avance ; une fois pleine, la barre se
 * vide et repart sur un nouveau motif. Le premier motif est tiré au montage : un nouveau
 * à chaque visite.
 *
 * Tout passe par une boucle requestAnimationFrame qui n'écrit l'opacité et l'échelle d'une
 * case que quand elles changent (comme `PanelPixels`). Avec prefers-reduced-motion, la
 * barre reste figée à mi-chemin.
 */

const COLS = 28;
const ROWS = 4;
/** L'écart entre deux pixels (rem), le même que dans la pastille de la nav. */
const GAP = 0.125;
/** Opacité d'une case éteinte : un voile, pour que le rectangle se lise. */
const GHOST = 0.05;

/** Les façons d'ordonner les seuils : de quoi varier le front d'un passage à l'autre. */
type Pattern = "scatter" | "columns" | "diagonal" | "rows";
const PATTERNS: Pattern[] = ["scatter", "columns", "diagonal", "rows"];

type Cycle = {
  /** Seuil de chaque case (0..1) : elle s'allume quand la progression le dépasse. */
  thresholds: Float32Array;
  /** Force de chaque case allumée (opacité). */
  strength: Float32Array;
  /** Durée de remplissage (s) et graines du rythme (accélérations, calages). */
  duration: number;
  phase: number;
  wobble: number;
};

function newCycle(random: () => number): Cycle {
  const pattern = PATTERNS[Math.floor(random() * PATTERNS.length)];
  // Largeur du front (en part de la barre) : étroit = presque une barre, large = un nuage.
  const spread = 0.06 + random() * 0.18;
  const tilt = 0.5 + random() * 1.5;
  const thresholds = new Float32Array(COLS * ROWS);
  const strength = new Float32Array(COLS * ROWS);
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c;
      const x = c / (COLS - 1);
      const y = r / (ROWS - 1);
      let base = x;
      if (pattern === "diagonal") base = x + (y - 0.5) * spread * tilt;
      if (pattern === "rows") base = x + (r % 2 === 0 ? -1 : 1) * spread * 0.5;
      // « columns » : toute la colonne partage presque le même seuil.
      const jitter = pattern === "columns" ? (random() - 0.5) * 0.02 : (random() - 0.5) * spread;
      thresholds[i] = Math.min(1, Math.max(0, base * (1 - spread) + spread / 2 + jitter));
      strength[i] = 0.16 + random() * 0.26;
    }
  }
  return {
    thresholds,
    strength,
    duration: 4.5 + random() * 3,
    phase: random() * Math.PI * 2,
    wobble: 0.6 + random() * 0.8,
  };
}

/** La progression (0..1) au temps t (0..1 de la durée) : jamais linéaire, avec des calages. */
function progressAt(t: number, cycle: Cycle): number {
  const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  // Un à-coup sinusoïdal qui s'éteint aux deux bouts : la barre cale puis rattrape.
  const stall = Math.sin(t * Math.PI * 3 + cycle.phase) * 0.06 * cycle.wobble * Math.sin(t * Math.PI);
  return Math.min(1, Math.max(0, eased + stall));
}

export function BuildProgress() {
  const cellsRef = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    const cells = cellsRef.current;
    const opacity = new Float32Array(COLS * ROWS).fill(-1);
    const scale = new Float32Array(COLS * ROWS).fill(-1);
    const write = (i: number, o: number, s: number) => {
      const el = cells[i];
      if (!el) return;
      if (Math.abs(opacity[i] - o) > 0.004) {
        opacity[i] = o;
        el.style.opacity = o.toFixed(3);
      }
      if (Math.abs(scale[i] - s) > 0.004) {
        scale[i] = s;
        el.style.transform = `scale(${s.toFixed(3)})`;
      }
    };

    let cycle = newCycle(Math.random);

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      for (let i = 0; i < COLS * ROWS; i++) {
        const lit = cycle.thresholds[i] < 0.5;
        write(i, lit ? cycle.strength[i] : GHOST, lit ? 1 : 0.7);
      }
      return;
    }

    // Temps d'un passage : remplissage, pause pleine, vidange, pause vide.
    const HOLD = 0.7;
    const DRAIN = 0.9;
    const REST = 0.35;
    let start = performance.now();
    let frame = 0;

    const tick = (now: number) => {
      const elapsed = (now - start) / 1000;
      const fillEnd = cycle.duration;
      const total = fillEnd + HOLD + DRAIN + REST;
      if (elapsed >= total) {
        cycle = newCycle(Math.random);
        start = now;
        frame = requestAnimationFrame(tick);
        return;
      }
      const p = progressAt(Math.min(1, elapsed / fillEnd), cycle);
      // Vidange : les pixels s'éteignent de gauche à droite eux aussi, dans l'ordre de leur seuil.
      const drain = elapsed > fillEnd + HOLD ? Math.min(1, (elapsed - fillEnd - HOLD) / DRAIN) : 0;

      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const i = r * COLS + c;
          const th = cycle.thresholds[i];
          // Allumage doux sur une petite bande au-delà du seuil, plutôt qu'un saut.
          const on = Math.min(1, Math.max(0, (p - th) / 0.05));
          const off = drain > 0 ? Math.min(1, Math.max(0, (drain * 1.2 - th) / 0.08)) : 0;
          const lit = on * (1 - off);
          // Vague de chargement sur les pixels allumés, qui court plus vite que la progression.
          const wave = 0.5 + 0.5 * Math.sin((c / COLS) * Math.PI * 4 - elapsed * 5 + r * 0.6);
          // Le front scintille : les cases qui viennent de s'allumer sont plus soutenues.
          const edge = on > 0 && on < 1 ? 0.25 : 0;
          const o = GHOST + lit * (cycle.strength[i] * (0.7 + 0.3 * wave) + edge - GHOST);
          write(i, Math.min(1, o), 0.7 + 0.3 * lit);
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div
      role="progressbar"
      aria-label="Build in Progress"
      aria-busy="true"
      className="grid"
      style={{
        gridTemplateColumns: `repeat(${COLS}, var(--da-cell, 0.5rem))`,
        gridTemplateRows: `repeat(${ROWS}, var(--da-cell, 0.5rem))`,
        gap: `${GAP}rem`,
      }}
    >
      {Array.from({ length: COLS * ROWS }, (_, i) => (
        <span
          key={i}
          ref={(el) => {
            cellsRef.current[i] = el;
          }}
          className="da-cell"
          style={{ opacity: GHOST, transform: "scale(0.7)" }}
        />
      ))}
    </div>
  );
}
