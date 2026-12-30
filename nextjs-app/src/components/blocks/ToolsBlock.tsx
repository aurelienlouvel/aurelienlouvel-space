import type { BlockTools } from "@/sanity/queries";
import { TooltipProvider } from "@/components/ui/Tooltip";
import { ToolPill } from "./ToolPill";

/** Les outils d'un projet : une rangée de carrés, le nom au survol. */
export function ToolsBlock({ block }: { block: BlockTools }) {
  if (!block.tools?.length) return null;
  return (
    <TooltipProvider>
      <div className="flex flex-wrap gap-2 sm:gap-3">
        {block.tools.map((tool) => (
          <ToolPill key={tool._id} tool={tool} square />
        ))}
      </div>
    </TooltipProvider>
  );
}
