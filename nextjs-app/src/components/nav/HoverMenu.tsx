"use client";

import { useRef, useState, type ReactNode } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/Popover";
import { cn } from "@/lib/utils";

/**
 * Menu discret au bord droit de la page : un déclencheur qui s'ouvre en carte au
 * survol (au toucher ou au clavier aussi), à sa place, et se range quand on le
 * quitte. `align` dit vers où la carte grandit : `end` vers le haut, `start`
 * vers le bas, pour que deux menus empilés ne se recouvrent pas.
 */
export function HoverMenu({
  label,
  trigger,
  align,
  triggerClassName,
  contentClassName,
  className,
  children,
}: {
  label: string;
  trigger: ReactNode;
  align: "start" | "end";
  triggerClassName?: string;
  contentClassName?: string;
  className?: string;
  children: (close: () => void) => ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false);

  return (
    <nav ref={ref} aria-label={label} className={className}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          openOnHover
          delay={0}
          closeDelay={120}
          aria-label={label}
          className={cn(
            "outline-none transition-opacity focus-visible:ring-3 focus-visible:ring-ring/30 data-popup-open:opacity-0",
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
          className={cn("p-3", contentClassName)}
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
