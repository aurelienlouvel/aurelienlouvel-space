"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/Popover";
import { useMessages } from "@/i18n/LocaleContext";
import { scrollToElement } from "@/lib/scroll";
import type { TocEntry } from "@/lib/sections";
import { cn } from "@/lib/utils";

/** `icon` est rendu côté serveur : le jeu d'icônes entier reste hors du bundle. */
type Entry = Omit<TocEntry, "icon"> & { icon: ReactNode };

/** Hauteur de la ligne de lecture : la section active est la dernière qui l'a passée. */
const READING_LINE = 0.4;

/** Section en cours de lecture, suivie sur le container de scroll de la page. */
function useActiveSection(
  ref: React.RefObject<HTMLElement | null>,
  entries: Entry[],
) {
  const [activeId, setActiveId] = useState(entries[0]?.id);

  useEffect(() => {
    const scroller = ref.current?.closest(".page-shell");
    if (!scroller) return;

    const update = () => {
      const line = scroller.clientHeight * READING_LINE;
      const atEnd =
        scroller.scrollTop > 0 &&
        scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2;
      let current = entries[0]?.id;
      for (const { id } of entries) {
        const top = document.getElementById(id)?.getBoundingClientRect().top;
        if (top !== undefined && (atEnd || top <= line)) current = id;
      }
      setActiveId(current);
    };

    update();
    scroller.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      scroller.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [ref, entries]);

  return activeId;
}

/**
 * Table des matières de la page projet : un trait par section, qui s'ouvre en
 * carte au survol (au toucher ou au clavier aussi). La carte entre par la droite,
 * se cale sur le coin haut droit des traits, et repart par la droite. Absente
 * quand il n'y a pas au moins deux sections titrées.
 */
export function TableOfContents({ entries }: { entries: Entry[] }) {
  const ref = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false);
  const activeId = useActiveSection(ref, entries);
  const label = useMessages().project.contents;

  if (entries.length < 2) return null;

  return (
    <nav ref={ref} aria-label={label}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          openOnHover
          delay={0}
          closeDelay={120}
          aria-label={label}
          className="flex flex-col gap-3 rounded-lg py-3 pl-4 outline-none transition-opacity duration-200 focus-visible:ring-3 focus-visible:ring-ring/30 data-popup-open:opacity-0"
        >
          {entries.map(({ id }) => (
            <span
              key={id}
              className={cn(
                "h-0.5 w-4 rounded-full transition-colors",
                id === activeId ? "bg-stone-800" : "bg-stone-200",
              )}
            />
          ))}
        </PopoverTrigger>
        {/* Dans la page, et non dans <body> : la molette au-dessus de la carte
            continue de faire défiler la page. */}
        <PopoverContent
          container={ref}
          positionMethod="fixed"
          side="left"
          align="start"
          // La carte recouvre les traits, bord droit sur bord droit.
          sideOffset={({ anchor }) => -anchor.width}
          className={cn(
            "w-60 p-3",
            // Des transitions, pas des keyframes : ressortir en cours de route
            // repart d'où la carte se trouve. Départ hors de l'écran, au-delà de
            // la marge de la page.
            "transition-[translate,opacity] duration-450 ease-[cubic-bezier(0.22,1,0.36,1)]",
            "data-starting-style:translate-x-[calc(100%+2.5rem)] data-starting-style:opacity-0",
            "data-ending-style:pointer-events-none data-ending-style:translate-x-[calc(100%+2.5rem)] data-ending-style:opacity-0 data-ending-style:duration-300 data-ending-style:ease-[cubic-bezier(0.5,0,0.75,0)]",
            "motion-reduce:data-starting-style:translate-x-0 motion-reduce:data-ending-style:translate-x-0",
          )}
        >
          <ul>
            {entries.map(({ id, title, icon }) => (
              <li key={id}>
                <a
                  href={`#${id}`}
                  aria-current={id === activeId ? "location" : undefined}
                  onClick={(event) => {
                    event.preventDefault();
                    const target = document.getElementById(id);
                    if (target) scrollToElement(target);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-base font-medium outline-none transition-colors hover:bg-stone-50 focus-visible:bg-stone-50",
                    id === activeId ? "text-stone-900" : "text-stone-500 hover:text-stone-900",
                  )}
                >
                  {/* Place gardée sans icône : les titres restent alignés. */}
                  <span aria-hidden className="flex size-4 shrink-0">
                    {icon}
                  </span>
                  {title}
                </a>
              </li>
            ))}
          </ul>
        </PopoverContent>
      </Popover>
    </nav>
  );
}
