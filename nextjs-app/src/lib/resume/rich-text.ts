type Span = { text?: string; marks?: string[] };
type Block = {
  _type?: string;
  listItem?: string;
  children?: Span[];
  markDefs?: { _key: string; href?: string }[];
};

export type RichLine = {
  bullet: boolean;
  /** Première ligne de son paragraphe : l'écart avec ce qui précède est plus grand. */
  first: boolean;
  spans: { text: string; bold: boolean; href?: string }[];
};

/**
 * Le Portable Text d'une description, à plat, pour le PDF et le Word. Le schéma n'a
 * pas de listes : un paragraphe dont chaque ligne commence par « • » en devient une.
 */
export function richLines(value: unknown[] | null): RichLine[] {
  const blocks = ((value ?? []) as Block[]).filter(
    (block) =>
      block._type === "block" && block.children?.some((c) => c.text?.trim()),
  );
  return blocks.flatMap((block): RichLine[] => {
    const children = block.children ?? [];
    const lines = (children[0].text ?? "").split("\n");
    if (
      children.length === 1 &&
      lines.every((line) => line.startsWith("• "))
    ) {
      return lines.map((line, i) => ({
        bullet: true,
        first: i === 0,
        spans: [{ text: line.slice(2), bold: false }],
      }));
    }
    return [
      {
        bullet: Boolean(block.listItem),
        first: true,
        spans: children.map((span) => ({
          text: span.text ?? "",
          bold: Boolean(span.marks?.includes("strong")),
          href: block.markDefs?.find((def) => span.marks?.includes(def._key))
            ?.href,
        })),
      },
    ];
  });
}
