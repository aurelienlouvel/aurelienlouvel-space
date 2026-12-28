import type { Ref } from "react";

// Vignettage d'une story card : flou sur tout le tour, net au centre, sans aucun
// assombrissement pour garder les couleurs du fond. Le flou reste léger et monte
// en trois couches qui se chevauchent, pour qu'on ne voie pas où il commence.
const BLUR_LAYERS = [
  { blur: 1, start: 38, end: 80 },
  { blur: 2.25, start: 56, end: 100 },
  { blur: 4, start: 74, end: 120 },
];

/** Masque en ellipse, transparent au centre, avec une montée en douceur (smoothstep). */
function edgeMask(start: number, end: number) {
  const stops = [0, 0.25, 0.5, 0.75, 1].map(
    (t) => `rgb(0 0 0 / ${t * t * (3 - 2 * t)}) ${start + (end - start) * t}%`,
  );
  return `radial-gradient(ellipse 55.5% 50% at center, ${stops.join(", ")})`;
}

// Débord des copies floutées, pour que le flou ne s'éclaircisse pas au bord.
const BLEED = 24;

/**
 * Le flou du tour : des copies du fond, floutées puis masquées, à remplir avec
 * `drawVignetteBlur`. Pas de `backdrop-filter` : Chrome y ignore le masque dans la
 * pile de stories, et toute la carte devient floue.
 */
export function StoryVignette({ ref }: { ref: Ref<HTMLDivElement> }) {
  return (
    <div ref={ref} aria-hidden className="pointer-events-none absolute inset-0">
      {BLUR_LAYERS.map(({ blur, start, end }) => {
        const mask = edgeMask(start, end);
        return (
          <div
            key={blur}
            className="absolute inset-0 overflow-hidden"
            style={{ maskImage: mask, WebkitMaskImage: mask }}
          >
            <canvas
              className="absolute max-w-none"
              style={{ left: -BLEED, top: -BLEED, filter: `blur(${blur}px)` }}
            />
          </div>
        );
      })}
    </div>
  );
}

/** Copie `source` dans les couches de `StoryVignette`. */
export function drawVignetteBlur(layers: HTMLDivElement, source: HTMLCanvasElement) {
  const width = layers.clientWidth;
  const height = layers.clientHeight;
  for (const canvas of layers.querySelectorAll("canvas")) {
    canvas.width = width + BLEED * 2;
    canvas.height = height + BLEED * 2;
    const ctx = canvas.getContext("2d");
    // D'abord étirée sur le débord, puis à sa vraie place.
    ctx?.drawImage(source, 0, 0, canvas.width, canvas.height);
    ctx?.drawImage(source, BLEED, BLEED, width, height);
  }
}
