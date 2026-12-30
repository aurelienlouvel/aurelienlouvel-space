"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/** Côté d'un pixel et écart entre deux (rem). */
const CELL = 0.875;
const GAP = 0.125;
/**
 * Cinq colonnes et quatre rangées (78 × 62 px), plus que les 49 à 58 px × 44 d'une pastille : la
 * grille, centrée, déborde et les pixels du bord sont coupés par le cadre (demande d'oré).
 */
const COLS = 5;
const ROWS = 4;
const COUNT = COLS * ROWS;
/** Bornes de l'opacité d'un pixel au passage du front : oré les veut à peine visibles. */
const MIN = 0.02;
const MAX = 0.055;

const rand = (min: number, max: number) => min + Math.random() * (max - min);
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
};

/** Un passage de gauche à droite, avec son propre motif. */
type Wave = {
  start: number;
  /** Temps que met le front à traverser la pastille (s). */
  duration: number;
  /** Quand la vague suivante part, en part de la traversée : elles se chevauchent. */
  next: number;
  /** Longueur de la traîne, en largeurs de pastille. */
  tail: number;
  phase: number;
  /** Par case : seuil (0..1, sa place dans la traversée), force (0 = éteinte), scintillement. */
  threshold: number[];
  strength: number[];
  twinkle: number[];
};

function newWave(start: number): Wave {
  // Front serré ou en nuage, penché d'un côté ou de l'autre : jamais deux passages pareils.
  const spread = rand(0.12, 0.34);
  const tilt = rand(-0.22, 0.22);
  const share = rand(0.55, 0.8);
  const cells = Array.from({ length: COUNT }, (_, i) => i);
  return {
    start,
    duration: rand(1.7, 2.7),
    next: rand(0.6, 0.95),
    tail: rand(0.22, 0.4),
    phase: rand(0, Math.PI * 2),
    threshold: cells.map((i) => {
      const x = (i % COLS) / (COLS - 1);
      const y = Math.floor(i / COLS) / (ROWS - 1) - 0.5;
      return x + y * tilt + rand(-0.5, 0.5) * spread;
    }),
    strength: cells.map(() => (Math.random() < share ? rand(MIN, MAX) : 0)),
    twinkle: cells.map(() => rand(0, Math.PI * 2)),
  };
}

/** La lumière (0..1) qu'une vague donne à la case `i` au temps `t`. */
function light(wave: Wave, i: number, t: number): number {
  const u = (t - wave.start) / wave.duration;
  // Le front ralentit puis rattrape, comme la barre de /play : jamais linéaire.
  const front = u * 1.3 - 0.2 + 0.05 * Math.sin(u * Math.PI * 3 + wave.phase);
  const behind = front - wave.threshold[i];
  if (behind <= 0) return 0;
  const flicker = 0.75 + 0.25 * Math.sin(t * 2.4 + wave.twinkle[i]);
  return smooth(behind / 0.16) * Math.exp(-Math.max(0, behind - 0.16) / wave.tail) * flicker;
}

/**
 * Le fond des onglets de la barre d'action : la matière de `BuildProgress` (la barre de /play en
 * production) en gris à peine visible, sur l'onglet actif et au survol des autres. La grille ne
 * bouge pas : ce sont des vagues qui la traversent de gauche à droite, sans arrêt. Chaque pixel
 * s'allume et grossit à son seuil tiré au hasard, puis retombe en scintillant ; chaque vague a son
 * motif, sa vitesse et sa traîne.
 *
 * La boucle ne tourne que quand le champ est visible, et n'écrit une case que quand elle change.
 * Avec prefers-reduced-motion, un tirage figé.
 */
export function PillPixels({ visible }: { visible: boolean }) {
  const cellsRef = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    if (!visible) return;
    const cells = cellsRef.current;
    const written = new Array<number>(COUNT).fill(-1);
    const write = (i: number, opacity: number, lit: number) => {
      const el = cells[i];
      if (!el || Math.abs(written[i] - opacity) < 0.0005) return;
      written[i] = opacity;
      el.style.opacity = opacity.toFixed(4);
      el.style.transform = `scale(${(0.7 + 0.3 * smooth(lit * 2)).toFixed(3)})`;
    };

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      newWave(0).strength.forEach((s, i) => write(i, s * 0.7, 1));
      return;
    }

    let waves: Wave[] = [newWave(performance.now() / 1000)];
    let frame = 0;
    const tick = (now: number) => {
      const t = now / 1000;
      const last = waves[waves.length - 1];
      if (t - last.start > last.duration * last.next) {
        // Au plus quatre vagues à la fois ; les plus anciennes sont éteintes depuis longtemps.
        waves = [...waves.slice(-3), newWave(t)];
      }
      for (let i = 0; i < COUNT; i++) {
        let opacity = 0;
        let lit = 0;
        for (const wave of waves) {
          if (!wave.strength[i]) continue;
          const l = light(wave, i, t);
          if (l * wave.strength[i] > opacity) {
            opacity = l * wave.strength[i];
            lit = l;
          }
        }
        write(i, opacity, lit);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [visible]);

  return (
    <span
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 grid place-content-center overflow-hidden rounded-[14px] transition-opacity duration-300 ease-out",
        visible ? "opacity-100" : "opacity-0",
      )}
      style={{
        gridTemplateColumns: `repeat(${COLS}, ${CELL}rem)`,
        gridTemplateRows: `repeat(${ROWS}, ${CELL}rem)`,
        gap: `${GAP}rem`,
      }}
    >
      {Array.from({ length: COUNT }, (_, i) => (
        <span
          key={i}
          ref={(el) => {
            cellsRef.current[i] = el;
          }}
          className="rounded-[30%] bg-zinc-900"
          style={{ opacity: 0, transform: "scale(0.7)" }}
        />
      ))}
    </span>
  );
}
