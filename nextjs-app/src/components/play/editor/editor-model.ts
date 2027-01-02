/**
 * Logique pure de l'éditeur de /play (`/play/edit`) : médias affichables,
 * conversions écran ↔ monde, opérations sur les éléments. Sans React, pour
 * que `PlayEditor.tsx` ne garde que l'état et les gestes.
 */

import { resolveArtifactMedia } from "../artifact-media";
import {
  baseSize,
  type PlayComposition,
  type PlayCompositionItem,
} from "../play-composition";
import type { PlayFrame, PlayStack } from "../play-objects";
import { buildImageUrl } from "@/lib/sanity-image";
import type { PlayArtifact } from "@/sanity/queries";

export type EditorMedia = {
  id: string;
  title: string;
  kind: "image" | "video";
  /** URL affichée dans l'éditeur (image redimensionnée, ou vidéo). */
  src: string;
  thumb: string;
  ratio: number;
  /** PNG détouré : ni cadre ni coins. */
  cutout: boolean;
  rounded?: boolean;
  /** L'objet dans lequel le média est posé, et sa taille par rapport au gabarit (cf. `play-objects.ts`). */
  frame?: PlayFrame;
  stack?: PlayStack;
  scale?: number;
};

export function editorMedia(artifacts: PlayArtifact[]): EditorMedia[] {
  return artifacts.map((a) => {
    const m = resolveArtifactMedia(a);
    const { ratio, cutout, rounded, frame, stack, scale } = m;
    if (m.kind === "video") {
      return { id: a._id, title: a.title, kind: "video", src: m.url, thumb: m.url, ratio, cutout, rounded, frame, stack, scale };
    }
    return {
      id: a._id,
      title: a.title,
      kind: "image",
      src: m.src ?? (m.ref ? buildImageUrl(m.ref, null, null, null, { width: 1000 }) : ""),
      thumb: m.src ?? (m.ref ? buildImageUrl(m.ref, null, null, null, { width: 120 }) : ""),
      ratio,
      cutout,
      rounded,
      frame,
      scale,
    };
  });
}

/** Vue de l'éditeur : position (px écran) du centre du carré et zoom (px par unité monde). */
export type EditorView = { x: number; y: number; zoom: number };

export function itemSize(item: PlayCompositionItem, media: EditorMedia | undefined) {
  const { width, height } = baseSize(media?.ratio ?? 1);
  const k = item.scale * (media?.scale ?? 1);
  return { w: width * k, h: height * k };
}

export function newKey(): string {
  return Math.random().toString(36).slice(2, 12);
}

/** Recadre le carré (et un peu de marge) dans un viewport de `w` × `h` px. */
export function fitView(size: number, w: number, h: number): EditorView {
  const zoom = Math.max(0.02, Math.min(w, h) / (size * 1.15));
  return { x: w / 2, y: h / 2, zoom };
}

/** Normalise un angle en degrés dans ]-180, 180]. */
export function normalizeAngle(deg: number): number {
  let a = deg % 360;
  if (a > 180) a -= 360;
  if (a <= -180) a += 360;
  return a;
}

export function updateItem(
  composition: PlayComposition,
  key: string,
  patch: Partial<PlayCompositionItem>,
): PlayComposition {
  return {
    ...composition,
    items: composition.items.map((it) => (it._key === key ? { ...it, ...patch } : it)),
  };
}

export function removeItem(composition: PlayComposition, key: string): PlayComposition {
  return { ...composition, items: composition.items.filter((it) => it._key !== key) };
}

/** Duplique un élément, décalé de `offset` unités, juste au-dessus de l'original. */
export function duplicateItem(
  composition: PlayComposition,
  key: string,
  offset = 80,
): { composition: PlayComposition; key: string | null } {
  const index = composition.items.findIndex((it) => it._key === key);
  if (index < 0) return { composition, key: null };
  const copy = {
    ...composition.items[index],
    _key: newKey(),
    x: composition.items[index].x + offset,
    y: composition.items[index].y - offset,
  };
  const items = [...composition.items];
  items.splice(index + 1, 0, copy);
  return { composition: { ...composition, items }, key: copy._key };
}

/** Passe un élément au premier plan (`front`) ou à l'arrière-plan. */
export function reorderItem(
  composition: PlayComposition,
  key: string,
  front: boolean,
): PlayComposition {
  const item = composition.items.find((it) => it._key === key);
  if (!item) return composition;
  const rest = composition.items.filter((it) => it._key !== key);
  return { ...composition, items: front ? [...rest, item] : [item, ...rest] };
}

/**
 * Le placement automatique actuel, ramené dans un carré : point de départ de
 * l'éditeur pour ne pas tout poser à la main. Chargé à la demande.
 */
export async function compositionFromAutoLayout(
  media: EditorMedia[],
  base: PlayComposition,
): Promise<PlayComposition> {
  const [{ buildGravityTile, GRAVITY_DEFAULTS }, { restRotation }] = await Promise.all([
    import("../gravity-layout"),
    import("../rest-rotation"),
  ]);
  const ratios = media.map((m) => m.ratio);
  const tile = buildGravityTile(ratios, { ...GRAVITY_DEFAULTS, targetAspect: 1 }, 1);
  const size = Math.ceil(Math.max(tile.TILE_W, tile.TILE_H) / 10) * 10;
  return {
    ...base,
    size: Math.max(400, size),
    items: tile.points.map((p, i) => ({
      _key: newKey(),
      artifactId: media[p.artifactIndex].id,
      x: Math.round(p.x),
      y: Math.round(p.y),
      scale: Math.round((p.width / baseSize(ratios[p.artifactIndex]).width) * 1000) / 1000,
      // `restRotation` est en radians, sens trigonométrique ; l'éditeur parle en degrés horaires.
      rotation: Math.round(((-restRotation(i, 1.5) * 180) / Math.PI) * 10) / 10,
    })),
  };
}
