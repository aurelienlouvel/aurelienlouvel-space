import type { Block, ContentSection } from "@/sanity/queries";

const WORDS_PER_MINUTE = 200;
const SECONDS_PER_MEDIA = 10;

/** Ancre d'une section dans la page, partagée par le contenu et la table des matières. */
export function sectionId(section: Pick<ContentSection, "_key">) {
  return `section-${section._key}`;
}

export type TocEntry = { id: string; title: string; icon: string | null };

/** Entrées de la table des matières. Une section sans titre n'y figure pas. */
export function getTocEntries(content: ContentSection[] | null): TocEntry[] {
  return (content ?? []).flatMap((section) => {
    const title = section.title?.trim();
    return title ? [{ id: sectionId(section), title, icon: section.icon }] : [];
  });
}

/** Texte d'un champ : une chaîne, ou du Portable Text. */
function countWords(value: unknown): number {
  if (typeof value === "string") {
    return value.split(/\s+/).filter(Boolean).length;
  }
  if (!Array.isArray(value)) return 0;
  return value.reduce<number>((total, block) => {
    const children = (block as { children?: { text?: string }[] }).children;
    return total + countWords((children ?? []).map((c) => c.text ?? "").join(""));
  }, 0);
}

function measureBlock(block: Block): { words: number; media: number } {
  switch (block._type) {
    case "blockText":
      return { words: countWords(block.body), media: 0 };
    case "blockQuote":
      return { words: countWords(block.quote), media: 0 };
    case "blockCallout":
      return { words: countWords(block.title) + countWords(block.body), media: 0 };
    case "blockMedia":
      return {
        words: (block.items ?? []).reduce((n, i) => n + countWords(i.caption), 0),
        media: block.items?.length ?? 0,
      };
    case "blockCard":
      return {
        words: (block.items ?? []).reduce(
          (n, i) => n + countWords(i.title) + countWords(i.description),
          countWords(block.caption),
        ),
        media: 0,
      };
    case "blockFeatures":
      return {
        words: (block.items ?? []).reduce(
          (n, i) => n + countWords(i.title) + countWords(i.description),
          0,
        ),
        media: (block.items ?? []).filter((i) => i.imageUrl || i.videoFileUrl).length,
      };
    default:
      return { words: 0, media: 0 };
  }
}

/**
 * Temps de lecture en minutes : le texte à 200 mots par minute, plus 10 s par
 * média (les études de cas sont surtout visuelles). `null` sans contenu.
 */
export function getReadingMinutes(content: ContentSection[] | null): number | null {
  let words = 0;
  let media = 0;
  for (const section of content ?? []) {
    words += countWords(section.title);
    for (const block of section.blocks ?? []) {
      const size = measureBlock(block);
      words += size.words;
      media += size.media;
    }
  }
  if (words === 0 && media === 0) return null;
  return Math.max(
    1,
    Math.round(words / WORDS_PER_MINUTE + (media * SECONDS_PER_MEDIA) / 60),
  );
}
