import placeholders from "./thumbnail-placeholders.json";

/** Taille et couleur majoritaire d'un visuel de la home, connues avant son chargement. */
export type ThumbnailPlaceholder = { width: number; height: number; color: string };

/**
 * Par ref d'asset, donc jamais faux : un thumbnail remplacé dans Sanity change de ref et n'a plus de
 * mesure jusqu'au prochain build, qui lance `scripts/measure-thumbnails.mjs`.
 */
export function thumbnailPlaceholder(
  ref: string | null | undefined,
): ThumbnailPlaceholder | undefined {
  if (!ref) return undefined;
  return (placeholders as Record<string, ThumbnailPlaceholder>)[ref];
}
