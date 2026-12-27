// Vignettage d'une story card à fond image, vidéo ou carte : flou et assombri sur
// tout le tour, un peu plus en haut et en bas où se pose le texte blanc, net au
// centre. Le flou monte en deux couches, la plus forte au bord.
const BLUR_LAYERS = [
  { blur: "3px", start: 50, end: 82 },
  { blur: "8.5px", start: 66, end: 97 },
];

export function StoryVignette() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      {BLUR_LAYERS.map(({ blur, start, end }) => {
        const mask = `radial-gradient(ellipse 55.5% 50% at center, transparent ${start}%, rgb(0 0 0 / 0.5) ${(start + end) / 2}%, #000 ${end}%)`;
        const filter = `blur(${blur})`;
        return (
          <div
            key={blur}
            className="absolute inset-0"
            style={{
              backdropFilter: filter,
              WebkitBackdropFilter: filter,
              maskImage: mask,
              WebkitMaskImage: mask,
            }}
          />
        );
      })}
      <div className="absolute inset-0 bg-[radial-gradient(farthest-corner,transparent_45%,rgb(0_0_0/0.6))]" />
      <div className="absolute inset-x-0 top-0 h-1/4 bg-gradient-to-b from-black/45 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/70 to-transparent" />
    </div>
  );
}
