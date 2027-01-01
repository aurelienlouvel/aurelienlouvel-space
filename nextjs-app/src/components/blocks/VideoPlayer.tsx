"use client";

import { useEffect, useRef, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { VolumeHighIcon, VolumeOffIcon } from "@hugeicons/core-free-icons";
import { useMessages } from "@/i18n/LocaleContext";
import { cn } from "@/lib/utils";

/**
 * Vidéo avec le son : elle tourne seule, en boucle et muette. Le survol montre
 * un seul bouton gris, au centre, et un clic n'importe où sur l'image met ou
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
  const videoRef = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);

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
        <span
          className={cn(
            "flex size-12 scale-90 items-center justify-center rounded-full bg-zinc-200 text-zinc-600 opacity-0 transition duration-200 group-hover:scale-100 group-hover:opacity-100 group-has-focus-visible:scale-100 group-has-focus-visible:opacity-100 group-has-focus-visible:ring-2 group-has-focus-visible:ring-zinc-400 motion-reduce:transition-none sm:size-14",
            muted
              ? "[@media(hover:none)]:scale-100 [@media(hover:none)]:opacity-100"
              : "[@media(hover:none)]:scale-90 [@media(hover:none)]:opacity-0",
          )}
        >
          <HugeiconsIcon
            icon={muted ? VolumeOffIcon : VolumeHighIcon}
            size={20}
            strokeWidth={2}
          />
        </span>
      </button>
    </div>
  );
}
