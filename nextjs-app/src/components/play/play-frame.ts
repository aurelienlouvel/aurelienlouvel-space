/**
 * Mise en page de /play quand un PNG est ouvert : le PNG à gauche, la modale à
 * droite (écran large), ou le PNG en haut, la modale en bas (mobile). Fonctions
 * pures, partagées par le moteur (`play-engine.ts`) et la modale (`PlayPanel.tsx`) :
 * la caméra connaît ainsi la place de la modale avant qu'elle soit montée.
 */

export type Box = { x: number; y: number; w: number; h: number };

export type FocusFrame = {
  /** PNG et modale côte à côte (sinon l'un au-dessus de l'autre). */
  wide: boolean;
  /** Où tient le PNG. */
  media: Box;
  /** La zone de la modale : elle y est centrée en hauteur (écran large) ou collée en haut. */
  panel: Box;
};

/** Hauteur occupée en bas par la barre de navigation (3rem + 4rem) et un peu d'air. */
const BAR_SPACE = 132;

/** Largeur des fondus sur les bords : le PNG ouvert reste à l'intérieur. */
export function edgeFade(vw: number, vh: number): number {
  return Math.round(Math.min(200, Math.max(40, Math.min(vw, vh) * 0.17)));
}

export function focusFrame(vw: number, vh: number): FocusFrame {
  const wide = vw >= 1024 && vw >= vh;
  const fade = edgeFade(vw, vh);
  if (wide) {
    const w = Math.min(500, vw * 0.38);
    const right = Math.max(40, vw * 0.06);
    const top = 48;
    const panel = { x: vw - right - w, y: top, w, h: vh - top - BAR_SPACE };
    const x = Math.max(56, fade * 0.7);
    // L'écart entre le PNG et la modale est la place du trait.
    const gap = Math.max(96, vw * 0.1);
    return { wide, panel, media: { x, y: top + 24, w: panel.x - gap - x, h: panel.h - 48 } };
  }
  const h = Math.min(420, vh * 0.4);
  const panel = { x: 12, y: vh - BAR_SPACE + 8 - h, w: vw - 24, h };
  const y = 36;
  // Même chose à la verticale : le trait descend du PNG vers la modale.
  return { wide, panel, media: { x: 36, y, w: vw - 72, h: Math.max(80, panel.y - 48 - y) } };
}
