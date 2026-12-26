import type { CSSProperties, Ref } from "react";
import { cn } from "@/lib/utils";
import type { PlayPoint } from "./play-engine";

/** Rayon des coins des visuels de galerie (pas des PNG détourés), en unités du plan. */
export const CARD_RADIUS = 30;

export type StickerMedia = {
  kind: "image" | "video";
  src: string;
  /** Version plus fine, chargée quand on ouvre le PNG. */
  large: string;
  cutout: boolean;
};

/**
 * Un exemplaire d'un PNG sur le plan. Placé et animé par `play-engine.ts` : ce composant
 * ne rend que la matière (l'image et la bande holographique découpée à sa forme).
 *
 * Le pointeur ne le touche pas (`pointer-events-none`) : le moteur teste lui-même la
 * découpe du dessin. Le bouton sert au clavier et aux lecteurs d'écran.
 */
export function PlaySticker({
  point,
  media,
  title,
  primary,
  elRef,
  onOpen,
  onFocus,
}: {
  point: PlayPoint;
  media: StickerMedia;
  title: string;
  /** Un seul exemplaire de chaque élément est annoncé et atteignable au clavier. */
  primary: boolean;
  elRef: Ref<HTMLButtonElement>;
  onOpen: (el: HTMLElement) => void;
  onFocus: (el: HTMLElement) => void;
}) {
  const radius = media.cutout ? 0 : Math.min(CARD_RADIUS, point.w / 2, point.h / 2);
  const shape: CSSProperties =
    media.kind === "image" && media.cutout
      ? { maskImage: `url("${media.src}")`, maskSize: "100% 100%" }
      : { borderRadius: radius };
  return (
    <button
      ref={elRef}
      type="button"
      tabIndex={primary ? 0 : -1}
      aria-hidden={!primary}
      aria-label={title}
      onClick={(e) => onOpen(e.currentTarget)}
      onFocus={(e) => {
        if (e.currentTarget.matches(":focus-visible")) onFocus(e.currentTarget);
      }}
      className="play-sticker"
      style={{ left: -point.w / 2, top: -point.h / 2, width: point.w, height: point.h }}
    >
      {media.kind === "video" ? (
        <video
          src={media.src}
          muted
          loop
          playsInline
          preload="metadata"
          className="size-full object-cover"
          style={{ borderRadius: radius }}
        />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={media.src}
          data-large={media.large}
          alt=""
          draggable={false}
          decoding="async"
          className={cn("size-full", media.cutout ? "object-contain" : "object-cover")}
          style={{ borderRadius: radius }}
        />
      )}
      <span data-holo="" aria-hidden="true" className="play-holo" style={shape}>
        <span />
      </span>
    </button>
  );
}
