"use client";

import { useRef, useState, type ReactNode, type RefObject } from "react";
import { AnimatePresence, motion } from "motion/react";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import {
  ArrowMoveDownLeftIcon,
  Cursor02Icon,
  CommentAdd01Icon,
  PencilEdit02Icon,
  StickerIcon,
} from "@hugeicons/core-free-icons";
import posthog from "posthog-js";
import { Input } from "@/components/ui/Input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/Popover";
import { useMessages } from "@/i18n/LocaleContext";
import { COLOR_IDS, LIMITS, STICKER_IDS, type ColorId } from "@/lib/play-room/protocol";
import { cn } from "@/lib/utils";
import { PixelSticker } from "./PixelSticker";
import { playRoom } from "./play-room";
import { usePlayRoom } from "./use-play-room";
import { VISITOR_COLORS } from "./visitor-colors";

const PRESS = {
  whileHover: { scale: 0.95, rotate: -1.5 },
  whileTap: { scale: 0.87, rotate: -2 },
  transition: { type: "spring", stiffness: 400, damping: 17 },
} as const;
const BOLD = { fontWeight: 520, fontVariationSettings: "'wght' 520" };
const FOCUS = "outline-none focus-visible:ring-3 focus-visible:ring-ring/30";
const TOOL = cn(
  "flex size-10 shrink-0 items-center justify-center rounded-[14px] text-zinc-600 transition-[color,background-color,scale] hover:scale-95 hover:text-zinc-950 data-active:bg-zinc-50 data-active:text-zinc-950",
  FOCUS,
);

/**
 * L'étage que la barre d'action gagne sur /play, au-dessus de la nav : un champ pour son pseudo et
 * « enter », puis, une fois entré, son pseudo à gauche (couleur, crayon) et les outils à droite (se
 * balader, coller un sticker, commenter).
 */
export function PlayBar({ className }: { className?: string }) {
  const { name, color, notice } = usePlayRoom();
  const t = useMessages().room;
  const ref = useRef<HTMLDivElement>(null);
  const [editing, setEditing] = useState(false);
  const naming = !name || editing;

  return (
    // Les palettes s'insèrent dans ce cadre et se calent sur lui : pas de flex, elles décaleraient la rangée.
    <div ref={ref} className={cn("relative min-w-[min(20rem,calc(100vw-2.75rem))]", className)}>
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
      <div className="flex items-center gap-1.5">
        <div
          className={cn(
            "flex h-10 min-w-0 flex-1 items-center rounded-[14px] transition-colors",
            naming ? "bg-zinc-50" : VISITOR_COLORS[color].soft,
          )}
        >
          <ColorPicker color={color} frame={ref} />
          {naming ? (
            <NameForm
              name={name}
              onDone={() => setEditing(false)}
              onEnter={(value) => {
                if (!playRoom.enter(value)) return;
                if (!name) posthog.capture("play_room_entered");
                setEditing(false);
              }}
            />
          ) : (
            <button
              type="button"
              title={t.rename}
              aria-label={`${t.rename} (${name})`}
              onClick={() => {
                playRoom.setTool({ kind: "move" });
                setEditing(true);
              }}
              className={cn("group flex h-full min-w-0 flex-1 items-center gap-2 rounded-[14px] pr-3 pl-1", FOCUS)}
              style={BOLD}
            >
              <span className="min-w-0 flex-1 truncate text-left text-base">{name}</span>
              <HugeiconsIcon
                icon={PencilEdit02Icon}
                size={16}
                strokeWidth={2}
                className="shrink-0 opacity-60 transition-opacity group-hover:opacity-100"
              />
            </button>
          )}
        </div>
        {naming ? (
          <motion.button
            type="submit"
            form={FORM_ID}
            {...PRESS}
            className="flex h-10 shrink-0 items-center gap-1.5 rounded-[14px] bg-main-50 px-3 text-base text-main-500"
            style={BOLD}
          >
            {t.enter}
            <HugeiconsIcon icon={ArrowMoveDownLeftIcon} size={15} strokeWidth={2} />
          </motion.button>
        ) : (
          <Tools frame={ref} />
        )}
      </div>
    </div>
  );
}

const FORM_ID = "play-name";

function NameForm({
  name,
  onEnter,
  onDone,
}: {
  /** Le pseudo à modifier ; `null` à la première entrée. */
  name: string | null;
  onEnter: (value: string) => void;
  onDone: () => void;
}) {
  const t = useMessages().room;
  const [draft, setDraft] = useState(name ?? "");
  return (
    <form
      id={FORM_ID}
      className="min-w-0 flex-1"
      onSubmit={(e) => {
        e.preventDefault();
        onEnter(draft);
      }}
    >
      <Input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") onDone();
        }}
        // Seulement quand on vient du crayon : sinon le clavier du téléphone s'ouvrirait en arrivant.
        autoFocus={name !== null}
        onFocus={(e) => e.target.select()}
        maxLength={LIMITS.name}
        placeholder={t.username}
        aria-label={t.username}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        className="h-10 rounded-[14px] border-0 bg-transparent pr-3 pl-1 text-zinc-950 placeholder:text-zinc-500 focus-visible:ring-0"
      />
    </form>
  );
}

/** Une palette au-dessus de la barre, calée sur un de ses bords. */
function Palette({
  frame,
  align,
  label,
  children,
}: {
  frame: RefObject<HTMLDivElement | null>;
  align: "start" | "end";
  label: string;
  children: ReactNode;
}) {
  return (
    <PopoverContent
      container={frame}
      anchor={frame}
      side="top"
      align={align}
      alignOffset={-9}
      sideOffset={20}
      aria-label={label}
      className={cn(
        "grid w-max grid-cols-4 gap-1 rounded-[24px] border border-border/60 bg-white p-2 shadow-md ring-0",
        "transition-[scale,translate,opacity] duration-300 ease-[cubic-bezier(0.34,1.45,0.64,1)]",
        "data-starting-style:translate-y-3 data-starting-style:scale-90 data-starting-style:opacity-0",
        "data-ending-style:translate-y-2 data-ending-style:scale-95 data-ending-style:opacity-0 data-ending-style:duration-150 data-ending-style:ease-in",
        "motion-reduce:transition-opacity",
      )}
    >
      {children}
    </PopoverContent>
  );
}

function PaletteItem({
  label,
  selected,
  onClick,
  children,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <motion.button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={selected}
      whileHover={{ scale: 1.08, rotate: -4 }}
      whileTap={{ scale: 0.9 }}
      transition={PRESS.transition}
      onClick={onClick}
      className={cn(
        "flex size-13 items-center justify-center rounded-[14px] hover:bg-zinc-50 aria-pressed:bg-zinc-100",
        FOCUS,
      )}
    >
      {children}
    </motion.button>
  );
}

/** Sa couleur, pour son curseur, son pseudo et ses commentaires. */
function ColorPicker({ color, frame }: { color: ColorId; frame: RefObject<HTMLDivElement | null> }) {
  const t = useMessages().room;
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label={`${t.color} (${t.colors[color]})`}
        title={t.color}
        className={cn("group flex size-10 shrink-0 items-center justify-center rounded-[14px]", FOCUS)}
      >
        <span
          className={cn(
            "size-5 rounded-[6px] transition-[scale,background-color] group-hover:scale-110",
            VISITOR_COLORS[color].solid,
          )}
        />
      </PopoverTrigger>
      <Palette frame={frame} align="start" label={t.color}>
        {COLOR_IDS.map((id) => (
          <PaletteItem
            key={id}
            label={t.colors[id]}
            selected={id === color}
            onClick={() => {
              playRoom.setColor(id);
              setOpen(false);
            }}
          >
            <span className={cn("size-8 rounded-[10px]", VISITOR_COLORS[id].solid)} />
          </PaletteItem>
        ))}
      </Palette>
    </Popover>
  );
}

function Tools({ frame }: { frame: RefObject<HTMLDivElement | null> }) {
  const { tool } = usePlayRoom();
  const t = useMessages().room;
  const [picking, setPicking] = useState(false);

  return (
    <motion.div
      className="flex shrink-0 items-center gap-1"
      initial={{ opacity: 0, x: 12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
    >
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
        <Palette frame={frame} align="end" label={t.sticker}>
          {STICKER_IDS.map((sticker) => (
            <PaletteItem
              key={sticker}
              label={sticker}
              selected={tool.kind === "sticker" && tool.sticker === sticker}
              onClick={() => {
                playRoom.setTool({ kind: "sticker", sticker });
                setPicking(false);
              }}
            >
              <PixelSticker id={sticker} className="size-9" />
            </PaletteItem>
          ))}
        </Palette>
      </Popover>
      <Tool
        icon={CommentAdd01Icon}
        label={t.comment}
        active={tool.kind === "comment"}
        onClick={() => playRoom.setTool({ kind: "comment" })}
      />
    </motion.div>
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
