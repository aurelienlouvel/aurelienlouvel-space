import type { Ref } from "react";

// Vignettage d'une story card à fond image, vidéo ou carte : flou et assombri sur
// tout le tour, un peu plus en haut et en bas où se pose le texte blanc, net au
// centre. Le flou monte en deux couches, la plus forte au bord.
const BLUR_LAYERS = [
  { blur: 3, start: 50, end: 82 },
  { blur: 8.5, start: 66, end: 97 },
];

// Débord des copies floutées, pour que le flou ne s'éclaircisse pas au bord.
const BLEED = 24;

/** L'assombrissement seul, à poser sur le fond. */
export function StoryVignette() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <div className="absolute inset-0 bg-[radial-gradient(farthest-corner,transparent_45%,rgb(0_0_0/0.6))]" />
      <div className="absolute inset-x-0 top-0 h-1/4 bg-gradient-to-b from-black/45 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/70 to-transparent" />
    </div>
  );
}

/**
 * Le flou du tour : des copies du fond, floutées puis masquées, à remplir avec
 * `drawVignetteBlur`. Pas de `backdrop-filter` : Chrome y ignore le masque dans la
 * pile de stories, et toute la carte devient floue.
 */
export function StoryVignetteBlur({ ref }: { ref: Ref<HTMLDivElement> }) {
  return (
    <div ref={ref} aria-hidden className="pointer-events-none absolute inset-0">
      {BLUR_LAYERS.map(({ blur, start, end }) => {
        const mask = `radial-gradient(ellipse 55.5% 50% at center, transparent ${start}%, rgb(0 0 0 / 0.5) ${(start + end) / 2}%, #000 ${end}%)`;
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

/** Copie `source` dans les couches de `StoryVignetteBlur`. */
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
