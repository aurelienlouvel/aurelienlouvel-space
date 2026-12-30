"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft01Icon,
  ArrowRight01Icon,
} from "@hugeicons/core-free-icons";
import type { MediaItem } from "@/sanity/queries";
import { RoundButton } from "@/components/project/RoundButton";
import { MediaCell, nativeRatio } from "@/components/blocks/MediaBlock";
import { useLocale } from "@/i18n/LocaleContext";

const GAP = 16;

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
  items: MediaItem[];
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

  // Hauteur commune : un média 16:9 fait 90 % de la colonne (oré, 30/12 :
  // « baisse un peu la hauteur »), sans dépasser 88 % de l'écran, pour
  // laisser voir le suivant sur téléphone.
  const vw = bleedL + W + bleed;
  const mediaW = Math.min(W, vw * 0.88) * 0.9;
  const h = W ? mediaW / (16 / 9) : 0;

  return (
    <div ref={rootRef} className="w-full">
      <div className="mb-4 flex items-end justify-between gap-6 sm:max-w-[min(90%,79.2vw)]">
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
            paddingRight: bleed + W - mediaW,
          }}
        >
          {items.map((item) => (
            <div
              key={item._key}
              className="snap-start"
              style={{ width: nativeRatio(item) * h, flexShrink: 0 }}
            >
              <MediaCell item={item} height={h} hideCaption />
              {(item.caption || item.description) && (
                <div className="mt-6 flex max-w-3xl flex-col gap-2 pr-6 text-left tracking-tight">
                  {/* Même échelle que le texte des articles (text-block, 2xl) */}
                  {item.caption && (
                    <p className="text-2xl font-[640] text-zinc-800 [--font-wght:640]">
                      {item.caption}
                    </p>
                  )}
                  {item.description && (
                    <p className="text-xl font-[520] text-pretty text-zinc-500 [--font-wght:520]">
                      {item.description}
                    </p>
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
