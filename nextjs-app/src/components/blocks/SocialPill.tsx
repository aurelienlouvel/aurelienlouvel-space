"use client";

import posthog from "posthog-js";
import { SOCIAL_LOGOS } from "@/lib/social-logos";
import type { ProfileSocial } from "@/sanity/queries";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/Tooltip";

// Sibling of ToolPill: same tooltip and hover tilt, with a smaller logo.
export function SocialPill({ social }: { social: ProfileSocial }) {
  const { label, viewBox, paths } = SOCIAL_LOGOS[social.platform];

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <a
            href={social.url}
            target="_blank"
            rel="noreferrer"
            aria-label={label}
            onClick={() =>
              posthog.capture("social_link_clicked", {
                platform: social.platform,
              })
            }
          />
        }
      >
        <div className="flex h-6 w-6 items-center justify-center transition-transform duration-150 hover:rotate-2 hover:scale-110">
          <svg viewBox={viewBox} className="h-full w-full" aria-hidden>
            {paths.map((path) => (
              <path key={path.d} {...path} />
            ))}
          </svg>
        </div>
      </TooltipTrigger>
      <TooltipContent side="bottom" sideOffset={10}>
        {label}
      </TooltipContent>
    </Tooltip>
  );
}
