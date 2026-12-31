import type { CSSProperties, Ref } from "react";
import { cn } from "@/lib/utils";
import type { PlayPoint } from "./play-engine";
import type { PlayFrame } from "./play-objects";

/** Rayon des coins des visuels de galerie (pas des PNG détourés), en unités du plan. */
export const CARD_RADIUS = 30;

export type StickerMedia = {
  kind: "image" | "video";
  src: string;
  /** Version plus fine, chargée quand on ouvre le PNG. */
  large: string;
  cutout: boolean;
  /** Sans contour, mais avec les coins arrondis des cartes. */
  rounded?: boolean;
  /** Ombre portée qui suit la découpe. */
  shadow?: boolean;
  /** L'objet (iPhone, timbre, télé) dans lequel le média est posé. */
  frame?: PlayFrame;
};

/** Place du média dans l'écran de son objet. */
export function screenStyle({ screen, radius }: PlayFrame, width: number): CSSProperties {
  const pct = (v: number) => `${v * 100}%`;
  return {
    position: "absolute",
    left: pct(screen.x),
    top: pct(screen.y),
    width: pct(screen.w),
    height: pct(screen.h),
    borderRadius: radius * width,
  };
}

/**
 * Un exemplaire d'un PNG sur le plan. Placé et animé par `play-engine.ts` : ce composant
 * ne rend que la matière. La vague de survol est dessinée par `hover-wave.ts`.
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
  const radius = media.cutout && !media.rounded ? 0 : Math.min(CARD_RADIUS, point.w / 2, point.h / 2);
  const { frame } = media;
  const fit = frame ? screenStyle(frame, point.w) : { borderRadius: radius };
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
      data-shadow={media.shadow ? "" : undefined}
      style={{ left: -point.w / 2, top: -point.h / 2, width: point.w, height: point.h }}
    >
      {!media.cutout && (
        <span aria-hidden="true" className="play-outline" style={{ borderRadius: radius }} />
      )}
      {media.kind === "video" ? (
        <video
          src={media.src}
          muted
          loop
          playsInline
          preload="metadata"
          className="size-full object-cover"
          style={fit}
        />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={media.src}
          data-large={media.large}
          alt=""
          draggable={false}
          decoding="async"
          className={cn("size-full", media.cutout && !frame ? "object-contain" : "object-cover")}
          style={fit}
        />
      )}
      {frame && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={frame.src}
          data-frame=""
          alt=""
          draggable={false}
          decoding="async"
          className="absolute inset-0 size-full"
        />
      )}
    </button>
  );
}
