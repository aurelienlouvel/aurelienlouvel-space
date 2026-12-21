/**
 * Composition de /play posée à la main dans l'éditeur (`/play/edit`) : un
 * grand carré de côté `size`, dans lequel chaque élément (un artifact, autant
 * de fois que voulu) a une position, une échelle et une rotation. Le carré
 * devient la tuile qui se répète à l'infini (cf. tuilage 3×3 d'`ArtifactGrid`).
 *
 * Stockée dans Sanity (singleton `playComposition`). Sans élément valide,
 * /play retombe sur le placement automatique (`gravity-layout.ts`).
 *
 * Repère : origine au centre du carré, x vers la droite, y vers le HAUT (le
 * repère monde de la scène three). La rotation est en degrés dans le sens des
 * aiguilles d'une montre, comme en CSS : c'est ce que l'éditeur affiche.
 */

import {
  buildNeighborGraph,
  containFit,
  type LayoutPoint,
  type LayoutTile,
} from "./layout-types";

export type PlayCompositionItem = {
  _key: string;
  /** `_id` de l'artifact Sanity. */
  artifactId: string;
  x: number;
  y: number;
  /** 1 = taille par défaut (l'artifact contenu dans `maxWidth` × `maxHeight`). */
  scale: number;
  /** Degrés, sens horaire. */
  rotation: number;
};

export type PlayCompositionDots = {
  enabled: boolean;
  size: number;
  spacing: number;
  opacity: number;
};

export type PlayComposition = {
  size: number;
  items: PlayCompositionItem[];
  dots: PlayCompositionDots;
};

export const COMPOSITION_DEFAULT_SIZE = 3200;

/**
 * Gabarit d'un artifact à l'échelle 1, partagé avec le placement automatique
 * (`GRAVITY_DEFAULTS.maxWidth` / `maxHeight` en sont tirés) : une carte à
 * l'échelle 1 a la même taille dans les deux modes.
 */
export const BASE_MAX_WIDTH = 400;
export const BASE_MAX_HEIGHT = 480;

/** Couleur des points, la même que `BACKGROUND_DEFAULTS.dotColor` (`PlayCanvas`). */
export const COMPOSITION_DOT_COLOR = "#1b2a4a";

export const COMPOSITION_DOTS_DEFAULTS: PlayCompositionDots = {
  enabled: true,
  size: 1.6,
  spacing: 44,
  opacity: 0.16,
};

/** Forme brute renvoyée par `playCompositionQuery` (champs Sanity facultatifs). */
export type PlayCompositionDoc = {
  size?: number | null;
  items?:
    | {
        _key?: string | null;
        artifactId?: string | null;
        x?: number | null;
        y?: number | null;
        scale?: number | null;
        rotation?: number | null;
      }[]
    | null;
  dots?: Partial<PlayCompositionDots> | null;
} | null;

function finite(v: number | null | undefined, fallback: number): number {
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}

/** Remplit les champs manquants : le document Sanity peut être partiel. */
export function normalizeComposition(doc: PlayCompositionDoc): PlayComposition {
  const size = Math.max(400, finite(doc?.size, COMPOSITION_DEFAULT_SIZE));
  const items = (doc?.items ?? [])
    .filter((it) => it?.artifactId)
    .map((it, i) => ({
      _key: it._key || `item-${i}`,
      artifactId: it.artifactId as string,
      x: finite(it.x, 0),
      y: finite(it.y, 0),
      scale: Math.max(0.05, finite(it.scale, 1)),
      rotation: finite(it.rotation, 0),
    }));
  const d = doc?.dots ?? {};
  return {
    size,
    items,
    dots: {
      enabled: d.enabled ?? COMPOSITION_DOTS_DEFAULTS.enabled,
      size: finite(d.size, COMPOSITION_DOTS_DEFAULTS.size),
      spacing: finite(d.spacing, COMPOSITION_DOTS_DEFAULTS.spacing),
      opacity: finite(d.opacity, COMPOSITION_DOTS_DEFAULTS.opacity),
    },
  };
}

/** Taille d'un artifact à l'échelle 1 : la même que celle du placement automatique. */
export function baseSize(ratio: number): { width: number; height: number } {
  return containFit(ratio, BASE_MAX_WIDTH, BASE_MAX_HEIGHT);
}

/** Ramène `v` dans [-size/2, size/2[ : un élément qui dépasse réapparaît de l'autre côté. */
export function wrapIntoTile(v: number, size: number): number {
  return ((((v + size / 2) % size) + size) % size) - size / 2;
}

/**
 * La tuile de /play tirée de la composition, ou `null` s'il n'y a rien de
 * posé (ou plus aucun artifact existant) : /play retombe alors sur le
 * placement automatique.
 */
export function buildCompositionTile(
  composition: PlayComposition | null | undefined,
  artifactIds: string[],
  ratios: number[],
): LayoutTile | null {
  if (!composition || composition.items.length === 0) return null;
  const indexById = new Map(artifactIds.map((id, i) => [id, i]));
  const size = composition.size;

  const points: LayoutPoint[] = [];
  for (const item of composition.items) {
    const artifactIndex = indexById.get(item.artifactId);
    if (artifactIndex === undefined) continue;
    const { width, height } = baseSize(ratios[artifactIndex] ?? 1);
    points.push({
      x: wrapIntoTile(item.x, size),
      y: wrapIntoTile(item.y, size),
      width: Math.max(8, width * item.scale),
      height: Math.max(8, height * item.scale),
      artifactIndex,
      rotation: (-item.rotation * Math.PI) / 180,
    });
  }
  if (points.length === 0) return null;

  let originIndex = 0;
  let bestDist = Infinity;
  points.forEach((p, i) => {
    const d = Math.hypot(p.x, p.y);
    if (d < bestDist) {
      bestDist = d;
      originIndex = i;
    }
  });

  return {
    points,
    neighbors: buildNeighborGraph(points, size, size, true),
    originIndex,
    TILE_W: size,
    TILE_H: size,
  };
}

/** Plus grande échelle donnée à chaque artifact : sert à charger des textures assez nettes. */
export function maxScaleByArtifact(
  composition: PlayComposition | null | undefined,
  artifactIds: string[],
): number[] {
  const scales = artifactIds.map(() => 1);
  if (!composition) return scales;
  const indexById = new Map(artifactIds.map((id, i) => [id, i]));
  for (const item of composition.items) {
    const i = indexById.get(item.artifactId);
    if (i !== undefined) scales[i] = Math.max(scales[i], item.scale);
  }
  return scales;
}
