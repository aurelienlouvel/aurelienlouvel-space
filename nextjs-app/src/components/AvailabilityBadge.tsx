"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

// Rythme (ms) : la pastille se déplie seule une fois au chargement, pour être
// comprise sans survol (téléphone), puis se replie.
const T_INTRO_DELAY = 900;
const T_OPEN = 3000;

/**
 * Pastille verte à droite du nom, sur /info : elle se déplie sur `label` au
 * chargement, puis au survol, au focus clavier ou au toucher.
 */
export function AvailabilityBadge({ label }: { label: string }) {
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const show = () => {
    clearTimeout(timer.current);
    setOpen(true);
  };
  const hide = () => {
    clearTimeout(timer.current);
    setOpen(false);
  };
  const showBriefly = () => {
    show();
    timer.current = setTimeout(() => setOpen(false), T_OPEN);
  };

  useEffect(() => {
    timer.current = setTimeout(showBriefly, T_INTRO_DELAY);
    return () => clearTimeout(timer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <button
      type="button"
      aria-label={label}
      onPointerEnter={(e) => e.pointerType === "mouse" && show()}
      onPointerLeave={(e) => e.pointerType === "mouse" && hide()}
      onPointerUp={(e) => {
        if (e.pointerType === "mouse") return;
        if (open) hide();
        else showBriefly();
      }}
      onFocus={(e) => e.currentTarget.matches(":focus-visible") && show()}
      onBlur={hide}
      className={cn(
        "relative flex h-6 shrink-0 items-center rounded-full px-2 text-xs font-medium whitespace-nowrap text-emerald-700 outline-none transition-colors sm:text-sm duration-300 focus-visible:ring-3 focus-visible:ring-ring/30 motion-reduce:transition-none",
        // Zone tactile plus large que la pastille.
        "after:absolute after:-inset-2.5",
        open && "bg-emerald-50",
      )}
    >
      <span className="relative flex size-2 shrink-0">
        <span className="absolute inset-0 animate-slow-ping rounded-full bg-emerald-500 motion-reduce:hidden" />
        <span className="relative size-2 rounded-full bg-emerald-500" />
      </span>
      <span
        className={cn(
          "grid transition-[grid-template-columns,opacity] duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
          open ? "grid-cols-[1fr] opacity-100" : "grid-cols-[0fr] opacity-0",
        )}
      >
        <span className="min-w-0 overflow-hidden">
          <span className="pr-0.5 pl-1.5">{label}</span>
        </span>
      </span>
    </button>
  );
}
