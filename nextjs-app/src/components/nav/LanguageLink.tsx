"use client";

import type { ComponentProps } from "react";
import { usePathname } from "next/navigation";
import posthog from "posthog-js";
import { useLocale } from "@/i18n/LocaleContext";
import {
  LOCALE_COOKIE,
  LOCALE_NAMES,
  localizePath,
  stripLocale,
  type Locale,
} from "@/i18n/locale";
import { canSwapLanguage, swapLanguage } from "@/lib/language-swap";

/**
 * Lien vers la même page dans une autre langue, dont le choix est retenu. Pas de
 * <Link> : chaque langue a son layout racine, donc le document entier change et
 * un préchargement serait perdu (voir `RootShell`). Un clic simple passe par
 * l'animation des textes (`language-swap.ts`).
 */
export function LanguageLink({
  language,
  ...props
}: { language: Locale } & Omit<ComponentProps<"a">, "href" | "onClick">) {
  const pathname = stripLocale(usePathname());
  const active = useLocale() === language;
  const href = localizePath(pathname, language);
  return (
    <a
      href={href}
      hrefLang={language}
      lang={language}
      aria-label={LOCALE_NAMES[language]}
      aria-current={active ? "true" : undefined}
      onClick={(event) => {
        document.cookie = `${LOCALE_COOKIE}=${language}; path=/; max-age=31536000; samesite=lax`;
        if (active) {
          event.preventDefault();
          return;
        }
        posthog.capture("language_changed", { language });
        const newTab = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
        if (newTab || !canSwapLanguage(pathname)) return;
        event.preventDefault();
        void swapLanguage(href);
      }}
      {...props}
    />
  );
}
