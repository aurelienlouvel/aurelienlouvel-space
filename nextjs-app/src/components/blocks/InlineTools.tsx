"use client";

import posthog from "posthog-js";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/Tooltip";
import type { InlineToolsValue } from "@/sanity/queries";

/** Inclinaisons de la pile, en degrés, répétées dans l'ordre. */
const TILT = [-5, 4, -3, 6, -4, 3, -6];

/**
 * Des outils au fil d'une phrase : une pile serrée de petits carrés, à la
 * hauteur du texte. Au survol, le carré se redresse, passe devant et donne son
 * nom. Que des `span` et des `a` : la pile vit dans un `<p>`.
 */
export function InlineTools({ value }: { value: InlineToolsValue }) {
  if (!value.tools?.length) return null;
  return (
    <TooltipProvider>
      <span className="mx-0.5 inline-flex pl-3.5 align-middle -translate-y-0.5">
        {value.tools.map((tool, i) => (
          <Tooltip key={tool._id}>
            <TooltipTrigger
              className="relative -ml-3.5 no-underline! hover:z-10 focus-visible:z-10"
              render={
                tool.url ? (
                  <a
                    href={tool.url}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={tool.name}
                    onClick={() =>
                      posthog.capture("tool_link_clicked", {
                        is_referral: Boolean(tool.referral),
                      })
                    }
                  />
                ) : (
                  <span />
                )
              }
            >
              <span
                style={{ rotate: `${TILT[i % TILT.length]}deg` }}
                className="flex size-8 items-center justify-center rounded-[10px] bg-zinc-100 ring-2 ring-white transition-[rotate,scale] duration-150 hover:scale-125 hover:rotate-0!"
              >
                {tool.logoUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={tool.logoUrl}
                    alt={tool.name}
                    className="m-0! size-[18px] object-contain"
                  />
                )}
              </span>
            </TooltipTrigger>
            <TooltipContent side="top" sideOffset={10}>
              {tool.name}
            </TooltipContent>
          </Tooltip>
        ))}
      </span>
    </TooltipProvider>
  );
}
