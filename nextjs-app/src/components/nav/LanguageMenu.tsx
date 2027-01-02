"use client";

import { useRef } from "react";
import { usePathname } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowDown01Icon, Globe02Icon } from "@hugeicons/core-free-icons";
import { LanguageLink } from "@/components/nav/LanguageLink";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/Popover";
import { useActionBar } from "@/contexts/ActionBarContext";
import { useLocale, useMessages } from "@/i18n/LocaleContext";
import { LOCALE_NAMES, LOCALES, stripLocale } from "@/i18n/locale";
import { cn } from "@/lib/utils";

/**
 * Choix de la langue, le seul du site : un bouton à contour fin (globe, langue en toutes lettres,
 * chevron) en bas à droite, à la fin de chaque page (`PageShell`, `PlayPage`) et jamais fixe à
 * l'écran, qui ouvre, au clic, une carte au-dessus de lui. La carte reprend l'ActionBar : même
 * surface, et la langue active dans la même pastille que la page active, sans l'inclinaison.
 */
export function LanguageMenu() {
  const ref = useRef<HTMLDivElement>(null);
  const locale = useLocale();
  const label = useMessages().language;
  const onPlay = stripLocale(usePathname()) === "/play";
  const { mode } = useActionBar();

  // Un projet ouvert dans /play a son panneau dans ce coin.
  if (onPlay && mode === "project") return null;

  return (
    // Page défilée jusqu'au bout : tout en bas, plus bas que l'ActionBar, comme `Copyright`.
    // Sur téléphone, centré au-dessus de la barre, sous le copyright ; le cadre a la largeur de la carte.
    // De `sm` à `xl`, le cadre monte jusqu'en haut de la barre (112 px) : la carte, calée sur lui, s'ouvre
    // au-dessus d'elle et non derrière.
    <div
      ref={ref}
      data-language-menu
      className="pointer-events-none absolute bottom-36 left-1/2 z-10 flex h-8 w-32 -translate-x-1/2 items-end justify-center *:pointer-events-auto sm:right-10 sm:bottom-3 sm:left-auto sm:h-25 sm:w-auto sm:translate-x-0 xl:bottom-5 xl:h-9"
    >
      <Popover>
        <PopoverTrigger
          aria-label={`${label}: ${LOCALE_NAMES[locale]}`}
          className="group relative flex h-8 items-center gap-1.5 rounded-[12px] border border-border bg-white px-2.5 text-xs font-semibold text-zinc-600 outline-none transition-[scale] after:absolute after:-inset-1.5 hover:scale-95 focus-visible:ring-3 focus-visible:ring-ring/30 xl:h-9 xl:rounded-[14px] xl:px-3 xl:text-sm"
          style={{ fontVariationSettings: "'wght' 600" }}
        >
          <HugeiconsIcon icon={Globe02Icon} strokeWidth={1.8} className="size-3.5 xl:size-4" />
          {LOCALE_NAMES[locale]}
          <HugeiconsIcon
            icon={ArrowDown01Icon}
            strokeWidth={2}
            className="size-3.5 transition-[rotate] duration-200 group-data-popup-open:rotate-180 motion-reduce:transition-none xl:size-4"
          />
        </PopoverTrigger>
        <PopoverContent
          container={ref}
          // Le bouton rétrécit au survol : calée sur lui, la carte bougerait avec.
          anchor={ref}
          side="top"
          align="end"
          sideOffset={12}
          aria-label={label}
          className={cn(
            "w-auto min-w-(--anchor-width) rounded-[24px] border border-border/60 bg-white p-2 shadow-md ring-0",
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
