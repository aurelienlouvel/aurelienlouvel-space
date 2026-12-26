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

/**
 * Lien vers la même page dans une autre langue, dont le choix est retenu. Pas de
 * <Link> : chaque langue a son layout racine, donc le document entier change et
 * un préchargement serait perdu (voir `RootShell`).
 */
export function LanguageLink({
  language,
  ...props
}: { language: Locale } & Omit<ComponentProps<"a">, "href" | "onClick">) {
  const pathname = stripLocale(usePathname());
  const active = useLocale() === language;
  return (
    <a
      href={localizePath(pathname, language)}
      hrefLang={language}
      lang={language}
      aria-label={LOCALE_NAMES[language]}
      aria-current={active ? "true" : undefined}
      onClick={(event) => {
        document.cookie = `${LOCALE_COOKIE}=${language}; path=/; max-age=31536000; samesite=lax`;
        if (active) event.preventDefault();
        else posthog.capture("language_changed", { language });
      }}
      {...props}
    />
  );
}
