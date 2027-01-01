"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import {
  ArrowExpand01Icon,
  ArrowShrink01Icon,
  PauseIcon,
  PlayIcon,
  ReplayIcon,
  VolumeHighIcon,
  VolumeOffIcon,
} from "@hugeicons/core-free-icons";
import { Slider } from "@/components/ui/Slider";
import { useMessages } from "@/i18n/LocaleContext";
import { cn } from "@/lib/utils";

/** Sans mouvement pendant la lecture, la barre s'efface après ce délai (ms). */
const HIDE_AFTER = 2200;
/** Saut des flèches gauche et droite (s). */
const STEP = 5;

const spring = { type: "spring", stiffness: 400, damping: 17 } as const;

type FullscreenVideo = HTMLVideoElement & { webkitEnterFullscreen?: () => void };

function formatTime(seconds: number): string {
  const s = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function BarButton({
  icon,
  label,
  onClick,
  className,
}: {
  icon: IconSvgElement;
  label: string;
  onClick: () => void;
  className?: string;
}) {
  return (
    <motion.button
      type="button"
      aria-label={label}
      onClick={onClick}
      whileHover={{ scale: 0.93 }}
      whileTap={{ scale: 0.87 }}
      transition={spring}
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-[14px] bg-zinc-50 text-zinc-600 outline-none focus-visible:ring-2 focus-visible:ring-main-500",
        className,
      )}
    >
      <HugeiconsIcon icon={icon} size={16} strokeWidth={2} />
    </motion.button>
  );
}

/**
 * Lecteur vidéo avec le son, aux pièces de la barre d'action : avant la lecture,
 * un bouton bleu avec la durée en bas de l'affiche ; ensuite, une barre blanche
 * flottante (lecture, progression, son, plein écran) qui s'efface pendant la
 * lecture. Un clic sur l'image met en pause. Clavier : espace ou K, flèches, M, F.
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
  const rootRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touched = useRef(false);

  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [muted, setMuted] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [active, setActive] = useState(true);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const barVisible = started && (!playing || active);

  // Réveille la barre, puis l'efface si plus rien ne bouge. Elle reste tant que
  // le clavier est posé sur une de ses commandes.
  const wake = useCallback(() => {
    setActive(true);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(function hide() {
      const bar = rootRef.current?.querySelector("[data-player-bar]");
      if (bar?.querySelector(":focus-visible")) {
        hideTimer.current = setTimeout(hide, HIDE_AFTER);
      } else {
        setActive(false);
      }
    }, HIDE_AFTER);
  }, []);

  useEffect(
    () => () => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
    },
    [],
  );

  // Les métadonnées peuvent arriver avant l'hydratation, donc sans événement.
  useEffect(() => {
    const d = videoRef.current?.duration;
    if (d && Number.isFinite(d)) setDuration(d);
  }, []);

  useEffect(() => {
    const onChange = () =>
      setFullscreen(document.fullscreenElement === rootRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  // `timeupdate` n'arrive que quatre fois par seconde : la progression suit
  // l'affichage pendant la lecture.
  useEffect(() => {
    if (!playing) return;
    let raf = requestAnimationFrame(function tick() {
      if (videoRef.current) setTime(videoRef.current.currentTime);
      raf = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const toggle = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    wake();
    if (video.paused) video.play().catch(() => {});
    else video.pause();
  }, [wake]);

  const seek = useCallback(
    (to: number) => {
      const video = videoRef.current;
      if (!video) return;
      const next = Math.min(Math.max(0, to), video.duration || 0);
      video.currentTime = next;
      setTime(next);
      setEnded(false);
      wake();
    },
    [wake],
  );

  const toggleMute = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    wake();
  }, [wake]);

  const toggleFullscreen = useCallback(() => {
    const root = rootRef.current;
    const video = videoRef.current as FullscreenVideo | null;
    if (!root || !video) return;
    wake();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else if (root.requestFullscreen) root.requestFullscreen().catch(() => {});
    // iPhone : seule la vidéo passe en plein écran, avec le lecteur du système.
    else video.webkitEnterFullscreen?.();
  }, [wake]);

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const target = e.target as HTMLElement;
    const onControl = target.closest("button, input, [role=slider]");
    wake();
    const key = e.key.toLowerCase();
    // Espace active déjà le bouton qui a le focus.
    if ((key === " " && !onControl) || key === "k") toggle();
    else if (key === "m") toggleMute();
    else if (key === "f") toggleFullscreen();
    else if (started && key === "arrowleft")
      seek((videoRef.current?.currentTime ?? 0) - STEP);
    else if (started && key === "arrowright")
      seek((videoRef.current?.currentTime ?? 0) + STEP);
    else return;
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <div
      ref={rootRef}
      data-slot="video-player"
      role="group"
      tabIndex={-1}
      aria-label={label ?? t.label}
      onKeyDownCapture={onKeyDown}
      onPointerMove={(e) => e.pointerType === "mouse" && wake()}
      onPointerLeave={(e) => e.pointerType === "mouse" && setActive(false)}
      onFocus={wake}
      className={cn(
        "@container relative aspect-video w-full overflow-hidden bg-black outline-none",
        fullscreen ? "rounded-none" : "rounded-2xl",
        playing && !active && "cursor-none",
        className,
      )}
      style={fullscreen ? undefined : style}
    >
      <video
        ref={videoRef}
        src={src}
        poster={poster}
        playsInline
        preload="metadata"
        aria-label={label}
        className="size-full object-contain"
        onPointerDown={(e) => {
          touched.current = e.pointerType !== "mouse";
        }}
        onClick={() => {
          // Au doigt, le premier appui pendant la lecture montre la barre.
          if (touched.current && playing && !active) wake();
          else toggle();
        }}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onDurationChange={(e) => setDuration(e.currentTarget.duration)}
        onPlay={() => {
          setStarted(true);
          setPlaying(true);
          setEnded(false);
        }}
        onPause={() => setPlaying(false)}
        onEnded={() => setEnded(true)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onVolumeChange={(e) => setMuted(e.currentTarget.muted)}
      />

      <AnimatePresence>
        {!started && (
          <motion.div
            key="start"
            className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center @min-[640px]:bottom-5"
            exit={{ opacity: 0, scale: reduced ? 1 : 0.9 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
          >
            <div className="pointer-events-auto rounded-[24px] border border-border/60 bg-white p-2 shadow-md">
              <motion.button
                type="button"
                onClick={() => {
                  // Le bouton disparaît : le clavier reste sur le lecteur.
                  rootRef.current?.focus({ preventScroll: true });
                  toggle();
                }}
                whileHover={{ scale: 0.95, rotate: reduced ? 0 : -1.5 }}
                whileTap={{ scale: 0.87, rotate: reduced ? 0 : -2 }}
                transition={spring}
                className="flex h-10 items-center gap-2 rounded-[14px] bg-main-50 px-4 text-base font-[520] text-main-500 outline-none [--font-wght:520] focus-visible:ring-2 focus-visible:ring-main-500"
              >
                <HugeiconsIcon icon={PlayIcon} size={16} strokeWidth={2} />
                {t.watch}
                {duration > 0 && (
                  <span className="tabular-nums opacity-70">
                    {formatTime(duration)}
                  </span>
                )}
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.div
        data-player-bar
        initial={false}
        animate={{
          opacity: barVisible ? 1 : 0,
          y: barVisible || reduced ? 0 : 16,
        }}
        transition={{ type: "spring", stiffness: 320, damping: 28 }}
        inert={!started}
        className={cn(
          "absolute inset-x-2 bottom-2 mx-auto flex h-14 max-w-[640px] items-center gap-2 rounded-[22px] border border-border/60 bg-white px-2 shadow-md @min-[640px]:bottom-5 @min-[640px]:h-16 @min-[640px]:gap-3 @min-[640px]:rounded-[24px]",
          !barVisible && "pointer-events-none",
        )}
      >
        <BarButton
          icon={ended ? ReplayIcon : playing ? PauseIcon : PlayIcon}
          label={ended ? t.replay : playing ? t.pause : t.play}
          onClick={toggle}
          className="w-12 bg-main-50 text-main-500"
        />

        <span className="w-9 shrink-0 text-center text-sm font-[520] tabular-nums text-zinc-600 [--font-wght:520]">
          {formatTime(time)}
        </span>

        <Slider
          value={Math.min(time, duration || 0)}
          min={0}
          max={duration || 1}
          step={0.1}
          onValueChange={(v) => seek(v)}
          getThumbLabel={() => t.progress}
          getThumbValueText={() =>
            `${formatTime(time)} / ${formatTime(duration)}`
          }
          className="min-w-0 flex-1 *:h-10 **:data-[slot=slider-indicator]:bg-main-500 **:data-[slot=slider-thumb]:size-4 **:data-[slot=slider-track]:h-1.5! **:data-[slot=slider-track]:bg-zinc-100"
        />

        <span className="hidden w-9 shrink-0 text-center text-sm font-[520] tabular-nums text-zinc-400 [--font-wght:520] @min-[480px]:block">
          {formatTime(duration)}
        </span>

        <div className="flex shrink-0 gap-1">
          <BarButton
            icon={muted ? VolumeOffIcon : VolumeHighIcon}
            label={muted ? t.unmute : t.mute}
            onClick={toggleMute}
          />
          <BarButton
            icon={fullscreen ? ArrowShrink01Icon : ArrowExpand01Icon}
            label={fullscreen ? t.exitFullscreen : t.fullscreen}
            onClick={toggleFullscreen}
          />
        </div>
      </motion.div>
    </div>
  );
}
