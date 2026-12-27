import { DEFAULT_LOCALE, INTL_LOCALES, type Locale } from "@/i18n/locale";

function parseDate(dateStr: string): Date {
  const parts = dateStr.split("-").map(Number);
  return new Date(parts[0], parts[1] - 1, parts[2] ?? 1);
}

export function formatDateRange(
  start: string,
  end: string | null,
  ongoingFallback: boolean,
  locale: Locale,
): string {
  const startLabel = formatMonth(start, locale);
  if (!end && !ongoingFallback) return startLabel;
  const endLabel = end
    ? formatMonth(end, locale)
    : locale === "fr"
      ? "aujourd’hui"
      : "now";
  if (startLabel === endLabel) return startLabel;
  return `${startLabel} – ${endLabel}`;
}

export function formatMonth(dateStr: string, locale: Locale = DEFAULT_LOCALE): string {
  const [yearStr, monthStr] = dateStr.split("-");
  return new Date(Number(yearStr), Number(monthStr) - 1, 1).toLocaleDateString(
    INTL_LOCALES[locale],
    { month: "short", year: "numeric" },
  );
}

export function formatDateTime(isoStr: string, locale: Locale): string {
  return new Date(isoStr).toLocaleString(INTL_LOCALES[locale], {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// For date-only strings (e.g. "2024-03-15") — parses as local time so it
// never shifts a day off in negative-UTC-offset timezones like new Date() would.
export function formatDate(dateStr: string, locale: Locale): string {
  return parseDate(dateStr).toLocaleDateString(INTL_LOCALES[locale], {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

const plural = (n: number, unit: string) => `${n} ${unit}${n > 1 ? "s" : ""}`;

/** Les unités de temps de chaque langue, accordées. */
const UNITS = {
  en: {
    day: (n: number) => plural(n, "day"),
    week: (n: number) => plural(n, "week"),
    month: (n: number) => plural(n, "month"),
    year: (n: number) => plural(n, "year"),
    shortYear: (n: number) => plural(n, "yr"),
    yearMonth: (y: number, m: number) => `${y}y ${m}m`,
  },
  fr: {
    day: (n: number) => plural(n, "jour"),
    week: (n: number) => plural(n, "semaine"),
    month: (n: number) => `${n} mois`,
    year: (n: number) => plural(n, "an"),
    shortYear: (n: number) => plural(n, "an"),
    yearMonth: (y: number, m: number) => `${plural(y, "an")} ${m} mois`,
  },
} as const satisfies Record<Locale, unknown>;

export function calcDuration(
  start: string,
  end: string | null,
  locale: Locale,
): string {
  const units = UNITS[locale];
  const startDate = parseDate(start);
  const endDate = end ? parseDate(end) : new Date();
  const days = Math.round(
    (endDate.getTime() - startDate.getTime()) / 86_400_000,
  );

  if (days < 7) return units.day(Math.max(1, days));
  if (days < 30) return units.week(Math.max(1, Math.round(days / 7)));
  if (days < 365) return units.month(Math.max(1, Math.round(days / 30)));
  const years = Math.floor(days / 365);
  const rem = Math.round((days % 365) / 30);
  return rem === 0 ? units.shortYear(years) : units.yearMonth(years, rem);
}

/**
 * « it was 3 years ago », « started 5 months ago »… à partir d'une date seule
 * (YYYY-MM-DD). Sous le mois, « this month » ; l'année s'affiche avec ses mois
 * restants quand ils comptent (« 2 years, 4 months ago »).
 */
export function agoLabel(dateStr: string, ongoing: boolean, locale: Locale): string {
  const units = UNITS[locale];
  const then = parseDate(dateStr);
  const now = new Date();
  let months =
    (now.getFullYear() - then.getFullYear()) * 12 +
    (now.getMonth() - then.getMonth());
  if (now.getDate() < then.getDate()) months -= 1;

  const years = Math.floor(months / 12);
  const rem = months % 12;
  const elapsed = [years > 0 && units.year(years), rem > 0 && units.month(rem)].filter(Boolean);

  if (locale === "fr") {
    const ago = months < 1 ? "ce mois-ci" : `il y a ${elapsed.join(" et ")}`;
    return ongoing ? `commencé ${ago}` : `c’était ${ago}`;
  }
  const ago = months < 1 ? "this month" : `${elapsed.join(", ")} ago`;
  return ongoing ? `started ${ago}` : `it was ${ago}`;
}
