import type { Locale } from "@/i18n/locale";

export const RESUME_FORMATS = ["pdf", "docx"] as const;
export type ResumeFormat = (typeof RESUME_FORMATS)[number];

const NAMES: Record<Locale, string> = {
  en: "aurelien-louvel-resume-en",
  fr: "aurelien-louvel-cv-fr",
};

/** L'URL du CV de chaque langue et format : une route de `app/` par fichier. */
export function resumePath(locale: Locale, format: ResumeFormat): string {
  return `/${NAMES[locale]}.${format}`;
}
