"use client";

import { useEffect, useRef } from "react";
import { motion, type Variants } from "motion/react";
import { Calendar02Icon, UserMultipleIcon } from "@hugeicons/core-free-icons";
import { DateAgo } from "@/components/blocks/DateAgo";
import { MatesBlock } from "@/components/blocks/MatesBlock";
import { MetaLabel } from "@/components/blocks/MetaLabel";
import { RoleBlock } from "@/components/blocks/RoleBlock";
import { Tag } from "@/components/primitives/Tag";
import { daSpectrumRgb } from "@/lib/da";
import { formatMonth } from "@/lib/date-utils";
import { paletteFromImageUrl, type RGB } from "@/lib/dominant-color";
import type { Mate, PlayArtifact } from "@/sanity/queries";
import { PanelPixels } from "./PanelPixels";
import type { FocusFrame } from "./play-frame";

/** Le rose, le lilas et le ciel de la DA, tant que le PNG n'a pas donné ses couleurs. */
const FALLBACK: RGB[] = [daSpectrumRgb(0.5), daSpectrumRgb(0.25), daSpectrumRgb(0)];

const EASE = [0.16, 1, 0.3, 1] as const;

/** La modale sort du bout du trait : elle grandit depuis le côté où il arrive. */
const PANEL: Variants = {
  hidden: (wide: boolean) => ({ opacity: 0, scale: 0.86, ...(wide ? { x: 36 } : { y: 36 }) }),
  visible: {
    opacity: 1,
    scale: 1,
    x: 0,
    y: 0,
    transition: {
      type: "spring",
      stiffness: 320,
      damping: 24,
      delay: 0.16,
      opacity: { duration: 0.18, delay: 0.16 },
      staggerChildren: 0.045,
      delayChildren: 0.22,
    },
  },
  exit: (wide: boolean) => ({
    opacity: 0,
    scale: 0.94,
    ...(wide ? { x: 24 } : { y: 24 }),
    transition: { duration: 0.18, ease: EASE },
  }),
};

const ITEM: Variants = {
  hidden: { opacity: 0, y: 14 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: EASE } },
};

/** Les infos du projet ouvert, reliées à son PNG par le trait (`play-engine.ts`). */
export function PlayPanel({
  artifact,
  image,
  frame,
}: {
  artifact: PlayArtifact;
  /** Image dont les pixels du coin prennent les couleurs. */
  image: string | null;
  frame: FocusFrame;
}) {
  const paletteRef = useRef<RGB[]>(FALLBACK);
  useEffect(() => {
    paletteRef.current = FALLBACK;
    if (!image) return;
    let cancelled = false;
    paletteFromImageUrl(image).then((palette) => {
      if (palette && !cancelled) paletteRef.current = palette;
    });
    return () => {
      cancelled = true;
    };
  }, [image]);

  const { title, tags, roles, description, contributors, startDate, endDate } = artifact;
  const { wide, panel } = frame;
  const start = startDate ? formatMonth(startDate) : null;
  const end = endDate ? formatMonth(endDate) : "Present";
  // Sans rôles, mates ni dates, la description finit la modale : on lui garde la place des pixels dessous.
  const textOnly = !roles?.length && !contributors?.length && !start;

  return (
    <div
      className={`pointer-events-none fixed z-30 flex justify-center ${wide ? "items-center" : "items-start"}`}
      style={{ left: panel.x, top: panel.y, width: panel.w, height: panel.h }}
    >
      <motion.aside
        data-play-panel=""
        role="dialog"
        aria-label={title}
        custom={wide}
        variants={PANEL}
        initial="hidden"
        animate="visible"
        exit="exit"
        className="pointer-events-auto relative flex max-h-full w-full flex-col overflow-hidden rounded-[28px] border border-border/60 bg-white shadow-md select-none"
        style={{ transformOrigin: wide ? "0 72px" : "50% 0" }}
      >
        {/* Sur mobile, la modale est trop courte : les pixels passeraient sous le texte. */}
        {wide && <PanelPixels paletteRef={paletteRef} />}
        <div
          className={`relative flex min-h-0 touch-pan-y flex-col gap-5 overflow-y-auto overscroll-contain p-6 lg:gap-6 lg:p-9 ${wide && textOnly ? "pb-28 lg:pb-32" : ""}`}
        >
          <motion.h1
            variants={ITEM}
            className="text-2xl font-semibold tracking-tight text-balance text-zinc-900 lg:text-4xl"
          >
            {title}
          </motion.h1>

          {tags && tags.length > 0 && (
            <motion.div variants={ITEM} className="flex flex-wrap gap-2">
              {tags.map((tag) => (
                <Tag key={tag._id} name={tag.name} color={tag.color} icon={tag.icon} />
              ))}
            </motion.div>
          )}

          {description && (
            <motion.p
              variants={ITEM}
              className="text-base leading-relaxed whitespace-pre-line text-zinc-700"
            >
              {description}
            </motion.p>
          )}

          {roles && roles.length > 0 && (
            <motion.div variants={ITEM}>
              <RoleBlock roles={roles} />
            </motion.div>
          )}

          {((contributors && contributors.length > 0) || start) && (
            <div className="flex flex-wrap items-start gap-x-10 gap-y-6">
              {contributors && contributors.length > 0 && (
                <motion.div variants={ITEM} className="relative z-10">
                  <MetaLabel icon={UserMultipleIcon} className="mb-1">
                    mates
                  </MetaLabel>
                  <MatesBlock mates={contributors as unknown as Mate[]} size="lg" />
                </motion.div>
              )}
              {start && startDate && (
                <motion.div variants={ITEM}>
                  <MetaLabel icon={Calendar02Icon}>timeline</MetaLabel>
                  <DateAgo date={endDate ?? startDate} ongoing={!endDate}>
                    <p className="text-lg font-semibold whitespace-nowrap text-stone-700">
                      {start}
                      {start !== end && (
                        <>
                          <span className="px-2 text-stone-400">→</span>
                          {end}
                        </>
                      )}
                    </p>
                  </DateAgo>
                </motion.div>
              )}
            </div>
          )}
        </div>
      </motion.aside>
    </div>
  );
}
