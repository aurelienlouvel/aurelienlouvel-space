/**
 * Mise en page de /play quand un PNG est ouvert : le PNG à gauche, le side panel à
 * droite (écran large), ou le PNG en haut, le panneau en feuille basse (mobile).
 * Fonctions pures, partagées par le moteur (`play-engine.ts`) et le panneau
 * (`PlayPanel.tsx`) : la caméra connaît sa place avant qu'il soit monté.
 */

export type Box = { x: number; y: number; w: number; h: number };

export type FocusFrame = {
  /** PNG et panneau côte à côte (sinon l'un au-dessus de l'autre). */
  wide: boolean;
  /** Où tient le PNG. */
  media: Box;
  panel: Box;
};

/** Hauteur occupée en bas par la barre de navigation (3rem + 4rem) et un peu d'air. */
const BAR_SPACE = 132;

/** Largeur des fondus sur les bords. */
export function edgeFade(vw: number, vh: number): number {
  return Math.round(Math.min(200, Math.max(40, Math.min(vw, vh) * 0.17)));
}

export function focusFrame(vw: number, vh: number): FocusFrame {
  const wide = vw >= 1024 && vw >= vh;
  if (wide) {
    const w = Math.round(Math.min(672, vw * 0.42));
    const panel = { x: vw - w, y: 96, w, h: vh - 96 };
    const room = { w: panel.x - 96, h: vh - BAR_SPACE - 72 };
    // Un objet en hauteur (iPhone, borne d'arcade) prend plus de place : son écran doit rester lisible.
    const mw = Math.min(room.w, vw * 0.32, vh * 0.56);
    const mh = Math.min(room.h, vh * 0.74);
    return {
      wide,
      panel,
      media: { x: 48 + (room.w - mw) / 2, y: 72 + (room.h - mh) / 2, w: mw, h: mh },
    };
  }
  const top = Math.round(vh * 0.52);
  const panel = { x: 0, y: top, w: vw, h: vh - top };
  const size = Math.min(vw * 0.66, top - 104);
  return { wide, panel, media: { x: (vw - size) / 2, y: (top - size) / 2, w: size, h: Math.max(80, size) } };
}
