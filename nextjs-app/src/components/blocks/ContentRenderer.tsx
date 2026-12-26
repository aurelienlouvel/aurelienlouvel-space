import type { ContentSection } from "@/sanity/queries";
import { sectionId } from "@/lib/sections";
import { SectionRenderer } from "./SectionRenderer";

export function ContentRenderer({ content }: { content: ContentSection[] | null }) {
  if (!content?.length) return null;
  return (
    <div>
      {content.map((section) => (
        <div key={section._key} id={sectionId(section)}>
          <SectionRenderer section={section} />
        </div>
      ))}
    </div>
  );
}
