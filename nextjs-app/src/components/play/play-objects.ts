/**
 * Choix d'oré pour /play (2026-12-31), projet par projet : ce qui n'y est plus montré, et les
 * visuels posés dans un objet (iPhone, timbre, borne d'arcade). Rien n'est changé dans Sanity.
 *
 * Un objet, c'est un cadre détouré (`public/play/frame-*.webp`) percé d'un écran, et un média
 * recadré au format exact de cet écran (`public/play/`), donc bord à bord.
 * Un PNG déposé dans le champ `playImage` du Studio passe avant tout ce fichier.
 */

export type PlayFrame = {
  src: string;
  /** Largeur / hauteur du cadre entier. */
  ratio: number;
  /** L'écran dans le cadre, en parts (0..1) de sa largeur et de sa hauteur. */
  screen: { x: number; y: number; w: number; h: number };
  /** Arrondi des coins de l'écran, en part de la largeur du cadre. */
  radius: number;
};

export type PlayObject = {
  kind: "image" | "video";
  src: string;
  /** Sans cadre : un PNG détouré, posé tel quel. */
  frame?: PlayFrame;
  /** Largeur / hauteur, quand il n'y a pas de cadre pour la donner. */
  ratio?: number;
  /** Taille par rapport au gabarit commun : un objet en hauteur y paraîtrait trop petit. */
  scale: number;
};

/** Le média passe un peu sous le cadre : aucun liseré de fond entre les deux. */
const BLEED = 4;

/** Cadre dessiné sur `w` × `h`, avec l'écran `[x, y, largeur, hauteur]` dans ce repère. */
function frame(
  name: string,
  w: number,
  h: number,
  [sx, sy, sw, sh]: [number, number, number, number],
  radius: number,
): PlayFrame {
  return {
    src: `/play/frame-${name}.webp`,
    ratio: w / h,
    screen: {
      x: (sx - BLEED) / w,
      y: (sy - BLEED) / h,
      w: (sw + 2 * BLEED) / w,
      h: (sh + 2 * BLEED) / h,
    },
    radius: radius / w,
  };
}

const IPHONE = frame("iphone", 824, 1682, [40, 36, 744, 1610], 100);
const STAMP = frame("timbre", 1180, 820, [84, 84, 1012, 613], 0);
const ARCADE_SCREEN: [number, number, number, number] = [170, 372, 660, 412];

/** Retirés de /play : collection en disparition, JPO MMI, ËKO. */
const HIDDEN = new Set([
  "ac53017e-acfb-4928-a935-97a9e84e6872",
  "1fadacb7-0132-491f-b623-dd3f92710a3c",
  "b933409a-3343-4677-b544-b0fc2fc9bde3",
]);

export const isOnPlay = (artifactId: string) => !HIDDEN.has(artifactId);

const OBJECTS: Record<string, PlayObject> = {
  // Strava Redesign
  "1dc7584d-c386-437d-8cf9-19ad66935947": {
    kind: "image",
    src: "/play/strava.webp",
    frame: IPHONE,
    scale: 1.15,
  },
  // UNLOCK! App Redesign
  "fb30ddda-5138-48c2-8936-3e6d9c4b1d7a": {
    kind: "video",
    src: "/play/unlock.mp4",
    frame: IPHONE,
    scale: 1.15,
  },
  // Sourire dérobé
  "47728f2b-48ef-4aa9-9a9c-4bb5dc693ed8": {
    kind: "video",
    src: "/play/sourire-derobe.mp4",
    frame: STAMP,
    scale: 1,
  },
  // Le Grand Crack
  "abdaddc1-5313-4331-9e26-ba27e9c1f1a2": {
    kind: "video",
    src: "/play/le-grand-crack.mp4",
    frame: frame("borne-crack", 1000, 1760, ARCADE_SCREEN, 14),
    scale: 1.15,
  },
  // Période décès
  "bdd61e3c-956d-4304-8ced-c4b97e8f961d": {
    kind: "video",
    src: "/play/periode-deces.mp4",
    frame: frame("borne-deces", 1000, 1760, ARCADE_SCREEN, 14),
    scale: 1.15,
  },
  // Ranking Badges : le PNG d'oré
  "a5bb132d-b216-4bbf-9d8d-5e78b216341f": {
    kind: "image",
    src: "/play/badges.webp",
    ratio: 1689 / 507,
    scale: 1,
  },
};

export const playObject = (artifactId: string): PlayObject | undefined => OBJECTS[artifactId];
