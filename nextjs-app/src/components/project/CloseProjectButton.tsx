"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon } from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/Button";
import { useMessages } from "@/i18n/LocaleContext";
import { useCloseProject } from "@/lib/use-close-project";

/**
 * Croix ronde en haut à droite de la page projet. Elle défile avec la page :
 * plus bas, la flèche de l'ActionBar prend le relais.
 */
export function CloseProjectButton() {
  const close = useCloseProject();
  const t = useMessages().project;
  return (
    <Button
      variant="secondary"
      size="icon-lg"
      onClick={close}
      aria-label={t.close}
      className="size-12 rounded-full sm:size-14 bg-stone-100 text-stone-400 hover:scale-95 hover:text-stone-700"
    >
      <HugeiconsIcon icon={Cancel01Icon} strokeWidth={2} className="size-6" />
    </Button>
  );
}
