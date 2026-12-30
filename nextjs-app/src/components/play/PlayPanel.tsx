"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { motion, type Variants } from "motion/react";
import { Calendar02Icon, UserMultipleIcon } from "@hugeicons/core-free-icons";
import { DateAgo } from "@/components/blocks/DateAgo";
import { MatesBlock } from "@/components/blocks/MatesBlock";
import { MetaLabel } from "@/components/blocks/MetaLabel";
import { RoleBlock } from "@/components/blocks/RoleBlock";
import { Tag } from "@/components/primitives/Tag";
import { daSpectrumRgb } from "@/lib/da";
import { useLocale, useMessages } from "@/i18n/LocaleContext";
import { formatMonth } from "@/lib/date-utils";
import { paletteFromImageUrl, type RGB } from "@/lib/dominant-color";
import type { Mate, PlayArtifact } from "@/sanity/queries";
import { PanelPixels } from "./PanelPixels";
import type { FocusFrame } from "./play-frame";

/** Le rose, le lilas et le ciel de la DA, tant que le PNG n'a pas donné ses couleurs. */
const FALLBACK: RGB[] = [daSpectrumRgb(0.5), daSpectrumRgb(0.25), daSpectrumRgb(0)];

/** Réduction maximale du contenu du side panel quand il dépasse. */
const MIN_ZOOM = 0.6;

const EASE = [0.16, 1, 0.3, 1] as const;

/** Le panneau glisse depuis le bord de l'écran, puis son contenu monte. */
const PANEL: Variants = {
  hidden: (wide: boolean) => ({ opacity: 0, ...(wide ? { x: 48 } : { y: 48 }) }),
  visible: {
    opacity: 1,
    x: 0,
    y: 0,
    transition: { duration: 0.4, ease: EASE, staggerChildren: 0.04, delayChildren: 0.05 },
  },
  exit: (wide: boolean) => ({
    opacity: 0,
    ...(wide ? { x: 32 } : { y: 32 }),
    transition: { duration: 0.22, ease: EASE },
  }),
};

const ITEM: Variants = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: EASE } },
};

/** Une teinte un peu délavée : le halo reste léger. */
const halo = (c: RGB, alpha: number) =>
  `rgb(${c.map((v) => Math.round(255 + (v - 255) * 0.75)).join(" ")} / ${alpha})`;

/**
 * Le fond du panneau : trois halos aux couleurs du PNG ouvert, qui dérivent lentement autour du
 * coin bas droit. Le haut reste blanc, là où vit le texte.
 */
function panelHalo([c0, c1, c2]: RGB[], t: number): string {
  const x1 = 100 + 6 * Math.sin(t * 0.37);
  const y1 = 100 + 5 * Math.cos(t * 0.29 + 1.1);
  const x2 = 96 + 8 * Math.cos(t * 0.31 + 2);
  const y2 = 66 + 8 * Math.sin(t * 0.43 + 0.4);
  const x3 = 74 + 9 * Math.sin(t * 0.23 + 4);
  const y3 = 100 + 5 * Math.cos(t * 0.35 + 2.7);
  return [
    "linear-gradient(to bottom, rgb(255 255 255) 0%, rgb(255 255 255 / 0.85) 24%, rgb(255 255 255 / 0) 62%)",
    `radial-gradient(158% 112% at ${x1}% ${y1}%, ${halo(c0, 0.65)} 0%, transparent 72%)`,
    `radial-gradient(112% 104% at ${x2}% ${y2}%, ${halo(c1, 0.55)} 0%, transparent 74%)`,
    `radial-gradient(115% 83% at ${x3}% ${y3}%, ${halo(c2, 0.52)} 0%, transparent 76%)`,
  ].join(",");
}

/** Les infos du projet ouvert, dans un side panel (feuille basse sur mobile). */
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

  const asideRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = asideRef.current;
    if (!el) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let shown = FALLBACK;
    const tick = (now: number) => {
      // Les couleurs du PNG arrivent en fondu une fois lues.
      shown = shown.map((c, i) => c.map((v, k) => v + (paletteRef.current[i][k] - v) * 0.08) as RGB);
      el.style.backgroundImage = panelHalo(shown, calm ? 0 : (now / 1000) * 1.8);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  // Le side panel ne défile pas : un contenu trop long pour l'écran rétrécit jusqu'à tenir.
  const contentRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    el.style.zoom = "";
    if (!frame.wide) return;
    for (let zoom = 1; zoom >= MIN_ZOOM && el.getBoundingClientRect().height > frame.panel.h; zoom -= 0.04) {
      el.style.zoom = zoom.toFixed(2);
    }
  }, [artifact, frame]);

  const { title, tags, roles, description, contributors, startDate, endDate } = artifact;
  const { wide, panel } = frame;
  const locale = useLocale();
  const t = useMessages().project;
  const start = startDate ? formatMonth(startDate, locale) : null;
  const end = endDate ? formatMonth(endDate, locale) : t.present;

  return (
    <div
      className="pointer-events-none fixed z-30"
      style={{ left: panel.x, top: panel.y, width: panel.w, height: panel.h }}
    >
      <motion.aside
        ref={asideRef}
        data-play-panel=""
        role="dialog"
        aria-label={title}
        custom={wide}
        variants={PANEL}
        initial="hidden"
        animate="visible"
        exit="exit"
        className={`pointer-events-auto relative size-full overflow-hidden border border-zinc-200/80 bg-white select-none ${
          wide ? "rounded-tl-[40px] border-r-0 border-b-0" : "rounded-t-[28px] border-b-0"
        }`}
      >
        {/* Sur mobile, le panneau est trop court : les pixels passeraient sous le texte. */}
        {wide && <PanelPixels paletteRef={paletteRef} />}
        <div
          className={`relative h-full ${wide ? "overflow-hidden" : "touch-pan-y overflow-y-auto overscroll-contain"}`}
        >
          <div
            ref={contentRef}
            className={`flex flex-col gap-6 px-6 pt-8 sm:px-10 ${wide ? "pb-12 lg:px-12 lg:pt-12" : "pb-32"}`}
          >
            <motion.h1
              variants={ITEM}
              className="text-3xl font-semibold tracking-tight text-balance text-zinc-900 sm:text-4xl lg:text-5xl"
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

            <div className="flex flex-col gap-7 border-t border-zinc-900/10 pt-7">
              {roles && roles.length > 0 && (
                <motion.div variants={ITEM}>
                  <RoleBlock roles={roles} />
                </motion.div>
              )}

              {description && (
                <motion.p
                  variants={ITEM}
                  className="text-base sm:text-lg leading-relaxed whitespace-pre-line text-zinc-700"
                >
                  {description}
                </motion.p>
              )}

              {((contributors && contributors.length > 0) || start) && (
                <div className="flex flex-wrap items-start gap-x-10 gap-y-6">
                  {contributors && contributors.length > 0 && (
                    <motion.div variants={ITEM} className="relative z-10">
                      <MetaLabel icon={UserMultipleIcon} className="mb-1">
                        {t.mates}
                      </MetaLabel>
                      <MatesBlock mates={contributors as unknown as Mate[]} size="lg" />
                    </motion.div>
                  )}
                  {start && startDate && (
                    <motion.div variants={ITEM}>
                      <MetaLabel icon={Calendar02Icon}>{t.timeline}</MetaLabel>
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
          </div>
        </div>
      </motion.aside>
    </div>
  );
}
