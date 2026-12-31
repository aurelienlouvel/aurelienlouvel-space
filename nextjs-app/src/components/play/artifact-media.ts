/**
 * Le visuel d'un artifact sur /play : son PNG détouré (`playImage`) quand il en a un,
 * sinon l'objet choisi pour lui (`play-objects.ts`), sinon le premier média de sa galerie,
 * montré en carte à coins arrondis. Toujours un seul média par projet.
 * Sans React, donc utilisable par la page, le moteur et l'éditeur.
 */

import { fileRefToUrl } from "@/lib/sanity-utils";
import { DEFAULT_THUMBNAIL_RATIO, thumbnailRatio } from "@/lib/thumbnail-ratios";
import type { PlayArtifact } from "@/sanity/queries";
import { playObject, type PlayFrame } from "./play-objects";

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
  if (object) {
    const { frame, scale, rounded, shadow } = object;
    const look = { ratio: frame?.ratio ?? object.ratio ?? DEFAULT_THUMBNAIL_RATIO, cutout: true, rounded, shadow, frame, scale };
    return object.kind === "video"
      ? { kind: "video", url: object.src, ...look }
      : { kind: "image", ref: "", src: object.src, ...look };
  }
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
