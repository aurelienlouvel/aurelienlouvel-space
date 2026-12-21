"use client";

import { useEffect, useRef } from "react";

/**
 * La barre de pixels sous « Build in Progress » (/play en production), dans la DA de la
 * pastille « play » de la nav : un champ aéré de carrés gris arrondis (une part des cases
 * seulement, très peu opaques, les autres restent blanches), dont la silhouette n'est pas un
 * rectangle et change à chaque passage. Entre une barre de progression et un loader : les
 * pixels s'allument de gauche à droite, chacun à son seuil tiré au hasard, donc le front
 * avance en dents de scie. Le front est vif, la traîne retombe et scintille ; la progression
 * accélère, cale, repart, et une vague balaie les pixels allumés. Une fois pleine, la barre
 * se vide et repart sur un nouveau motif (le premier est tiré au montage : un par visite).
 *
 * Tout passe par une boucle requestAnimationFrame qui n'écrit l'opacité et l'échelle d'une
 * case que quand elles changent (comme `PanelPixels`). Avec prefers-reduced-motion, la
 * barre reste figée à mi-chemin.
 */

const COLS = 18;
const ROWS = 5;
/** Arrondi des pixels : un peu plus que la DA par défaut (16 %). */
const RADIUS = "30%";
/** L'écart entre deux pixels (rem), le même que dans la pastille de la nav. */
const GAP = 0.125;
/** Opacité d'une case éteinte : rien, la case reste blanche (comme dans la pastille). */
const GHOST = 0;

/** Les façons d'ordonner les seuils : de quoi varier le front d'un passage à l'autre. */
type Pattern = "scatter" | "columns" | "diagonal" | "rows";
const PATTERNS: Pattern[] = ["scatter", "columns", "diagonal", "rows"];

type Cycle = {
  /** Seuil de chaque case (0..1) : elle s'allume quand la progression le dépasse. */
  thresholds: Float32Array;
  /** Force de chaque case allumée (opacité) ; 0 = case qui ne s'allume jamais de ce passage. */
  strength: Float32Array;
  /** Graine de scintillement de chaque case (la traîne n'est pas un bloc uniforme). */
  twinkle: Float32Array;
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
  const twinkle = new Float32Array(COLS * ROWS);
  // Part des cases qui portent un pixel de ce passage : jamais toutes, le rectangle reste aéré.
  const share = 0.65 + random() * 0.15;
  // Silhouette du passage : pas un rectangle. Chaque colonne a sa propre hauteur, autour d'un axe
  // qui ondule, plus basse aux deux bouts ; deux ondes aux phases tirées font la forme.
  const phaseA = random() * Math.PI * 2;
  const phaseB = random() * Math.PI * 2;
  const freq = 1 + random() * 1.5;
  const inside = (c: number, r: number) => {
    const x = c / (COLS - 1);
    const taper = Math.sin(Math.PI * (0.08 + x * 0.84));
    const axis = (ROWS - 1) / 2 + Math.sin(x * Math.PI * freq + phaseA) * 0.7;
    const half = 0.6 + taper * (1.3 + 0.6 * Math.sin(x * Math.PI * 2.3 + phaseB));
    return Math.abs(r - axis) <= half;
  };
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
      strength[i] = inside(c, r) && random() < share ? 0.07 + random() * 0.16 : 0;
      twinkle[i] = random() * Math.PI * 2;
    }
  }
  return {
    thresholds,
    strength,
    twinkle,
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
        const lit = cycle.thresholds[i] < 0.5 && cycle.strength[i] > 0;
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
          // Le front est vif, la traîne retombe à un tiers et scintille : pas un bloc plein.
          const behind = Math.max(0, p - th);
          const front = Math.exp(-behind / 0.1);
          const flicker = 0.5 + 0.5 * Math.sin(elapsed * 2.4 + cycle.twinkle[i] * 3);
          const wave = 0.5 + 0.5 * Math.sin((c / COLS) * Math.PI * 4 - elapsed * 5 + r * 0.6);
          const level = 0.3 + 0.7 * front + 0.25 * flicker * (1 - front) + 0.15 * wave * (1 - front);
          const o = GHOST + lit * (cycle.strength[i] * Math.min(1.4, level) - GHOST);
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
          style={{ opacity: GHOST, transform: "scale(0.7)", borderRadius: RADIUS }}
        />
      ))}
    </div>
  );
}
