import { resolveArtifactMedia, resolveExtraMedia, type ResolvedMedia } from "./artifact-media";
import { buildGravityTile, GRAVITY_DEFAULTS } from "./gravity-layout";
import {
  buildCompositionTile,
  COMPOSITION_DOTS_DEFAULTS,
  type PlayComposition,
  type PlayCompositionDots,
} from "./play-composition";
import type { PlayPoint } from "./play-engine";
import { isOnPlay, playObject, withDribbble, withGameJam } from "./play-objects";
import { restRotation } from "./rest-rotation";
import { placeSpreadLove } from "./spread-love";
import type { PlayArtifact } from "@/sanity/queries";

/** Tout ce que /play affiche, calculé sur le serveur (cf. `app/play/page.tsx`). */
export type PlayScene = {
  artifacts: PlayArtifact[];
  media: ResolvedMedia[];
  /** Les autres visuels de chaque projet, pour la galerie du panneau. */
  extras: ResolvedMedia[][];
  /** Le projet montré par chacun de ces visuels, quand ce n'est pas le projet ouvert lui-même. */
  extraProjects: (Pick<PlayArtifact, "title" | "link"> | undefined)[][];
  points: PlayPoint[];
  tile: { w: number; h: number };
  /** Où regarde la caméra à l'arrivée : l'élément le plus proche du centre. */
  start: { x: number; y: number };
  dots: PlayCompositionDots;
};

/** Fond de points quand rien n'a été réglé dans l'éditeur. */
const AUTO_DOTS: PlayCompositionDots = {
  ...COMPOSITION_DOTS_DEFAULTS,
  size: 3.2,
  spacing: 64,
  opacity: 0.04,
};
/**
 * Écartement des visuels par rapport à la composition : les positions s'éloignent les unes des
 * autres de ce facteur, les tailles et l'agencement ne changent pas (1 = comme dans l'éditeur).
 */
const SPREAD = 1.3;
/** Rotation « posée à la main » du placement automatique (± degrés). */
const AUTO_ROTATION = 1.5;

/**
 * La composition posée dans /play/edit, ou le placement automatique si elle est vide.
 * Convertit au passage le repère de l'éditeur (y vers le haut, radians) en repère CSS.
 */
export function buildPlayScene(
  all: PlayArtifact[],
  saved: PlayComposition | null,
): PlayScene {
  const composition = placeSpreadLove(saved);
  const artifacts = withGameJam(all).filter((a) => isOnPlay(a._id)).map(withDribbble);
  const media = artifacts.map(resolveArtifactMedia);
  const ratios = media.map((m) => m.ratio);
  const placed = buildCompositionTile(
    composition,
    artifacts.map((a) => a._id),
    ratios,
  );
  const tile = placed ?? buildGravityTile(ratios, GRAVITY_DEFAULTS, 1.6);
  const round = (v: number) => Math.round(v * 100) / 100;
  const points = tile.points.map((p, i) => ({
    x: round(p.x * SPREAD),
    y: round(-p.y * SPREAD),
    w: round(p.width * (media[p.artifactIndex].scale ?? 1)),
    h: round(p.height * (media[p.artifactIndex].scale ?? 1)),
    rot: round((-(p.rotation ?? restRotation(i, AUTO_ROTATION)) * 180) / Math.PI),
    artifactIndex: p.artifactIndex,
  }));
  const origin = points[tile.originIndex];
  return {
    artifacts,
    media,
    extras: artifacts.map(resolveExtraMedia),
    extraProjects: artifacts.map((a) => (playObject(a._id)?.extras ?? []).map(({ of }) => all.find((o) => o._id === of))),
    points,
    tile: { w: tile.TILE_W * SPREAD, h: tile.TILE_H * SPREAD },
    start: origin ? { x: origin.x, y: origin.y } : { x: 0, y: 0 },
    dots: placed && composition ? composition.dots : AUTO_DOTS,
  };
}
