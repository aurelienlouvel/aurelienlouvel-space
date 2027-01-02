"use client";

import { usePathname } from "next/navigation";
import { useActionBar } from "@/contexts/ActionBarContext";
import { useMessages } from "@/i18n/LocaleContext";
import { stripLocale } from "@/i18n/locale";

/**
 * Le copyright, en bas à gauche à la fin de chaque page (`PageShell`, `PlayPage`), en face de
 * `LanguageMenu`.
 */
export function Copyright() {
  const { copyright } = useMessages();
  const onPlay = stripLocale(usePathname()) === "/play";
  const { mode } = useActionBar();

  // Un projet ouvert dans /play occupe tout l'écran.
  if (onPlay && mode === "project") return null;

  return (
    <p
      // L'année du rendu serveur peut dater d'avant le 1er janvier.
      suppressHydrationWarning
      // Page défilée jusqu'au bout : tout en bas, plus bas que l'ActionBar ; sur téléphone, centré au-dessus
      // d'elle et de `LanguageMenu` (demandes d'oré).
      className="pointer-events-none absolute inset-x-5 bottom-55 z-10 flex items-center justify-center text-center text-xs text-balance whitespace-pre-line text-zinc-400 sm:right-auto sm:bottom-3 sm:left-10 sm:h-8 sm:text-sm sm:whitespace-normal xl:bottom-5 xl:h-9"
    >
      {copyright(new Date().getFullYear())}
    </p>
  );
}
