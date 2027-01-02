"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { HugeiconsIcon } from "@hugeicons/react";
import { VolumeHighIcon, VolumeOffIcon } from "@hugeicons/core-free-icons";
import { useMessages } from "@/i18n/LocaleContext";
import { cn } from "@/lib/utils";

/**
 * Vidéo avec le son : elle tourne seule, en boucle et muette. Le survol montre
 * un seul bouton blanc, au centre, et un clic n'importe où sur l'image met ou
 * coupe le son. Ni pause, ni progression, ni plein écran (oré, 02/01).
 */
export function VideoPlayer({
  src,
  poster,
  label,
  className,
  style,
}: {
  src: string;
  poster?: string;
  /** Nom de la vidéo, pour les lecteurs d'écran */
  label?: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  const t = useMessages().player;
  const reduced = useReducedMotion();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);
  // L'icône ne rebondit qu'après un clic, jamais au chargement de la page.
  const [clicked, setClicked] = useState(false);

  // Hors de l'écran, la vidéo s'arrête : le son ne continue pas plus bas.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return video.pause();
        video.play().catch((error: DOMException) => {
          // Le navigateur refuse la reprise avec le son : elle repart muette.
          if (error.name !== "NotAllowedError" || video.muted) return;
          video.muted = true;
          video.play().catch(() => {});
        });
      },
      { threshold: 0.25 },
    );
    io.observe(video);
    return () => io.disconnect();
  }, []);

  const toggleSound = () => {
    const video = videoRef.current;
    if (!video) return;
    setClicked(true);
    video.muted = !video.muted;
    // Lecture automatique refusée (économie d'énergie) : le clic la lance.
    if (video.paused) video.play().catch(() => {});
  };

  return (
    <div
      data-slot="video-player"
      className={cn(
        "group relative aspect-video w-full overflow-hidden rounded-2xl bg-zinc-100",
        className,
      )}
      style={style}
    >
      <video
        ref={videoRef}
        src={src}
        poster={poster}
        aria-label={label}
        muted
        loop
        playsInline
        preload="metadata"
        onVolumeChange={(e) => setMuted(e.currentTarget.muted)}
        className="block h-full w-full object-cover"
      />
      <button
        type="button"
        aria-label={muted ? t.unmute : t.mute}
        onClick={toggleSound}
        className="absolute inset-0 flex items-center justify-center outline-none"
      >
        {/* Au doigt, pas de survol : le bouton reste visible tant que c'est muet. */}
        {/* Trois mouvements : il grandit en apparaissant, se resserre au survol
            comme les autres boutons du site, et l'icône rebondit au clic. */}
        <span
          data-slot="sound-button"
          className={cn(
            "group/disc scale-70 rounded-full opacity-0 transition-[scale,opacity] duration-350 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:scale-100 group-hover:opacity-100 group-has-focus-visible:scale-100 group-has-focus-visible:opacity-100 motion-reduce:transition-none",
            muted
              ? "[@media(hover:none)]:scale-100 [@media(hover:none)]:opacity-100"
              : "[@media(hover:none)]:scale-70 [@media(hover:none)]:opacity-0",
          )}
        >
          <span className="flex size-16 items-center justify-center rounded-full bg-white text-zinc-700 shadow-md transition-[scale] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-has-focus-visible:ring-2 group-has-focus-visible:ring-zinc-400 group-hover/disc:scale-93 group-active:scale-85! motion-reduce:transition-none sm:size-20">
            <motion.span
              key={muted ? "muted" : "sound"}
              initial={clicked && !reduced ? { scale: 0.6 } : false}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 500, damping: 14 }}
            >
              <HugeiconsIcon
                icon={muted ? VolumeOffIcon : VolumeHighIcon}
                size={28}
                strokeWidth={2}
              />
            </motion.span>
          </span>
        </span>
      </button>
    </div>
  );
}
