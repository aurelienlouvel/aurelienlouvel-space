import type { ComponentProps } from "react";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import { Button } from "@/components/ui/Button";

/** Bouton rond gris du haut d'une page projet (croix, lien à copier). */
export function RoundButton({
  icon,
  ...props
}: { icon: IconSvgElement } & Omit<ComponentProps<typeof Button>, "children" | "className">) {
  return (
    <Button
      variant="secondary"
      size="icon-lg"
      className="size-12 rounded-full bg-stone-100 text-stone-400 hover:scale-95 hover:text-stone-700 sm:size-14"
      {...props}
    >
      <HugeiconsIcon icon={icon} strokeWidth={2} className="size-6" />
    </Button>
  );
}
