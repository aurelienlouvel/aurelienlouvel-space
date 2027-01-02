"use client";

import { useEffect, useRef, useState, type Ref } from "react";
import { motion } from "motion/react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon, Delete02Icon } from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/Button";
import { useLocale, useMessages } from "@/i18n/LocaleContext";
import type { CommentMark, Mark } from "@/lib/play-room/protocol";
import { cn } from "@/lib/utils";
import { CommentPin } from "./CommentPin";
import { FloatingCard } from "./FloatingCard";
import { PixelSticker } from "./PixelSticker";
import { playRoom } from "./play-room";
import { VISITOR, visitorStyle } from "./visitor-colors";

/** Côté d'un sticker, en unités du plan. */
export const STICKER_SIZE = 170;
const DAY_MS = 86_400_000;
const POP = { type: "spring", stiffness: 460, damping: 22 } as const;

/** Un sticker ou un commentaire posé par un visiteur ; sa place dans le plan vient de `play-engine.ts`. */
export function PlayMark({
  mark,
  primary,
  onFocus,
  elRef,
}: {
  mark: Mark;
  /** Un seul exemplaire est annoncé et atteignable au clavier, comme pour les PNG. */
  primary: boolean;
  /** Atteint au clavier : le plan l'amène au centre. */
  onFocus: (el: HTMLElement) => void;
  elRef: Ref<HTMLDivElement>;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div
      ref={elRef}
      className="play-mark"
      data-open={open ? "" : undefined}
      aria-hidden={!primary}
      onFocus={(e) => {
        if (e.target.matches(":focus-visible")) onFocus(e.currentTarget);
      }}
    >
      {mark.kind === "sticker" ? (
        <motion.div
          initial={{ scale: 1.5, opacity: 0, rotate: mark.rot }}
          animate={{ scale: 1, opacity: 1, rotate: mark.rot }}
          transition={POP}
          className={cn("group absolute", !mark.mine && "pointer-events-none")}
          style={{ width: STICKER_SIZE, height: STICKER_SIZE, left: -STICKER_SIZE / 2, top: -STICKER_SIZE / 2 }}
        >
          <PixelSticker id={mark.sticker} className="size-full" />
          {mark.mine && (
            <span className="play-unzoom left-full!">
              <RemoveSticker id={mark.id} primary={primary} />
            </span>
          )}
        </motion.div>
      ) : (
        <Comment mark={mark} primary={primary} open={open} setOpen={setOpen} />
      )}
    </div>
  );
}

/** Visible au survol de son propre sticker, ou au clavier. */
function RemoveSticker({ id, primary }: { id: string; primary: boolean }) {
  const t = useMessages().room;
  return (
    <Button
      data-play-mark=""
      variant="secondary"
      size="icon-xs"
      tabIndex={primary ? 0 : -1}
      aria-label={t.remove}
      onClick={() => playRoom.remove(id)}
      className="absolute -top-1 -left-5 rounded-full border-border/60 bg-white text-zinc-600 opacity-0 shadow-sm group-hover:opacity-100 focus-visible:opacity-100"
    >
      <HugeiconsIcon icon={Cancel01Icon} strokeWidth={2.5} />
    </Button>
  );
}

function Comment({
  mark,
  primary,
  open,
  setOpen,
}: {
  mark: CommentMark & { mine: boolean };
  primary: boolean;
  open: boolean;
  setOpen: (open: boolean) => void;
}) {
  const t = useMessages().room;
  const locale = useLocale();
  const ref = useRef<HTMLDivElement>(null);

  // Un clic à côté, ou Échap, referme la carte.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!(e.target instanceof Node && ref.current?.contains(e.target))) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, setOpen]);

  return (
    <div ref={ref} data-play-mark="" className="play-unzoom">
      <motion.button
        type="button"
        tabIndex={primary ? 0 : -1}
        aria-label={t.commentBy(mark.name)}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        whileHover={{ scale: 1.06 }}
        whileTap={{ scale: 0.94 }}
        transition={POP}
        className="absolute bottom-0 left-0 origin-bottom-left rounded-full rounded-bl-[4px] outline-none focus-visible:ring-3 focus-visible:ring-ring/30"
      >
        <CommentPin name={mark.name} color={mark.color} />
      </motion.button>
      {open && (
        <FloatingCard className="p-4">
          <p className="flex items-baseline gap-2 text-sm">
            <span className={cn("min-w-0 truncate font-semibold", VISITOR.ink)} style={visitorStyle(mark.color)}>
              {mark.name}
            </span>
            <span className="shrink-0 text-xs text-zinc-600">{dayLabel(mark.at, locale)}</span>
          </p>
          <p className="mt-1 text-base break-words text-zinc-950">{mark.text}</p>
          {mark.mine && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => playRoom.remove(mark.id)}
              className="mt-3 rounded-[12px] bg-zinc-50 text-zinc-600"
            >
              <HugeiconsIcon icon={Delete02Icon} strokeWidth={2} />
              {t.remove}
            </Button>
          )}
        </FloatingCard>
      )}
    </div>
  );
}

/** « aujourd'hui », « hier », « il y a 3 jours ». */
function dayLabel(at: string, locale: string): string {
  const midnight = (d: Date) => new Date(d).setHours(0, 0, 0, 0);
  const days = Math.round((midnight(new Date(at)) - midnight(new Date())) / DAY_MS);
  return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(Math.min(0, days), "day");
}
