import type { BlockTools } from "@/sanity/queries";
import { TooltipProvider } from "@/components/ui/Tooltip";
import { ToolPill } from "./ToolPill";

/** Les outils d'un projet : des carrés empilés, le nom au survol. */
export function ToolsBlock({ block }: { block: BlockTools }) {
  if (!block.tools?.length) return null;
  return (
    <TooltipProvider>
      <div className="flex flex-wrap gap-y-2 pl-2.5">
        {block.tools.map((tool, i) => (
          <ToolPill key={tool._id} tool={tool} stackIndex={i} />
        ))}
      </div>
    </TooltipProvider>
  );
}
