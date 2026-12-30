import type { ComponentProps } from "react";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

/** Bouton rond du haut d'une page projet (croix, lien à copier), aux gris de la flèche de l'ActionBar. */
export function RoundButton({
  icon,
  hover = "hover:bg-zinc-50",
  ...props
}: {
  icon: IconSvgElement;
  /** Couleur au survol, une des trois du site ; sans elle, le bouton garde ses gris. */
  hover?: string;
} & Omit<ComponentProps<typeof Button>, "children" | "className">) {
  return (
    <Button
      variant="secondary"
      size="icon-lg"
      className={cn(
        "size-12 rounded-full bg-zinc-50 text-zinc-600 hover:scale-95 sm:size-14",
        hover,
      )}
      {...props}
    >
      <HugeiconsIcon icon={icon} strokeWidth={2} className="size-6" />
    </Button>
  );
}
