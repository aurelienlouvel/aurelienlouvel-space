/**
 * Le visuel d'un artifact sur /play : son PNG détouré (`playImage`) quand il en a un,
 * sinon l'objet choisi pour lui (`play-objects.ts`), sinon le premier média de sa galerie,
 * montré en carte à coins arrondis. Un seul média par projet sur le plan ;
 * les autres (`resolveExtraMedia`) se parcourent dans le panneau une fois le projet ouvert.
 * Sans React, donc utilisable par la page, le moteur et l'éditeur.
 */

import { fileRefToUrl } from "@/lib/sanity-utils";
import { DEFAULT_THUMBNAIL_RATIO, thumbnailRatio } from "@/lib/thumbnail-ratios";
import type { PlayArtifact, PlayMedia } from "@/sanity/queries";
import { playObject, type PlayFrame, type PlayObject, type PlayStack } from "./play-objects";

type Look = {
  ratio: number;
  /** Visuel détouré (PNG ou objet) : ni contour ni coins arrondis. */
  cutout: boolean;
  /** Sans contour, mais avec les coins arrondis des cartes. */
  rounded?: boolean;
  /** Ombre portée qui suit la découpe. */
  shadow?: boolean;
  /** L'objet dans lequel le média est posé ; `ratio` est alors celui de l'objet. */
  frame?: PlayFrame;
  /** Des vidéos superposées, à la place du média. */
  stack?: PlayStack;
  /** Taille par rapport au gabarit commun (1 par défaut). */
  scale?: number;
};

export type ResolvedMedia = Look &
  (
    | { kind: "image"; ref: string; /** Fichier du site, à la place d'une image Sanity. */ src?: string }
    | { kind: "video"; url: string }
  );

const imageRatio = (width: number | null, height: number | null) =>
  width && height ? width / height : DEFAULT_THUMBNAIL_RATIO;

export function resolveArtifactMedia({ _id, playImage, media }: PlayArtifact): ResolvedMedia {
  if (playImage?.ref) {
    return {
      kind: "image",
      ref: playImage.ref,
      ratio: imageRatio(playImage.width, playImage.height),
      cutout: true,
    };
  }
  const object = playObject(_id);
  return object ? objectMedia(object) : galleryMedia(media);
}

/** Un média du site, posé dans l'objet choisi pour le projet. */
function objectMedia({ kind, src, stack, frame, ratio, scale, rounded, shadow }: PlayObject): ResolvedMedia {
  const shape = stack?.ratio ?? frame?.ratio ?? ratio ?? DEFAULT_THUMBNAIL_RATIO;
  const look = { ratio: shape, cutout: true, rounded, shadow, frame, stack, scale };
  return kind === "video" ? { kind, url: src, ...look } : { kind, ref: "", src, ...look };
}

/** Un média de la galerie Sanity, montré en carte. */
function galleryMedia(media: PlayMedia | null | undefined): ResolvedMedia {
  // Le ratio d'une vidéo n'est pas connu de Sanity : `thumbnailRatio` a les valeurs mesurées.
  if (media?._type === "galleryVideo") {
    const url = fileRefToUrl(media.videoRef) ?? media.videoUrl ?? "";
    return { kind: "video", url, ratio: thumbnailRatio(media.videoRef), cutout: false };
  }
  return {
    kind: "image",
    ref: media?.imageRef ?? "",
    ratio: imageRatio(media?.imageWidth ?? null, media?.imageHeight ?? null),
    cutout: false,
  };
}

/**
 * Les autres visuels du projet, parcourus depuis le panneau : ceux de son objet, puis ceux de la
 * galerie Sanity. Le premier média de la galerie n'y est pas quand le visuel principal en est déjà tiré.
 */
export function resolveExtraMedia({ _id, playImage, gallery }: PlayArtifact): ResolvedMedia[] {
  const object = playObject(_id);
  const own = (object?.gallery ?? []).map(objectMedia);
  const extras = (object?.extras ?? []).map(({ src, frame }) => objectMedia({ kind: "video", src, frame, scale: 1 }));
  const all = gallery ?? [];
  const keepFirst = playImage?.ref ? true : (object?.keepFirst ?? false);
  return [...extras, ...own, ...(keepFirst ? all : all.slice(1)).map(galleryMedia)];
}
