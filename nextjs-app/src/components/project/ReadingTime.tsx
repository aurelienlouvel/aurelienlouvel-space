import { HugeiconsIcon } from "@hugeicons/react";
import { Clock01Icon } from "@hugeicons/core-free-icons";
import { getReadingMinutes } from "@/lib/sections";
import type { ContentSection } from "@/sanity/queries";

const TEXT = { minutes: (n: number) => `${n} min read` };

/** Temps de lecture estimé, au bout de la ligne des tags. */
export function ReadingTime({ content }: { content: ContentSection[] | null }) {
  const minutes = getReadingMinutes(content);
  if (minutes === null) return null;
  return (
    <span className="flex items-center gap-1.5 text-base font-medium whitespace-nowrap text-stone-400">
      <HugeiconsIcon icon={Clock01Icon} size={14} strokeWidth={2} />
      {TEXT.minutes(minutes)}
    </span>
  );
}
