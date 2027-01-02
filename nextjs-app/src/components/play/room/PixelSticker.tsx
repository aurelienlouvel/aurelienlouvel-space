import type { StickerId } from "@/lib/play-room/protocol";

/**
 * Les stickers à coller sur /play, dessinés en pixels comme le reste de la DA : une lettre par
 * pixel, un point pour le vide. Le liseré blanc et l'ombre en font des autocollants.
 */
const INK: Record<string, string> = {
  k: "#18181b",
  w: "#ffffff",
  b: "#33c8ff",
  c: "#b5ecff",
  p: "#f6339a",
  q: "#fda5d5",
  g: "#00bc7d",
  y: "#ffd230",
  o: "#fe9a00",
  v: "#a684ff",
  l: "#ddd6ff",
};

/** Côté d'un dessin, en pixels. */
const SIZE = 9;
/** Largeur du liseré blanc autour du dessin. */
const EDGE = 0.7;

const ART: Record<StickerId, string> = {
  heart: `
    .pp...pp.
    pqqp.pppp
    pqppppppp
    ppppppppp
    ppppppppp
    .ppppppp.
    ..ppppp..
    ...ppp...
    ....p....`,
  smile: `
    ..yyyyy..
    .yyyyyyy.
    yyyyyyyyy
    yyykykyyy
    yyykykyyy
    yyyyyyyyy
    yykyyykyy
    .yykkkyy.
    ..yyyyy..`,
  star: `
    ....b....
    ....b....
    ...bcb...
    ..bcccb..
    bbcccccbb
    ..bcccb..
    ...bcb...
    ....b....
    ....b....`,
  flower: `
    ...vvv...
    .vvvvvvv.
    .vvyyyvv.
    ..vyyyv..
    .vvyyyvv.
    .vvvvvvv.
    ...vvv...
    ....g.gg.
    ....ggg..`,
  bolt: `
    ....ooo..
    ...ooo...
    ..ooo....
    .ooooooo.
    ....ooo..
    ...ooo...
    ..ooo....
    ..oo.....
    ..o......`,
  ghost: `
    ..lllll..
    .lllllll.
    lllllllll
    llklllkll
    llklllkll
    lllllllll
    lllllllll
    lllllllll
    l.ll.ll.l`,
  cherry: `
    ......gg.
    .....ggg.
    ....g.g..
    ...g..g..
    .pp...pp.
    pqpp.pqpp
    pppp.pppp
    pppp.pppp
    .pp...pp.`,
  eyes: `
    .kkk.kkk.
    kwwwkwwwk
    kwwwkwwwk
    kwwwkwwwk
    kkkwkkkwk
    kkkwkkkwk
    kwwwkwwwk
    kwwwkwwwk
    .kkk.kkk.`,
};

const square = (x: number, y: number, side: number) => `M${x} ${y}h${side}v${side}h${-side}z`;

/** Un seul tracé par couleur : des carrés séparés laisseraient voir un fil entre deux pixels, une fois inclinés. */
const PATHS = Object.fromEntries(
  Object.entries(ART).map(([id, art]) => {
    const pixels = art
      .trim()
      .split("\n")
      .flatMap((row, y) => [...row.trim()].map((ink, x) => ({ x, y, ink })))
      .filter(({ ink }) => ink in INK);
    const all = pixels.map(({ x, y }) => square(x, y, 1)).join("");
    const inks = [...new Set(pixels.map((p) => p.ink))].map((ink) => ({
      fill: INK[ink],
      // Un rien plus larges que leur case, pour se chevaucher.
      d: pixels.filter((p) => p.ink === ink).map(({ x, y }) => square(x - 0.02, y - 0.02, 1.04)).join(""),
    }));
    return [id, { all, inks }];
  }),
) as Record<StickerId, { all: string; inks: { fill: string; d: string }[] }>;

export function PixelSticker({ id, className }: { id: StickerId; className?: string }) {
  const box = SIZE + EDGE * 2;
  const { all, inks } = PATHS[id];
  return (
    <svg aria-hidden="true" viewBox={`${-EDGE} ${-EDGE} ${box} ${box}`} className={className}>
      <path d={all} fill="#fff" stroke="#fff" strokeWidth={EDGE * 2} strokeLinejoin="round" />
      {inks.map(({ fill, d }) => (
        <path key={fill} d={d} fill={fill} />
      ))}
    </svg>
  );
}
