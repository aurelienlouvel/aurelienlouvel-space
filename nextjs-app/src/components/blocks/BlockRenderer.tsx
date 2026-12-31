import type { Block } from "@/sanity/queries";
import { TextBlock } from "./TextBlock";
import { MediaBlock } from "./MediaBlock";
import { CardBlock } from "./CardBlock";
import { QuoteBlock } from "./QuoteBlock";
import { FeaturesBlock } from "./FeaturesBlock";
import { CalloutBlock } from "./CalloutBlock";

// Carrousels : calés sur la colonne de texte (oré, 31/12), avec plus d'air
// au-dessus quand ils suivent un autre bloc.
const CAROUSEL_CLASS = "px-6 sm:px-16 pt-8 sm:pt-12 pb-4 first:pt-4";

export function BlockRenderer({ block }: { block: Block }) {
  switch (block._type) {
    case "blockText":
      return (
        <div className="px-6 sm:px-16">
          <TextBlock block={block} />
        </div>
      );
    case "blockMedia":
      return (
        <div
          className={
            block.layout === "carousel"
              ? CAROUSEL_CLASS
              : "py-4 px-4 sm:px-0"
          }
        >
          <MediaBlock block={block} />
        </div>
      );
    case "blockCard":
      return (
        <div className="py-4 px-4 sm:px-8">
          <CardBlock block={block} />
        </div>
      );
    case "blockFeatures":
      return (
        <div className={CAROUSEL_CLASS}>
          <FeaturesBlock block={block} />
        </div>
      );
    case "blockQuote":
      return (
        <div className="px-4 sm:px-16">
          <QuoteBlock block={block} />
        </div>
      );
    case "blockCallout":
      return (
        <div className="px-4 sm:px-16">
          <CalloutBlock block={block} />
        </div>
      );
    default:
      return null;
  }
}
