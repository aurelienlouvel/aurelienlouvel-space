"use client";

import { useEffect, useRef, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { TranslateIcon } from "@hugeicons/core-free-icons";
import { LanguageCard } from "@/components/nav/LanguageCard";
import { Popover, PopoverTrigger } from "@/components/ui/Popover";
import { useLocale, useMessages } from "@/i18n/LocaleContext";
import { isLanguageSwapping } from "@/lib/language-swap";
import { cn } from "@/lib/utils";

/** L'indice de la première visite : quand le logo se retourne, et pour combien de temps (ms). */
const HINT_DELAY = 1800;
const HINT_MS = 1400;
const HINT_KEY = "language-hint";

/**
 * Le logo de l'ActionBar est aussi le choix de la langue. Au survol, il roule vers le haut
 * et laisse la place à l'icône de traduction des pages projet, avec la langue en cours ; au
 * clic, la carte des langues s'ouvre au-dessus. Sans survol (tactile), rien ne le dirait :
 * il se retourne donc une fois tout seul, à la première page de la visite.
 */
export function LogoLanguageMenu() {
  const ref = useRef<HTMLDivElement>(null);
  const locale = useLocale();
  const label = useMessages().language;
  const [open, setOpen] = useState(false);
  const [hint, setHint] = useState(false);

  useEffect(() => {
    // Celui qui vient de changer de langue sait où elle se trouve.
    if (isLanguageSwapping()) return;
    let end: ReturnType<typeof setTimeout>;
    const start = setTimeout(() => {
      try {
        if (sessionStorage.getItem(HINT_KEY)) return;
        sessionStorage.setItem(HINT_KEY, "1");
      } catch {
        return;
      }
      setHint(true);
      end = setTimeout(() => setHint(false), HINT_MS);
    }, HINT_DELAY);
    return () => {
      clearTimeout(start);
      clearTimeout(end);
    };
  }, []);

  const face =
    "transition-[translate,opacity] duration-300 ease-[cubic-bezier(0.34,1.3,0.64,1)] motion-reduce:transition-opacity";
  const flipped = open || hint;

  return (
    <div ref={ref} className="shrink-0">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          aria-label={label}
          className="group flex h-11 cursor-pointer items-center rounded-[14px] pl-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/30"
        >
          <span className="relative block h-6 overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.png"
              alt=""
              width={640}
              height={240}
              className={cn(
                "my-0.5 h-5 w-auto",
                face,
                "group-hover:-translate-y-7 group-hover:opacity-0 group-focus-visible:-translate-y-7 group-focus-visible:opacity-0",
                flipped && "-translate-y-7 opacity-0",
              )}
            />
            <span
              aria-hidden="true"
              className={cn(
                "absolute inset-0 flex translate-y-7 items-center justify-center gap-1.5 text-base font-medium text-emerald-500 opacity-0",
                face,
                "group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100",
                flipped && "translate-y-0 opacity-100",
              )}
            >
              <HugeiconsIcon icon={TranslateIcon} size={18} strokeWidth={1.8} />
              {locale}
            </span>
          </span>
        </PopoverTrigger>
        {/* Au-dessus de la barre : le logo est à 10 px de son bord haut. */}
        <LanguageCard anchor={ref} align="start" alignOffset={-8} sideOffset={22} />
      </Popover>
    </div>
  );
}
