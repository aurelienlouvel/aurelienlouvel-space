"use client";

import { PortableText } from "@portabletext/react";
import type { BlockText } from "@/sanity/queries";
import { RichLink } from "@/components/primitives/RichLink";
import { InlineTools } from "./InlineTools";

type LinkMark = { _type: string; href?: string; blank?: boolean };

/** Rendu partagé du Portable Text du site (liens enrichis, outils au fil du texte). */
export const portableComponents = {
  types: { inlineTools: InlineTools },
  marks: {
    link: ({
      value,
      children,
    }: {
      value?: LinkMark;
      children?: React.ReactNode;
    }) => (
      <RichLink href={value?.href ?? "#"} blank={value?.blank}>
        {children}
      </RichLink>
    ),
  },
};

export function TextBlock({ block }: { block: BlockText }) {
  if (!block.body) return null;
  return (
    <div className="prose prose-zinc max-w-none dark:prose-invert text-block">
      <PortableText
        value={block.body as Parameters<typeof PortableText>[0]["value"]}
        components={portableComponents}
      />
    </div>
  );
}
