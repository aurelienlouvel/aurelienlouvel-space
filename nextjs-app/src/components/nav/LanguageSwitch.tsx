"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import posthog from "posthog-js";
import { useLocale, useMessages } from "@/i18n/LocaleContext";
import {
  LOCALE_COOKIE,
  LOCALE_NAMES,
  LOCALES,
  localizePath,
  stripLocale,
} from "@/i18n/locale";
import { getScrollY } from "@/lib/scroll";
import { cn } from "@/lib/utils";

/** Au-delà de ce défilement (px), le sélecteur s'efface pour laisser place au contenu. */
const HIDE_AFTER = 48;

/**
 * Sélecteur de langue, en haut à droite de chaque page. De simples liens vers la
 * même page dans l'autre langue : chacune a son layout racine, donc le navigateur
 * recharge le document (voir `RootShell`).
 *
 * Sur une page projet, il est posé dans la page (`inline`), sur la ligne de la
 * croix, et défile avec elle ; celui de `RootShell` s'y retire.
 */
export function LanguageSwitch({ inline = false }: { inline?: boolean }) {
  const pathname = stripLocale(usePathname());
  const locale = useLocale();
  const t = useMessages();
  // Le chemin où l'on a défilé : changer de page réaffiche le sélecteur.
  const [scrolledPath, setScrolledPath] = useState<string | null>(null);
  const hidden = scrolledPath === pathname;

  useEffect(() => {
    const onScroll = () =>
      setScrolledPath(getScrollY() > HIDE_AFTER ? pathname : null);
    // `capture` : l'événement scroll du container de PageShell ne remonte pas.
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => document.removeEventListener("scroll", onScroll, { capture: true });
  }, [pathname]);

  // L'éditeur de /play n'est qu'en anglais, sans navigation.
  if (pathname.startsWith("/play/edit")) return null;
  if (!inline && pathname.startsWith("/work/")) return null;

  return (
    <nav
      aria-label={t.language}
      style={inline ? undefined : { viewTransitionName: "language-switch" }}
      className={cn(
        "flex h-10 items-center rounded-full bg-stone-100 p-1",
        !inline &&
          "fixed top-4 right-4 z-40 transition-[opacity,translate] duration-200 focus-within:translate-y-0 focus-within:opacity-100 motion-reduce:transition-none",
        !inline &&
          hidden &&
          "pointer-events-none -translate-y-2 opacity-0 focus-within:pointer-events-auto",
      )}
    >
      {LOCALES.map((l) => {
        const active = l === locale;
        return (
          // Pas de <Link> : le document entier change, un préchargement serait perdu.
          <a
            key={l}
            href={localizePath(pathname, l)}
            hrefLang={l}
            lang={l}
            aria-label={LOCALE_NAMES[l]}
            aria-current={active ? "true" : undefined}
            onClick={(event) => {
              document.cookie = `${LOCALE_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
              if (active) event.preventDefault();
              else posthog.capture("language_changed", { language: l });
            }}
            className={cn(
              "flex h-8 min-w-9 items-center justify-center rounded-full px-2.5 text-sm font-medium transition-colors",
              active
                ? "bg-white text-stone-900 shadow-sm"
                : "text-stone-500 hover:text-stone-900",
            )}
          >
            {l}
          </a>
        );
      })}
    </nav>
  );
}
