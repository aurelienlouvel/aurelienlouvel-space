"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { HoverMenu, hoverMenuItem } from "@/components/nav/HoverMenu";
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
 * liste. Absente quand il n'y a pas au moins deux sections titrées.
 */
export function TableOfContents({ entries }: { entries: Entry[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const activeId = useActiveSection(ref, entries);
  const label = useMessages().project.contents;

  if (entries.length < 2) return null;

  return (
    <div ref={ref}>
      <HoverMenu
        label={label}
        align="start"
        triggerClassName="flex flex-col gap-3 rounded-lg py-3 pl-4"
        contentClassName="w-60"
        trigger={entries.map(({ id }) => (
          <span
            key={id}
            className={cn(
              "h-0.5 w-4 rounded-full transition-colors",
              id === activeId ? "bg-stone-800" : "bg-stone-200",
            )}
          />
        ))}
      >
        {(close) => (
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
                    close();
                  }}
                  className={hoverMenuItem(id === activeId)}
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
        )}
      </HoverMenu>
    </div>
  );
}
