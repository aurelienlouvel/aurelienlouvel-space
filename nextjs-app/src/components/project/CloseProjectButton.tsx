"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon } from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/Button";
import { useCloseProject } from "@/lib/use-close-project";

const TEXT = { close: "Close project" };

/**
 * Croix ronde en haut à gauche de la page projet. En mobile, elle défile avec
 * la page (elle passerait sur le texte) : la flèche de l'ActionBar prend le
 * relais.
 */
export function CloseProjectButton() {
  const close = useCloseProject();
  return (
    <Button
      variant="secondary"
      size="icon-lg"
      onClick={close}
      aria-label={TEXT.close}
      className="absolute top-4 left-4 z-10 rounded-full bg-stone-100 text-stone-500 hover:scale-95 hover:bg-stone-200 hover:text-stone-700 sm:fixed"
    >
      <HugeiconsIcon icon={Cancel01Icon} strokeWidth={2} />
    </Button>
  );
}
