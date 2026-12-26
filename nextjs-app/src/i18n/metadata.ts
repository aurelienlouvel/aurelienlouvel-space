import type { Metadata } from "next";
import { DEFAULT_LOCALE, LOCALES, localizePath, type Locale } from "./locale";

/** URL canonique et équivalents dans les autres langues (hreflang). `path` est sans préfixe. */
export function localeAlternates(path: string, locale: Locale): Metadata["alternates"] {
  return {
    canonical: localizePath(path, locale),
    languages: {
      ...Object.fromEntries(LOCALES.map((l) => [l, localizePath(path, l)])),
      "x-default": localizePath(path, DEFAULT_LOCALE),
    },
  };
}
