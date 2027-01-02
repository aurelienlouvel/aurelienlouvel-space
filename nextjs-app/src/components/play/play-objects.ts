/**
 * Choix d'oré pour /play (2026-12-31), projet par projet : ce qui n'y est plus montré, et les
 * visuels posés dans un objet (iPhone, timbre, écran cathodique). Rien n'est changé dans Sanity.
 *
 * Un objet, c'est un cadre détouré (`public/play/frame-*.webp`) percé d'un écran, et un média
 * recadré au format exact de cet écran (`public/play/`), donc bord à bord.
 * Un PNG déposé dans le champ `playImage` du Studio passe avant tout ce fichier.
 */

import type { PlayArtifact } from "@/sanity/queries";
import { SPREAD_LOVE } from "./spread-love";

export type PlayFrame = {
  src: string;
  /** Largeur / hauteur du cadre entier. */
  ratio: number;
  /** L'écran dans le cadre, en parts (0..1) de sa largeur et de sa hauteur. */
  screen: { x: number; y: number; w: number; h: number };
  /** Arrondi des coins de l'écran, en part de la largeur du cadre. */
  radius: number;
};

/** Plusieurs vidéos posées l'une sur l'autre, chacune dans son cadre. */
export type PlayStack = {
  /** Largeur / hauteur de l'ensemble. */
  ratio: number;
  /** Du dessous au dessus. Place du coin haut gauche et largeur en parts (0..1) de l'ensemble ; `rot` en degrés. */
  layers: { src: string; frame: PlayFrame; x: number; y: number; w: number; rot: number }[];
};

export type PlayObject = {
  kind: "image" | "video";
  src: string;
  /** Remplace `src` et `frame` : des vidéos superposées. */
  stack?: PlayStack;
  /** Sans cadre : un visuel posé tel quel, sans contour (PNG détouré, ou capture bord à bord). */
  frame?: PlayFrame;
  /** Largeur / hauteur, quand il n'y a pas de cadre pour la donner. */
  ratio?: number;
  /** Ombre portée qui suit la découpe, comme un autocollant posé là (`.play-sticker[data-shadow]`). */
  shadow?: boolean;
  /** Coins arrondis comme les cartes, pour une capture. */
  rounded?: boolean;
  /** Taille par rapport au gabarit commun : un objet en hauteur y paraîtrait trop petit. */
  scale: number;
  /** Le premier média de la galerie Sanity vaut aussi le coup : il reste dans la galerie du panneau. */
  keepFirst?: boolean;
  /** D'autres visuels du projet, chacun à son format, parcourus depuis le panneau. */
  gallery?: PlayObject[];
  /** D'autres vidéos, parcourues depuis le panneau. `of` : l'artifact dont la barre prend le titre et le lien. */
  extras?: { src: string; frame: PlayFrame; of: string }[];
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
/** Écran cathodique : le tube bombé seul, sans meuble ni boutons. */
const CRT = frame("cathodique", 1088, 708, [36, 36, 1016, 636], 80);

/** Une story de #spreadthatfckinloveinsideus : photo ou vidéo (sans son) en 9:16. */
const story = (kind: PlayObject["kind"], file: string): PlayObject => ({
  kind,
  src: `/play/spread-love-${file}`,
  ratio: 9 / 16,
  rounded: true,
  scale: 1,
});

const CRACK = "abdaddc1-5313-4331-9e26-ba27e9c1f1a2";
const DECES = "bdd61e3c-956d-4304-8ced-c4b97e8f961d";

/** Retirés de /play : collection en disparition, JPO MMI, ËKO, et Période décès (dans « Game Jam Gobelins »). */
const HIDDEN = new Set([
  DECES,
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
    keepFirst: true,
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
  // Game Jam Gobelins : Le Grand Crack et Période décès réunis (cf. `withGameJam`)
  [CRACK]: {
    kind: "video",
    src: "/play/le-grand-crack.mp4",
    stack: {
      ratio: 1.42,
      layers: [
        { src: "/play/periode-deces.mp4", frame: CRT, x: 0.03, y: 0.05, w: 0.63, rot: -6 },
        { src: "/play/le-grand-crack.mp4", frame: CRT, x: 0.34, y: 0.36, w: 0.63, rot: 4 },
      ],
    },
    scale: 1.55,
    extras: [
      { src: "/play/le-grand-crack.mp4", frame: CRT, of: CRACK },
      { src: "/play/le-grand-crack-recettes.mp4", frame: CRT, of: CRACK },
      { src: "/play/le-grand-crack-fatigue.mp4", frame: CRT, of: CRACK },
      { src: "/play/periode-deces.mp4", frame: CRT, of: DECES },
      { src: "/play/periode-deces-telephone.mp4", frame: CRT, of: DECES },
      { src: "/play/periode-deces-collegue.mp4", frame: CRT, of: DECES },
    ],
  },
  // SUBLIME : la vidéo d'origine a de larges marges transparentes, retirées ici
  "25677651-b066-411c-ad8b-c1edd3dd3092": {
    kind: "video",
    src: "/play/sublime.mp4",
    ratio: 698 / 416,
    rounded: true,
    scale: 1,
  },
  // Ranking Badges : le PNG d'oré, sans son ombre d'origine, coupée en rectangle par les bords du fichier
  "a5bb132d-b216-4bbf-9d8d-5e78b216341f": {
    kind: "image",
    src: "/play/badges.webp",
    ratio: 1565 / 425,
    shadow: true,
    scale: 1,
  },
  // #spreadthatfckinloveinsideus : logo, pancarte et chocolat en autocollants superposés
  [SPREAD_LOVE]: {
    kind: "image",
    src: "/play/spread-love.webp",
    ratio: 1400 / 1412,
    shadow: true,
    scale: 1,
    gallery: [
      { kind: "image", src: "/play/spread-love-messages.webp", ratio: 1400 / 1187, shadow: true, scale: 1 },
      ...["pancartes", "rue", "metro", "saladiers", "merci"].map((name) => story("image", `${name}.webp`)),
    ],
  },
};

export const playObject = (artifactId: string): PlayObject | undefined => OBJECTS[artifactId];

/** Réunit par clé, sans doublon, deux listes qui peuvent être absentes. */
function union<T>(a: T[] | null | undefined, b: T[] | null | undefined, key: (item: T) => string): T[] {
  return [...new Map([...(b ?? []), ...(a ?? [])].map((item) => [key(item), item])).values()];
}

/**
 * Les deux jeux d'arcade n'en font qu'un sur /play, « Game Jam Gobelins » (demande d'oré, 2027-01-02).
 * Il prend la place du Grand Crack ; ses infos viennent des deux fiches Sanity, qui ne changent pas.
 */
export function withGameJam(artifacts: PlayArtifact[]): PlayArtifact[] {
  const crack = artifacts.find((a) => a._id === CRACK);
  const deces = artifacts.find((a) => a._id === DECES);
  if (!crack || !deces) return artifacts;
  const jam: PlayArtifact = {
    ...crack,
    title: "Game Jam Gobelins",
    description: crack.description ?? deces.description,
    link: null,
    startDate: deces.startDate,
    tags: union(crack.tags, deces.tags, (t) => t._id),
    roles: union(crack.roles, deces.roles, (r) => r._id),
  };
  return artifacts.map((a) => (a === crack ? jam : a));
}

/**
 * Liens Dribbble donnés par oré, avec la date de publication du shot. Un lien ou une date
 * remplis dans Sanity passent avant.
 */
const DRIBBBLE: Record<string, { link: string; date: string }> = {
  // Strava Redesign
  "1dc7584d-c386-437d-8cf9-19ad66935947": {
    link: "https://dribbble.com/shots/24822268-Strava-Application-Redesign",
    date: "2024-09-07",
  },
  // ValoGuessr Redesign
  "cabf234b-afd8-4d86-a42e-8d7fec007576": {
    link: "https://dribbble.com/shots/24864849-ValoGuessr-Website-Redesign",
    date: "2024-09-15",
  },
  // Haize Project Redesign
  "0d808ab4-e0f9-424d-b839-8a3ee3dae94e": {
    link: "https://dribbble.com/shots/25061883-Haize-Project-Website-Redesign",
    date: "2024-10-20",
  },
  // UNLOCK! App Redesign
  "fb30ddda-5138-48c2-8936-3e6d9c4b1d7a": {
    link: "https://dribbble.com/shots/25098418-Unlock-Application-Redesign",
    date: "2024-10-27",
  },
  // Seed (« The Perfect Tree »)
  "3d3ee75b-c436-4a1b-b8dc-de4d85966d25": {
    link: "https://dribbble.com/shots/25234259-The-Perfect-Tree-Application-Concept",
    date: "2024-11-23",
  },
};

export function withDribbble(artifact: PlayArtifact): PlayArtifact {
  const shot = DRIBBBLE[artifact._id];
  if (!shot) return artifact;
  const dates = artifact.startDate ? {} : { startDate: shot.date, endDate: shot.date };
  return { ...artifact, link: artifact.link || shot.link, ...dates };
}
