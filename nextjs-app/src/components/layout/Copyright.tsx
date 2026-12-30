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
      // Au-dessus de l'ActionBar tant que l'écran est trop étroit pour les mettre côte à côte.
      className="pointer-events-none absolute bottom-31 left-5 z-10 flex h-10 max-w-[calc(100%-6rem)] items-center text-xs text-zinc-400 sm:left-10 sm:text-sm xl:bottom-15"
    >
      {copyright(new Date().getFullYear())}
    </p>
  );
}
