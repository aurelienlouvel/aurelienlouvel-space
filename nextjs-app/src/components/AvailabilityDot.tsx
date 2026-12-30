"use client";

import { useEffect, useRef, useState } from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/Tooltip";

/** Durée d'affichage après un toucher, faute de survol (ms). */
const T_TOUCH = 3000;

/**
 * Point vert à droite du nom, sur /info : il clignote lentement et affiche
 * `label` dans la même infobulle que les logos des réseaux (`SocialPill`),
 * au-dessus de lui. Base UI ne l'ouvre pas au toucher : on s'en charge ici.
 */
export function AvailabilityDot({ label }: { label: string }) {
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const touch = useRef(false);

  const toggle = (next: boolean) => {
    clearTimeout(timer.current);
    setOpen(next);
  };

  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <TooltipProvider>
      <Tooltip
        open={open}
        onOpenChange={(next, { reason }) => {
          // Après un toucher, le navigateur simule une souris qui quitte le point.
          if (touch.current && reason === "trigger-hover") return;
          toggle(next);
        }}
      >
        <TooltipTrigger
          aria-label={label}
          closeOnClick={false}
          onPointerEnter={(e) => {
            touch.current = e.pointerType !== "mouse";
          }}
          onPointerUp={(e) => {
            if (e.pointerType === "mouse") return;
            toggle(!open);
            if (!open) timer.current = setTimeout(() => setOpen(false), T_TOUCH);
          }}
          // `after` : zone de survol et de toucher plus large que le point.
          className="relative size-1.5 shrink-0 rounded-full outline-none after:absolute after:-inset-3.5 focus-visible:ring-3 focus-visible:ring-ring/30"
        >
          <span className="block size-1.5 animate-slow-blink rounded-full bg-emerald-500 motion-reduce:animate-none" />
        </TooltipTrigger>
        {/* Penchée vers la droite, autour de la pointe du triangle. */}
        <TooltipContent side="top" sideOffset={10} className="rotate-6">
          {label}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
