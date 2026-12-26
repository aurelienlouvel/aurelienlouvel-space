/**
 * Langues du site. L'anglais, langue du contenu Sanity, garde les URL sans préfixe
 * (`/work`) ; les autres langues vivent sous le leur (`/fr/work`).
 *
 * Ajouter une langue : ici, dans `messages.ts`, un `content.<langue>.json`
 * (`content.ts`) et les routes `app/(<langue>)/<langue>/`.
 */
export const LOCALES = ["en", "fr"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";

/** Retient la langue choisie avec le sélecteur (lue par la page d'accueil). */
export const LOCALE_COOKIE = "locale";

export function isLocale(value: string | undefined): value is Locale {
  return LOCALES.some((l) => l === value);
}

/** La langue du site préférée d'un en-tête `Accept-Language` (« fr-FR,fr;q=0.9,en;q=0.8 »). */
export function preferredLocale(acceptLanguage: string | null): Locale {
  const wanted = (acceptLanguage ?? "")
    .split(",")
    .map((entry) => {
      const [tag, ...params] = entry.trim().split(";");
      const q = params.find((p) => p.trim().startsWith("q="));
      return {
        language: tag.toLowerCase().split("-")[0],
        quality: q ? Number(q.trim().slice(2)) : 1,
      };
    })
    .filter(({ quality }) => quality > 0)
    .sort((a, b) => b.quality - a.quality);
  return wanted.map(({ language }) => language).find(isLocale) ?? DEFAULT_LOCALE;
}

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
