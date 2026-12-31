/**
 * La forme d'un PNG détouré, lue une fois dans une petite grille : elle dit si un
 * point est sur le dessin ou dans le vide (le survol et le clic suivent la découpe,
 * pas le rectangle).
 */

export type AlphaMap = { w: number; h: number; data: Uint8Array };

const GRID = 72;
/** Alpha (0..255) à partir duquel un point compte comme dessiné. */
const SOLID = 20;

/** `screen` : l'écran percé d'un cadre, que son média remplit (en parts de l'image). */
export function readAlpha(
  img: HTMLImageElement,
  screen?: { x: number; y: number; w: number; h: number },
): AlphaMap | null {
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
    if (screen) ctx.fillRect(screen.x * w, screen.y * h, screen.w * w, screen.h * h);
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
