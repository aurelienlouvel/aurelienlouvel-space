"use client";

import { useRef } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { TranslateIcon } from "@hugeicons/core-free-icons";
import { LanguageCard } from "@/components/nav/LanguageCard";
import { Popover, PopoverTrigger } from "@/components/ui/Popover";
import { useMessages } from "@/i18n/LocaleContext";

/**
 * Choix de la langue des pages projet, où l'ActionBar n'a pas le logo : une icône qui
 * ouvre, au clic, la carte des langues. Ailleurs, ce sont les bulles du logo (`LogoBubbles`).
 */
export function LanguageMenu() {
  const ref = useRef<HTMLDivElement>(null);

  return (
    <div ref={ref}>
      <Popover>
        <PopoverTrigger
          aria-label={useMessages().language}
          className="flex size-10 items-center justify-center rounded-full bg-stone-100 text-stone-400 outline-none transition-[scale,color,background-color] hover:scale-95 hover:bg-emerald-50 hover:text-emerald-500 focus-visible:ring-3 focus-visible:ring-ring/30 data-popup-open:bg-emerald-50 data-popup-open:text-emerald-500"
        >
          <HugeiconsIcon icon={TranslateIcon} size={18} strokeWidth={1.8} />
        </PopoverTrigger>
        <LanguageCard anchor={ref} positionMethod="fixed" align="end" sideOffset={12} />
      </Popover>
    </div>
  );
}
