/**
 * Langues des articles, seules pages traduites. L'anglais, langue du contenu Sanity et du
 * reste du site, garde l'URL sans préfixe (`/work/apply`) ; les autres langues vivent sous
 * le leur (`/fr/work/apply`).
 *
 * Ajouter une langue : ici, dans `messages.ts`, un `content.<langue>.json`
 * (`content.ts`) et la route `app/<langue>/work/[slug]/`.
 */
export const LOCALES = ["en", "fr"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";

/** Le nom de chaque langue, dans sa propre langue. */
export const LOCALE_NAMES: Record<Locale, string> = {
  en: "English",
  fr: "Français",
};

/** Pour `Intl` (dates, nombres). */
export const INTL_LOCALES: Record<Locale, string> = {
  en: "en-US",
  fr: "fr-FR",
};

/** `/fr/work/apply` → `/work/apply` : le chemin commun à toutes les langues. */
export function stripLocale(pathname: string): string {
  const [, first, ...rest] = pathname.split("/");
  const prefixed = LOCALES.some((l) => l !== DEFAULT_LOCALE && l === first);
  return prefixed ? `/${rest.join("/")}` : pathname;
}

/** `/work/apply` → `/fr/work/apply` (inchangé en anglais). `path` est sans préfixe. */
export function localizePath(path: string, locale: Locale): string {
  if (locale === DEFAULT_LOCALE) return path;
  return path === "/" ? `/${locale}` : `/${locale}${path}`;
}
