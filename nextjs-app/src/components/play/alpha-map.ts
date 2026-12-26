/**
 * La forme d'un PNG détouré, lue une fois dans une petite grille : elle dit si un
 * point est sur le dessin ou dans le vide (le survol et le clic suivent la découpe,
 * pas le rectangle), et où se trouve son bord (le trait part du dessin).
 */

export type AlphaMap = { w: number; h: number; data: Uint8Array };

const GRID = 72;
/** Alpha (0..255) à partir duquel un point compte comme dessiné. */
const SOLID = 20;

export function readAlpha(img: HTMLImageElement): AlphaMap | null {
  const { naturalWidth: nw, naturalHeight: nh } = img;
  if (!nw || !nh) return null;
  const k = GRID / Math.max(nw, nh);
  const w = Math.max(1, Math.round(nw * k));
  const h = Math.max(1, Math.round(nh * k));
  try {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, w, h);
    const px = ctx.getImageData(0, 0, w, h).data;
    const data = new Uint8Array(w * h);
    for (let i = 0; i < data.length; i++) data[i] = px[i * 4 + 3];
    return { w, h, data };
  } catch {
    return null;
  }
}

/** `u`, `v` : 0..1 depuis le coin haut gauche. Sans carte (vidéo), tout le rectangle compte. */
export function isSolid(map: AlphaMap | null, u: number, v: number): boolean {
  if (u < 0 || u > 1 || v < 0 || v > 1) return false;
  if (!map) return true;
  const x = Math.min(map.w - 1, Math.floor(u * map.w));
  const y = Math.min(map.h - 1, Math.floor(v * map.h));
  return map.data[y * map.w + x] >= SOLID;
}

/**
 * Le point du dessin d'où part le trait : le plus à droite (`right`) ou le plus bas
 * (`bottom`) dans la bande centrale, en 0..1.
 */
export function edgeAnchor(map: AlphaMap | null, side: "right" | "bottom"): { u: number; v: number } {
  const fallback = side === "right" ? { u: 1, v: 0.5 } : { u: 0.5, v: 1 };
  if (!map) return fallback;
  const across = side === "right" ? map.h : map.w;
  const along = side === "right" ? map.w : map.h;
  let best = -1;
  let bestAt = across / 2;
  for (let a = Math.floor(across * 0.3); a < Math.ceil(across * 0.7); a++) {
    for (let l = along - 1; l > best; l--) {
      const i = side === "right" ? a * map.w + l : l * map.w + a;
      if (map.data[i] < 128) continue;
      best = l;
      bestAt = a + 0.5;
      break;
    }
    // À égalité (bord droit bien net), on garde le milieu plutôt que la première ligne.
    if (best >= 0 && a + 0.5 <= across / 2) {
      const i = side === "right" ? a * map.w + best : best * map.w + a;
      if (map.data[i] >= 128) bestAt = a + 0.5;
    }
  }
  if (best < 0) return fallback;
  const l = (best + 0.5) / along;
  return side === "right" ? { u: l, v: bestAt / across } : { u: bestAt / across, v: l };
}
