"use client";

import { useRef } from "react";
import { usePathname } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { TranslateIcon } from "@hugeicons/core-free-icons";
import { LanguageLink } from "@/components/nav/LanguageLink";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/Popover";
import { useActionBar } from "@/contexts/ActionBarContext";
import { useLocale, useMessages } from "@/i18n/LocaleContext";
import { LOCALE_NAMES, LOCALES, stripLocale } from "@/i18n/locale";
import { cn } from "@/lib/utils";

/**
 * Choix de la langue, le seul du site : une icône fixe en bas à droite de toutes les pages
 * (`RootShell`), qui ouvre, au clic, une carte au-dessus d'elle. La carte reprend l'ActionBar : même surface, et la langue
 * active dans la même pastille que la page active, sans l'inclinaison.
 */
export function LanguageMenu() {
  const ref = useRef<HTMLDivElement>(null);
  const locale = useLocale();
  const label = useMessages().language;
  const pathname = stripLocale(usePathname());
  const { mode } = useActionBar();

  // L'éditeur occupe tout l'écran ; un projet ouvert dans /play a son panneau dans ce coin.
  if (pathname.startsWith("/play/edit") || (pathname === "/play" && mode === "project"))
    return null;

  return (
    // En mobile, juste au-dessus de l'ActionBar.
    <div
      ref={ref}
      className="fixed right-5 bottom-31 z-50 sm:right-10 sm:bottom-10"
      style={{ viewTransitionName: "language-menu" }}
    >
      <Popover>
        <PopoverTrigger
          aria-label={label}
          className="flex size-10 items-center justify-center rounded-full bg-stone-100 text-stone-400 outline-none transition-[scale,color,background-color] hover:scale-95 hover:bg-emerald-50 hover:text-emerald-500 focus-visible:ring-3 focus-visible:ring-ring/30 data-popup-open:bg-emerald-50 data-popup-open:text-emerald-500"
        >
          <HugeiconsIcon icon={TranslateIcon} size={18} strokeWidth={1.8} />
        </PopoverTrigger>
        <PopoverContent
          container={ref}
          // Le bouton rétrécit au survol : calée sur lui, la carte bougerait avec.
          anchor={ref}
          positionMethod="fixed"
          side="top"
          align="end"
          sideOffset={12}
          aria-label={label}
          className={cn(
            "w-auto rounded-[24px] border border-border/60 bg-white p-2 shadow-md ring-0",
            "transition-[scale,translate,opacity] duration-300 ease-[cubic-bezier(0.34,1.45,0.64,1)]",
            "data-starting-style:translate-y-3 data-starting-style:scale-90 data-starting-style:opacity-0",
            "data-ending-style:translate-y-2 data-ending-style:scale-95 data-ending-style:opacity-0 data-ending-style:duration-150 data-ending-style:ease-in",
            "motion-reduce:transition-opacity",
          )}
        >
          <ul className="flex flex-col gap-1">
            {LOCALES.map((l) => (
              <li key={l}>
                <LanguageLink
                  language={l}
                  className={cn(
                    "flex h-11 items-center justify-center rounded-[14px] px-5 text-base outline-none transition-all focus-visible:ring-3 focus-visible:ring-ring/30",
                    l === locale
                      ? "bg-zinc-50 font-semibold text-zinc-950"
                      : "text-zinc-600 hover:scale-[0.98] hover:text-zinc-950",
                  )}
                >
                  {LOCALE_NAMES[l]}
                </LanguageLink>
              </li>
            ))}
          </ul>
        </PopoverContent>
      </Popover>
    </div>
  );
}
