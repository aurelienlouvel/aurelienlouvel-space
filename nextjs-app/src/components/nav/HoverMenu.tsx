"use client";

import { useRef, useState, type ReactNode } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/Popover";
import { cn } from "@/lib/utils";

/**
 * Menu discret au bord droit de la page : un déclencheur qui s'ouvre en carte au
 * survol (au toucher ou au clavier aussi) : elle entre par la droite, prend la
 * place du déclencheur, et repart par la droite quand on la quitte. `align` dit
 * quel coin elle partage avec lui : `start` en haut à droite, `end` en bas.
 */
export function HoverMenu({
  label,
  trigger,
  align,
  triggerClassName,
  contentClassName,
  children,
}: {
  label: string;
  trigger: ReactNode;
  align: "start" | "end";
  triggerClassName?: string;
  contentClassName?: string;
  children: (close: () => void) => ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false);

  return (
    <nav ref={ref} aria-label={label}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          openOnHover
          delay={0}
          closeDelay={120}
          aria-label={label}
          className={cn(
            "outline-none transition-opacity duration-200 focus-visible:ring-3 focus-visible:ring-ring/30 data-popup-open:opacity-0",
            triggerClassName,
          )}
        >
          {trigger}
        </PopoverTrigger>
        {/* Dans la page, et non dans <body> : la molette au-dessus de la carte
            continue de faire défiler la page. */}
        <PopoverContent
          container={ref}
          positionMethod="fixed"
          side="left"
          align={align}
          // La carte recouvre le déclencheur, bord droit sur bord droit.
          sideOffset={({ anchor }) => -anchor.width}
          className={cn(
            "p-3",
            // Des transitions, pas des keyframes : ressortir en cours de route
            // repart d'où la carte se trouve. Départ hors de l'écran, au-delà de
            // la marge de la page.
            "transition-[translate,opacity] duration-450 ease-[cubic-bezier(0.22,1,0.36,1)]",
            "data-starting-style:translate-x-[calc(100%+2.5rem)] data-starting-style:opacity-0",
            "data-ending-style:pointer-events-none data-ending-style:translate-x-[calc(100%+2.5rem)] data-ending-style:opacity-0 data-ending-style:duration-300 data-ending-style:ease-[cubic-bezier(0.5,0,0.75,0)]",
            "motion-reduce:data-starting-style:translate-x-0 motion-reduce:data-ending-style:translate-x-0",
            contentClassName,
          )}
        >
          {children(() => setOpen(false))}
        </PopoverContent>
      </Popover>
    </nav>
  );
}

/** Style d'une ligne du menu ; `active` la met en avant. */
export function hoverMenuItem(active: boolean) {
  return cn(
    "flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-base font-medium outline-none transition-colors hover:bg-stone-50 focus-visible:bg-stone-50",
    active ? "text-main-600" : "text-stone-500 hover:text-stone-800",
  );
}
