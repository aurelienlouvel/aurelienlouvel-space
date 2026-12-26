"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon } from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/Button";
import { useMessages } from "@/i18n/LocaleContext";
import { useCloseProject } from "@/lib/use-close-project";

/**
 * Croix ronde centrée au-dessus du titre de la page projet. Elle défile avec la
 * page : plus bas, la flèche de l'ActionBar prend le relais.
 */
export function CloseProjectButton() {
  const close = useCloseProject();
  const t = useMessages().project;
  return (
    <Button
      variant="secondary"
      onClick={close}
      aria-label={t.close}
      className="absolute top-4 left-1/2 z-10 size-14 -translate-x-1/2 rounded-full bg-stone-100 text-stone-500 hover:scale-95 hover:bg-stone-200 hover:text-stone-700 sm:top-8 sm:size-16"
    >
      <HugeiconsIcon icon={Cancel01Icon} className="size-6" strokeWidth={2} />
    </Button>
  );
}
