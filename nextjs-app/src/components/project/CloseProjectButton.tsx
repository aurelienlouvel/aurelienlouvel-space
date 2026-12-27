"use client";

import { Cancel01Icon } from "@hugeicons/core-free-icons";
import { RoundButton } from "@/components/project/RoundButton";
import { useMessages } from "@/i18n/LocaleContext";
import { useCloseProject } from "@/lib/use-close-project";

/** Croix en haut à droite de la page projet, qui ramène à la grille. */
export function CloseProjectButton() {
  const close = useCloseProject();
  const t = useMessages().project;
  return <RoundButton hover="hover:bg-pink-50 hover:text-pink-500" icon={Cancel01Icon} onClick={close} aria-label={t.close} />;
}
