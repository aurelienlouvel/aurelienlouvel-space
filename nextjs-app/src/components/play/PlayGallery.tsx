"use client";

import { useEffect } from "react";
import { ArrowLeft01Icon, ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useLocale } from "@/i18n/LocaleContext";
import { cn } from "@/lib/utils";
import { Stack, type StickerMedia } from "./PlaySticker";

/**
 * Les visuels du projet ouvert, dans le panneau : une vignette par visuel et deux flèches
 * (celles du clavier aussi). Le visuel choisi remplace celui de gauche.
 */
export function PlayGallery({
  slides,
  current,
  onSelect,
}: {
  slides: StickerMedia[];
  current: number;
  onSelect: (index: number) => void;
}) {
  const fr = useLocale() === "fr";
  const count = slides.length;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const step = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
      if (!step) return;
      e.preventDefault();
      onSelect((current + step + count) % count);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [current, count, onSelect]);

  const arrow = (step: -1 | 1, label: string) => (
    <button
      type="button"
      aria-label={label}
      onClick={() => onSelect((current + step + count) % count)}
      className="flex size-10 items-center justify-center rounded-full bg-zinc-50 text-zinc-600 transition-colors hover:bg-zinc-100"
    >
      <HugeiconsIcon icon={step < 0 ? ArrowLeft01Icon : ArrowRight01Icon} size={18} strokeWidth={1.75} />
    </button>
  );

  return (
    <div className="flex items-center justify-between gap-4" role="group" aria-label={fr ? "Galerie" : "Gallery"}>
      <div className="flex flex-wrap gap-2.5">
        {slides.map((slide, i) => (
          <button
            key={i}
            type="button"
            aria-label={fr ? `Visuel ${i + 1} sur ${count}` : `Visual ${i + 1} of ${count}`}
            aria-current={i === current}
            onClick={() => onSelect(i)}
            className={cn(
              "size-16 overflow-hidden rounded-[14px] bg-zinc-50 ring-offset-2 ring-offset-white transition-[opacity,box-shadow] duration-200",
              i === current ? "ring-2 ring-main-500" : "opacity-60 hover:opacity-100",
            )}
          >
            {slide.stack ? (
              <span className="relative block w-full" style={{ aspectRatio: slide.stack.ratio }}>
                <Stack stack={slide.stack} width={64} />
              </span>
            ) : slide.kind === "video" ? (
              <video src={`${slide.src}#t=0.1`} muted playsInline preload="metadata" className="size-full object-cover" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={slide.src}
                alt=""
                draggable={false}
                className={cn("size-full", slide.cutout && !slide.frame && !slide.rounded ? "object-contain p-1.5" : "object-cover")}
              />
            )}
          </button>
        ))}
      </div>
      <div className="flex shrink-0 gap-1.5">
        {arrow(-1, fr ? "Visuel précédent" : "Previous visual")}
        {arrow(1, fr ? "Visuel suivant" : "Next visual")}
      </div>
    </div>
  );
}
