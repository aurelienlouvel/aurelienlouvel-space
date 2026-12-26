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
 * Table des matières de la page projet : un trait par section au bord droit,
 * qui s'ouvre en liste au survol (au toucher ou au clavier aussi). Absente
 * quand il n'y a pas au moins deux sections titrées, et en mobile, où le texte
 * occupe toute la largeur.
 */
export function TableOfContents({ entries }: { entries: Entry[] }) {
  const ref = useRef<HTMLElement>(null);
  const activeId = useActiveSection(ref, entries);
  const [open, setOpen] = useState(false);
  const label = useMessages().project.contents;

  if (entries.length < 2) return null;

  return (
    <nav
      ref={ref}
      aria-label={label}
      className="fixed top-1/2 right-0 z-10 hidden -translate-y-1/2 sm:block"
    >
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          openOnHover
          delay={0}
          closeDelay={120}
          aria-label={label}
          className="flex flex-col gap-3 rounded-l-xl py-3 pr-10 pl-4 outline-none transition-opacity focus-visible:ring-3 focus-visible:ring-ring/30 data-popup-open:opacity-0"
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
          sideOffset={({ anchor }) => 40 - anchor.width}
          className="w-60 p-3"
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
                    id === activeId
                      ? "text-main-600"
                      : "text-stone-500 hover:text-stone-800",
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
