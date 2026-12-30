"use client";

import posthog from "posthog-js";
import type { ToolItem } from "@/sanity/queries";
import { ToolIcon } from "@/components/blocks/ToolIcon";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/Tooltip";
import { cn } from "@/lib/utils";

/** `square` : le logo dans un carré gris clair (articles), au lieu du logo seul (/info). */
export function ToolPill({
  tool,
  square = false,
}: {
  tool: ToolItem;
  square?: boolean;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          tool.url ? (
            <a
              href={tool.url}
              target="_blank"
              rel="noreferrer"
              onClick={() =>
                posthog.capture("tool_link_clicked", {
                  is_referral: Boolean(tool.referral),
                })
              }
            />
          ) : (
            <div />
          )
        }
      >
        <div
          className={cn(
            "transition-transform duration-150 hover:rotate-2 hover:scale-110",
            square &&
              "flex size-14 items-center justify-center rounded-[16px] bg-zinc-50 sm:size-12",
          )}
        >
          <ToolIcon
            name={tool.name}
            logoUrl={tool.logoUrl}
            className={square ? "size-7" : "h-10 w-10"}
          />
        </div>
      </TooltipTrigger>
      <TooltipContent side="bottom" sideOffset={10}>
        {tool.name}
      </TooltipContent>
    </Tooltip>
  );
}
