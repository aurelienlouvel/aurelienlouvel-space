import type { ReactNode } from "react";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import { cn } from "@/lib/utils";

/**
 * Libellé d'un paramètre d'un projet (role, timeline, mates, duration…) : une icône de
 * 12 px et un mot en petit, gris clair. Le même partout, page projet comme panneau de
 * /play, pour que chaque paramètre se lise pareil.
 */
export function MetaLabel({
  icon,
  children,
  className,
}: {
  icon: IconSvgElement;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-3 flex items-center gap-1.5 text-sm font-semibold text-stone-400", className)}>
      <HugeiconsIcon icon={icon} size={12} strokeWidth={2} />
      {children}
    </div>
  );
}
