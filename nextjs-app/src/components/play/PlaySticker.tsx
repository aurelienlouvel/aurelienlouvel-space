import type { CSSProperties, Ref } from "react";
import { AnimatePresence, motion } from "motion/react";
import { cn } from "@/lib/utils";
import type { PlayPoint } from "./play-engine";
import type { PlayFrame, PlayStack } from "./play-objects";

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
  /** Des vidéos superposées, à la place du média. */
  stack?: PlayStack;
};

/** Un autre visuel du projet, montré à la place du principal ; taille en unités du plan. */
export type StickerSlide = { key: number; media: StickerMedia; w: number; h: number };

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
  slide,
  title,
  primary,
  elRef,
  onOpen,
  onFocus,
}: {
  point: PlayPoint;
  media: StickerMedia;
  slide: StickerSlide | null;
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
      data-slide={slide ? "" : undefined}
      data-shadow={media.shadow ? "" : undefined}
      style={{ left: -point.w / 2, top: -point.h / 2, width: point.w, height: point.h }}
    >
      {!media.cutout && (
        <span aria-hidden="true" className="play-outline" style={{ borderRadius: radius }} />
      )}
      {media.stack ? (
        <Stack stack={media.stack} width={point.w} />
      ) : media.kind === "video" ? (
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
      {frame && <Frame src={frame.src} />}
      <AnimatePresence>{slide && <Slide key={slide.key} slide={slide} point={point} />}</AnimatePresence>
    </button>
  );
}

/** Le cadre de l'objet, par-dessus son média. */
function Frame({ src }: { src: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} data-frame="" alt="" draggable={false} decoding="async" className="absolute inset-0 size-full" />
  );
}

/** Des vidéos l'une sur l'autre, chacune inclinée dans son cadre. `width` : largeur de l'ensemble. */
export function Stack({ stack, width, autoPlay }: { stack: PlayStack; width: number; autoPlay?: boolean }) {
  return stack.layers.map(({ src, frame, x, y, w, rot }) => (
    <span
      key={src}
      data-layer={rot}
      className="play-layer"
      style={{
        left: `${x * 100}%`,
        top: `${y * 100}%`,
        width: `${w * 100}%`,
        aspectRatio: frame.ratio,
        transform: `rotate(${rot}deg)`,
      }}
    >
      <video
        src={src}
        muted
        loop
        playsInline
        autoPlay={autoPlay}
        preload="metadata"
        className="object-cover"
        style={screenStyle(frame, width * w)}
      />
      <Frame src={frame.src} />
    </span>
  ));
}

/** Centré sur l'exemplaire ouvert, à la taille qu'il prendrait s'il était le visuel principal. */
function Slide({ slide: { media, w, h }, point }: { slide: StickerSlide; point: PlayPoint }) {
  const { frame } = media;
  const radius = media.shadow ? 0 : Math.min(CARD_RADIUS, w / 2, h / 2);
  const fit = frame ? screenStyle(frame, w) : { borderRadius: radius };
  return (
    <motion.span
      className="play-slide"
      data-shadow={media.shadow ? "" : undefined}
      style={{ left: (point.w - w) / 2, top: (point.h - h) / 2, width: w, height: h }}
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
    >
      {!media.cutout && <span aria-hidden="true" className="play-outline" style={fit} />}
      {media.kind === "video" ? (
        <video src={media.src} autoPlay muted loop playsInline className="relative size-full object-cover" style={fit} />
      ) : (
        // La vignette, déjà chargée, tient la place pendant que la version fine arrive.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={media.large || media.src}
          alt=""
          draggable={false}
          className="relative size-full max-w-none object-cover"
          style={media.large ? { ...fit, backgroundImage: `url("${media.src}")`, backgroundSize: "cover" } : fit}
        />
      )}
      {frame && <Frame src={frame.src} />}
    </motion.span>
  );
}
