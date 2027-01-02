"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import {
  ArrowMoveDownLeftIcon,
  Cursor02Icon,
  CommentAdd01Icon,
  StickerIcon,
} from "@hugeicons/core-free-icons";
import posthog from "posthog-js";
import { Input } from "@/components/ui/Input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/Popover";
import { useMessages } from "@/i18n/LocaleContext";
import { LIMITS, STICKER_IDS } from "@/lib/play-room/protocol";
import { cn } from "@/lib/utils";
import { PixelSticker } from "./PixelSticker";
import { playRoom, visitorColor } from "./play-room";
import { usePlayRoom } from "./use-play-room";

const PRESS = {
  whileHover: { scale: 0.95, rotate: -1.5 },
  whileTap: { scale: 0.87, rotate: -2 },
  transition: { type: "spring", stiffness: 400, damping: 17 },
} as const;
const BOLD = { fontWeight: 520, fontVariationSettings: "'wght' 520" };
const TOOL =
  "flex size-10 items-center justify-center rounded-[14px] text-zinc-600 outline-none transition-[color,background-color,scale] hover:scale-95 hover:text-zinc-950 focus-visible:ring-3 focus-visible:ring-ring/30 data-active:bg-zinc-50 data-active:text-zinc-950";

/**
 * L'étage que la barre d'action gagne sur /play, au-dessus de la nav : un champ pour son pseudo et
 * « enter », puis, une fois entré, les outils (se balader, coller un sticker, commenter) et son pseudo.
 */
export function PlayBar({ className }: { className?: string }) {
  const { name, notice } = usePlayRoom();
  const t = useMessages().room;
  const [draft, setDraft] = useState("");

  return (
    <div className={cn("relative flex items-center", className)}>
      <AnimatePresence>
        {notice && (
          <motion.span
            key={notice.id}
            role="status"
            className="pointer-events-none absolute bottom-full left-1/2 mb-2 rounded-full bg-pink-50 px-2.5 py-1 text-xs whitespace-nowrap text-pink-500"
            initial={{ opacity: 0, y: 40, x: "-50%", rotate: -2 }}
            animate={{ opacity: 1, y: -8, x: "-50%", rotate: -2 }}
            exit={{ opacity: 0, y: -20, x: "-50%", rotate: -2 }}
            transition={{ type: "spring", stiffness: 460, damping: 28 }}
          >
            {t.notice[notice.why]}
          </motion.span>
        )}
      </AnimatePresence>
      <motion.div
        key={name ? "tools" : "name"}
        className="flex w-full items-center"
        initial={{ opacity: 0, x: -12 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.28, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
      >
        {name ? (
          <Tools
            name={name}
            onRename={() => {
              setDraft(name);
              playRoom.leave();
            }}
          />
        ) : (
          <form
            className="flex w-full items-center gap-1.5"
            onSubmit={(e) => {
              e.preventDefault();
              if (playRoom.enter(draft)) posthog.capture("play_room_entered");
            }}
          >
            <Input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={LIMITS.name}
              placeholder={t.username}
              aria-label={t.username}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              className="h-10 w-36 flex-1 rounded-[14px] border-0 bg-zinc-50 text-zinc-950 placeholder:text-zinc-500"
            />
            <motion.button
              type="submit"
              {...PRESS}
              className="flex h-10 shrink-0 items-center gap-1.5 rounded-[14px] bg-main-50 px-3 text-base text-main-500"
              style={BOLD}
            >
              {t.enter}
              <HugeiconsIcon icon={ArrowMoveDownLeftIcon} size={15} strokeWidth={2} />
            </motion.button>
          </form>
        )}
      </motion.div>
    </div>
  );
}

function Tools({ name, onRename }: { name: string; onRename: () => void }) {
  const { tool } = usePlayRoom();
  const t = useMessages().room;
  const [picking, setPicking] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  return (
    // Cadre à part : la palette s'y insère sans décaler la rangée.
    <div ref={ref} className="w-full">
      <div className="flex items-center gap-1">
        <Tool
          icon={Cursor02Icon}
          label={t.move}
          active={tool.kind === "move"}
          onClick={() => playRoom.setTool({ kind: "move" })}
        />
        <Popover open={picking} onOpenChange={setPicking}>
          <PopoverTrigger
            aria-label={t.sticker}
            title={t.sticker}
            data-active={tool.kind === "sticker" || undefined}
            className={TOOL}
          >
            {tool.kind === "sticker" ? (
              <PixelSticker id={tool.sticker} className="size-6" />
            ) : (
              <HugeiconsIcon icon={StickerIcon} size={18} strokeWidth={2} />
            )}
          </PopoverTrigger>
          <PopoverContent
            container={ref}
            // Calée sur le bord gauche de la barre.
            anchor={ref}
            side="top"
            align="start"
            alignOffset={-9}
            sideOffset={20}
            aria-label={t.sticker}
            className={cn(
              "grid w-max grid-cols-4 gap-1 rounded-[24px] border border-border/60 bg-white p-2 shadow-md ring-0",
              "transition-[scale,translate,opacity] duration-300 ease-[cubic-bezier(0.34,1.45,0.64,1)]",
              "data-starting-style:translate-y-3 data-starting-style:scale-90 data-starting-style:opacity-0",
              "data-ending-style:translate-y-2 data-ending-style:scale-95 data-ending-style:opacity-0 data-ending-style:duration-150 data-ending-style:ease-in",
              "motion-reduce:transition-opacity",
            )}
          >
            {STICKER_IDS.map((sticker) => (
              <motion.button
                key={sticker}
                type="button"
                aria-label={sticker}
                whileHover={{ scale: 1.08, rotate: -4 }}
                whileTap={{ scale: 0.9 }}
                transition={PRESS.transition}
                onClick={() => {
                  playRoom.setTool({ kind: "sticker", sticker });
                  setPicking(false);
                }}
                className="flex size-13 items-center justify-center rounded-[14px] outline-none hover:bg-zinc-50 focus-visible:ring-3 focus-visible:ring-ring/30"
              >
                <PixelSticker id={sticker} className="size-9" />
              </motion.button>
            ))}
          </PopoverContent>
        </Popover>
        <Tool
          icon={CommentAdd01Icon}
          label={t.comment}
          active={tool.kind === "comment"}
          onClick={() => playRoom.setTool({ kind: "comment" })}
        />
        <motion.button
          type="button"
          {...PRESS}
          title={t.rename}
          aria-label={`${t.rename} (${name})`}
          onClick={onRename}
          className={cn(
            "ml-auto block h-10 max-w-40 min-w-0 truncate rounded-[14px] px-3 text-base",
            visitorColor(name).soft,
          )}
          style={BOLD}
        >
          {name}
        </motion.button>
      </div>
    </div>
  );
}

function Tool({
  icon,
  label,
  active,
  onClick,
}: {
  icon: IconSvgElement;
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      data-active={active || undefined}
      onClick={onClick}
      className={TOOL}
    >
      <HugeiconsIcon icon={icon} size={18} strokeWidth={2} />
    </button>
  );
}
