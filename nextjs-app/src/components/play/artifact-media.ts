/**
 * Le visuel d'un artifact sur /play : son PNG détouré (`playImage`) quand il en a un,
 * sinon le premier média de sa galerie, montré en carte à coins arrondis en attendant.
 * Sans React, donc utilisable par la page, le moteur et l'éditeur.
 */

import { fileRefToUrl } from "@/lib/sanity-utils";
import { DEFAULT_THUMBNAIL_RATIO, thumbnailRatio } from "@/lib/thumbnail-ratios";
import type { PlayArtifact } from "@/sanity/queries";

export type ResolvedMedia =
  | { kind: "image"; ref: string; ratio: number; /** PNG détouré : ni cadre ni coins. */ cutout: boolean }
  | { kind: "video"; url: string; ratio: number; cutout: false };

const imageRatio = (width: number | null, height: number | null) =>
  width && height ? width / height : DEFAULT_THUMBNAIL_RATIO;

export function resolveArtifactMedia({ playImage, media }: PlayArtifact): ResolvedMedia {
  if (playImage?.ref) {
    return {
      kind: "image",
      ref: playImage.ref,
      ratio: imageRatio(playImage.width, playImage.height),
      cutout: true,
    };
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
