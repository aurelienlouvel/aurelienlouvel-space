"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowLeft01Icon,
  ArrowRight01Icon,
} from "@hugeicons/core-free-icons";
import type { MediaItem } from "@/sanity/queries";
import { Button } from "@/components/ui/Button";
import { MediaCell, nativeRatio } from "@/components/blocks/MediaBlock";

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

  // Hauteur commune : un média 16:9 occupe ~70 % de la colonne (88 % sur téléphone).
  const h = W ? (W * (W < 560 ? 0.88 : 0.7)) / (16 / 9) : 0;

  return (
    <div ref={rootRef} className="w-full">
      <div className="mb-6 flex items-center justify-between gap-6">
        {title ? <h3>{title}</h3> : <span />}
        <div className="flex shrink-0 gap-2">
        <Button
          variant="outline"
          size="icon"
          aria-label="Média précédent"
          disabled={!canPrev}
          onClick={() => step(-1)}
        >
          <HugeiconsIcon icon={ArrowLeft01Icon} />
        </Button>
        <Button
          variant="outline"
          size="icon"
          aria-label="Média suivant"
          disabled={!canNext}
          onClick={() => step(1)}
        >
          <HugeiconsIcon icon={ArrowRight01Icon} />
        </Button>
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
            paddingRight: bleed,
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
                <div className="mt-4 flex max-w-xl flex-col gap-1 pr-4 text-left">
                  {item.caption && (
                    <p className="text-base font-semibold text-stone-900">
                      {item.caption}
                    </p>
                  )}
                  {item.description && (
                    <p className="text-sm text-stone-500">{item.description}</p>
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
