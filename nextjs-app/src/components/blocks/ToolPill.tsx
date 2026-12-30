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

/** Inclinaisons de la pile, en degrés, répétées dans l'ordre. */
const STACK_TILT = [-4, 3, -2, 5, -3, 2, -5];

/**
 * `stackIndex` : le logo dans un carré, empilé sur le précédent (articles), au lieu
 * du logo seul (/info). Le rang donne l'inclinaison ; au survol, le carré se
 * redresse et passe devant.
 */
export function ToolPill({
  tool,
  stackIndex,
}: {
  tool: ToolItem;
  stackIndex?: number;
}) {
  const stacked = stackIndex !== undefined;
  return (
    <Tooltip>
      <TooltipTrigger
        className={cn(stacked && "relative -ml-2.5 hover:z-10 focus-visible:z-10")}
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
          style={
            stacked ? { rotate: `${STACK_TILT[stackIndex % STACK_TILT.length]}deg` } : undefined
          }
          className={cn(
            "duration-150 hover:scale-110",
            stacked
              ? "flex size-14 items-center justify-center rounded-[16px] bg-zinc-100 ring-2 ring-white transition-[rotate,scale] hover:rotate-0!"
              : "transition-transform hover:rotate-2",
          )}
        >
          <ToolIcon
            name={tool.name}
            logoUrl={tool.logoUrl}
            className={stacked ? "size-7" : "h-10 w-10"}
          />
        </div>
      </TooltipTrigger>
      <TooltipContent side="bottom" sideOffset={10}>
        {tool.name}
      </TooltipContent>
    </Tooltip>
  );
}
