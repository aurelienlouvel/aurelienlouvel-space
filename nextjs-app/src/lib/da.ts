/**
 * DA « Pixels » — le langage visuel de /play, partagé par toutes les interfaces
 * concernées (loader, navigation, side panel).
 *
 * - Forme : des carrés aux coins à peine adoucis, rien d'autre (`DA_RADIUS` vaut 0.16 ). Ni rectangles de formats variés, ni
 *   dégradé à l'intérieur d'un pixel.
 * - Matière : un aplat net. Une couleur unie par pixel, sans flou, sans verre
 *   translucide, sans bord fondu. Un pixel éteint est blanc.
 * - Gris : la pastille « play » de la nav et le loader n'ont que des pixels très pâles (à
 *   peine opaques), en gris neutre. `--ld-irid` peut rendre au loader les reflets de `daIrid`.
 * - Couleur : dans le panneau de détail, les couleurs viennent de la page ouverte (la
 *   palette de son média) ; le spectre pastel ci-dessous n'y sert que de repli.
 * - Mouvement : des pixels qui s'allument puis redeviennent blancs. Au hasard
 *   dans la pastille de la nav quand /play est ouvert ; une vague la balaie au survol, et
 *   la page entière pendant le chargement ; une
 *   bande holographique traverse les PNG au survol ; dans le coin bas
 *   droit du panneau, le nombre de pixels et leurs couleurs varient lentement, sur
 *   une grille dont les cases ne bougent pas.
 */

/**
 * Rayon des coins d'un pixel, en fraction de son côté (0 = carré net, 0.5 = rond).
 * La même valeur vit dans `globals.css` (`--da-radius`, en pourcentage : 16 %).
 */
export const DA_RADIUS = 0.16;

export const DA_COLORS = {
  sky: "#8fd0ff",
  lilac: "#a99bff",
  rose: "#ff9fd0",
  mint: "#8ff0d8",
  apricot: "#ffd6a0",
  ink: "#4a6cff",
} as const;

/** Le spectre dans l'ordre où le dégradé le parcourt. */
export const DA_SPECTRUM = [
  DA_COLORS.sky,
  DA_COLORS.lilac,
  DA_COLORS.rose,
  DA_COLORS.apricot,
  DA_COLORS.mint,
] as const;

/** Bruit déterministe 0..1 (entier : identique sur le serveur et le navigateur). */
export function daHash(n: number): number {
  let h = Math.imul(Math.floor(n * 1000) ^ 0x9e3779b9, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

type RGB3 = [number, number, number];

function hexToRgb(hex: string): RGB3 {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const SPECTRUM_RGB: RGB3[] = DA_SPECTRUM.map(hexToRgb);

/** Un point (0..1) du spectre pastel, interpolé, en composantes 0..255 entières. */
export function daSpectrumRgb(t: number): RGB3 {
  const u = Math.min(1, Math.max(0, t)) * (SPECTRUM_RGB.length - 1);
  const i = Math.min(SPECTRUM_RGB.length - 2, Math.floor(u));
  const f = u - i;
  const a = SPECTRUM_RGB[i];
  const b = SPECTRUM_RGB[i + 1];
  return [
    Math.round(a[0] + (b[0] - a[0]) * f),
    Math.round(a[1] + (b[1] - a[1]) * f),
    Math.round(a[2] + (b[2] - a[2]) * f),
  ];
}

/**
 * Les reflets de la vague de survol des cartes (`.play-holo` dans `globals.css`) : un cosinus
 * pastel par canal, décalés d'un tiers de tour. `phase` en tours (de période 1) : la
 * pastille, le loader et le panneau le parcourent avec leurs propres phases, sans en
 * dériver d'une autre palette.
 */
export function daIridRgb(phase: number): RGB3 {
  const channel = (offset: number) =>
    Math.round(255 * (0.62 + 0.38 * Math.cos(2 * Math.PI * (phase + offset))));
  return [channel(0), channel(0.33), channel(0.67)];
}

/** Le reflet irisé à `phase`, en `rgb()` CSS. */
export function daIrid(phase: number): string {
  const [r, g, b] = daIridRgb(phase);
  return `rgb(${r} ${g} ${b})`;
}
