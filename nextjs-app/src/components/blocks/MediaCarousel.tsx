"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft01Icon,
  ArrowRight01Icon,
} from "@hugeicons/core-free-icons";
import type { MediaItem } from "@/sanity/queries";
import { RoundButton } from "@/components/project/RoundButton";
import { MediaCell, nativeRatio } from "@/components/blocks/MediaBlock";
import { useLocale } from "@/i18n/LocaleContext";

const GAP = 16;

/** Part de la colonne qu'occupe un média 16:9 (oré, 30/12 : visuels moins hauts) */
const SCALE = 0.72;

/** Un média du carrousel, avec en option un texte riche et des raccourcis sous la légende */
export type CarouselItem = MediaItem & {
  /** Remplace la description texte (ex. texte riche d'une fonctionnalité) */
  body?: ReactNode;
  /** Raccourcis ou interactions, ex. « ⌘+Click », « ⌥+L », « Hover » */
  shortcuts?: string[] | null;
  /** Cadre commun : le visuel y est recadré (cover) ou montré en entier (contain) */
  fit?: "cover" | "contain";
};

/** Un raccourci en touches : « ⌘+Click » donne deux touches séparées par un + */
function Shortcut({ value }: { value: string }) {
  const keys = value.split("+").map((k) => k.trim()).filter(Boolean);
  return (
    <span className="inline-flex items-center gap-1">
      {keys.map((k, i) => (
        <span key={i} className="inline-flex items-center gap-1">
          {i > 0 && <span aria-hidden className="text-sm text-zinc-400">+</span>}
          <kbd className="inline-flex h-8 min-w-8 items-center justify-center rounded-[10px] bg-zinc-100 px-2.5 font-mono text-sm font-[560] text-zinc-600 [--font-wght:560]">
            {k}
          </kbd>
        </span>
      ))}
    </span>
  );
}

/**
 * Carrousel de médias réutilisable : tous les items à la même hauteur, la piste
 * part de la colonne de texte et s'étend jusqu'aux deux bords de l'écran : en défilant, les médias passent sous la marge gauche sans être coupés. Deux
 * flèches, en haut à droite du bloc, font défiler d'un média à la fois ; le
 * glisser (trackpad, doigt) marche aussi, avec un aimant sur chaque média.
 * Titre du bloc et légende de chaque média (titre + description) facultatifs :
 * de quoi présenter des features, des sections de site ou des interfaces.
 */
export function MediaCarousel({
  items,
  title,
}: {
  items: CarouselItem[];
  /** Titre facultatif, en haut à gauche, en face des flèches */
  title?: string | null;
}) {
  const fr = useLocale() === "fr";
  const rootRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(0); // largeur de la colonne
  const [bleed, setBleed] = useState(0); // espace entre la colonne et le bord droit
  const [bleedL, setBleedL] = useState(0); // espace entre le bord gauche et la colonne
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(true);

  // Mesure de la colonne et des marges jusqu'aux bords de l'écran : la piste
  // s'étend d'un bord à l'autre, le premier média calé sur la colonne.
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      setW(r.width);
      setBleed(Math.max(0, document.documentElement.clientWidth - r.right));
      setBleedL(Math.max(0, r.left));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  const update = useCallback(() => {
    const t = trackRef.current;
    if (!t) return;
    setCanPrev(t.scrollLeft > 4);
    setCanNext(t.scrollLeft + t.clientWidth < t.scrollWidth - 4);
  }, []);

  useEffect(update, [update, W, bleed, bleedL]);

  // Défile jusqu'au média suivant (ou précédent) non entièrement visible.
  const step = (dir: 1 | -1) => {
    const t = trackRef.current;
    if (!t) return;
    const cells = Array.from(t.children) as HTMLElement[];
    const x = t.scrollLeft;
    const target =
      dir === 1
        ? cells.find((c) => c.offsetLeft - bleedL > x + 4)
        : [...cells].reverse().find((c) => c.offsetLeft - bleedL < x - 4);
    t.scrollTo({ left: target ? target.offsetLeft - bleedL : dir === 1 ? t.scrollWidth : 0, behavior: "smooth" });
  };

  // Hauteur commune : un média 16:9 fait SCALE de la colonne (oré, 30/12 :
  // visuels moins hauts), sans dépasser 88 % de l'écran, pour laisser voir
  // le suivant sur téléphone. Les flèches s'alignent sur son bord droit.
  const vw = bleedL + W + bleed;
  // Sur téléphone, le média garde toute la place : le texte dessous resterait trop étroit.
  const mediaW = Math.min(W, vw * 0.88) * (vw < 640 ? 1 : SCALE);
  // Sur téléphone, le média prend toute la largeur dans le format du premier.
  const h = W ? mediaW / (vw < 640 && items.length ? nativeRatio(items[0]) : 16 / 9) : 0;
  // Les flèches et la fin de la piste s'alignent sur le bord droit du premier
  // média, quel que soit son format.
  const alignW = items.length ? Math.min(W, nativeRatio(items[0]) * h) : mediaW;

  return (
    <div ref={rootRef} className="w-full">
      <div
        className="mb-4 flex items-end justify-between gap-6 sm:max-w-(--media-w)"
        style={{ "--media-w": alignW ? `${alignW}px` : "100%" } as React.CSSProperties}
      >
        {title ? (
          <h3 className="pb-1.5 leading-9 text-balance sm:pb-3">{title}</h3>
        ) : (
          <span />
        )}
        <div className="flex shrink-0 gap-2">
          <RoundButton
            icon={ArrowLeft01Icon}
            aria-label={fr ? "Média précédent" : "Previous media"}
            disabled={!canPrev}
            onClick={() => step(-1)}
          />
          <RoundButton
            icon={ArrowRight01Icon}
            aria-label={fr ? "Média suivant" : "Next media"}
            disabled={!canNext}
            onClick={() => step(1)}
          />
        </div>
      </div>
      {W > 0 && (
        <div
          ref={trackRef}
          onScroll={update}
          className="relative flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          style={{
            gap: GAP,
            marginLeft: -bleedL,
            paddingLeft: bleedL,
            scrollPaddingLeft: bleedL,
            marginRight: -bleed,
            paddingRight: bleed + W - alignW,
          }}
        >
          {items.map((item) => (
            <div
              key={item._key}
              className="snap-start"
              style={{ width: nativeRatio(item) * h, flexShrink: 0 }}
            >
              <MediaCell item={item} height={h} hideCaption fit={item.fit} />
              {(item.caption || item.description || item.body || item.shortcuts?.length) && (
                <div className="mt-6 flex max-w-3xl flex-col gap-2 pr-6 text-left tracking-tight">
                  {/* Même échelle que le texte des articles (text-block, 2xl) */}
                  {item.caption && (
                    <p className="text-2xl font-[640] text-zinc-800 [--font-wght:640]">
                      {item.caption}
                    </p>
                  )}
                  {item.body ? (
                    <div className="flex max-w-md flex-col gap-2 text-xl font-[520] text-balance text-zinc-500 [--font-wght:520]">
                      {item.body}
                    </div>
                  ) : (
                    item.description && (
                      <p className="max-w-[39rem] text-xl font-[520] text-balance text-zinc-500 [--font-wght:520]">
                        {item.description}
                      </p>
                    )
                  )}
                  {item.shortcuts && item.shortcuts.length > 0 && (
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
                      {item.shortcuts.map((s, j) => (
                        <Shortcut key={j} value={s} />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
