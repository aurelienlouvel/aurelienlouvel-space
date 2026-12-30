import type { Block } from "@/sanity/queries";
import { TextBlock } from "./TextBlock";
import { MediaBlock } from "./MediaBlock";
import { CardBlock } from "./CardBlock";
import { QuoteBlock } from "./QuoteBlock";
import { FeaturesBlock } from "./FeaturesBlock";
import { CalloutBlock } from "./CalloutBlock";
import { ToolsBlock } from "./ToolsBlock";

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
              ? "py-4 px-4 sm:px-6 min-[67rem]:px-0"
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
        <div className="py-4 px-4 sm:px-6 min-[67rem]:px-0">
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
    case "blockTools":
      return (
        <div className="px-6 sm:px-16">
          <ToolsBlock block={block} />
        </div>
      );
    default:
      return null;
  }
}
