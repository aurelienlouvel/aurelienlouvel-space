import { HugeiconsIcon } from "@hugeicons/react";
import { Clock01Icon } from "@hugeicons/core-free-icons";
import type { Locale } from "@/i18n/locale";
import { getMessages } from "@/i18n/messages";
import { getReadingMinutes } from "@/lib/sections";
import type { ContentSection } from "@/sanity/queries";

/** Temps de lecture estimé, au bout de la ligne des tags. */
export function ReadingTime({
  content,
  locale,
}: {
  content: ContentSection[] | null;
  locale: Locale;
}) {
  const minutes = getReadingMinutes(content);
  if (minutes === null) return null;
  return (
    <span className="flex items-center gap-1.5 text-base font-medium whitespace-nowrap text-stone-400">
      <HugeiconsIcon icon={Clock01Icon} size={14} strokeWidth={2} />
      {getMessages(locale).project.readingTime(minutes)}
    </span>
  );
}
