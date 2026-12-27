import type { ComponentProps } from "react";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

/** Bouton rond gris du haut d'une page projet (croix, lien à copier). */
export function RoundButton({
  icon,
  hover,
  ...props
}: {
  icon: IconSvgElement;
  /** Couleur au survol, une des trois du site. */
  hover: string;
} & Omit<ComponentProps<typeof Button>, "children" | "className">) {
  return (
    <Button
      variant="secondary"
      size="icon-lg"
      className={cn(
        "size-12 rounded-full bg-stone-100 text-stone-400 hover:scale-95 sm:size-14",
        hover,
      )}
      {...props}
    >
      <HugeiconsIcon icon={icon} strokeWidth={2} className="size-6" />
    </Button>
  );
}
