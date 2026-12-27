import type { Locale } from "@/i18n/locale";

/** L'URL du CV de chaque langue : une route de `app/` par fichier. */
const PATHS: Record<Locale, string> = {
  en: "/aurelien-louvel-resume-en.pdf",
  fr: "/aurelien-louvel-cv-fr.pdf",
};

export function resumePath(locale: Locale): string {
  return PATHS[locale];
}
