"use client";

import { Cancel01Icon } from "@hugeicons/core-free-icons";
import { RoundButton } from "@/components/project/RoundButton";
import { useMessages } from "@/i18n/LocaleContext";
import { useCloseProject } from "@/lib/use-close-project";

/**
 * Croix en haut à droite de la page projet. Elle défile avec la page : plus bas,
 * la flèche de l'ActionBar prend le relais.
 */
export function CloseProjectButton() {
  const close = useCloseProject();
  const t = useMessages().project;
  return <RoundButton icon={Cancel01Icon} onClick={close} aria-label={t.close} />;
}
