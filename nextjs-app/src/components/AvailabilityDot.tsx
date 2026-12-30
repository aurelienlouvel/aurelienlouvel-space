"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

/** Durée d'affichage après un toucher, faute de survol (ms). */
const T_TOUCH = 3000;
/** Écart entre deux lettres (s). */
const STAGGER = 0.03;

/**
 * Point vert à droite du nom, sur /info : il clignote lentement et, au survol,
 * au focus clavier ou au toucher, `label` en sort lettre par lettre, vers le
 * haut à droite.
 */
export function AvailabilityDot({ label }: { label: string }) {
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const reducedMotion = useReducedMotion();

  const toggle = (next: boolean) => {
    clearTimeout(timer.current);
    setOpen(next);
  };

  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <button
      type="button"
      aria-label={label}
      onPointerEnter={(e) => e.pointerType === "mouse" && toggle(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && toggle(false)}
      onPointerUp={(e) => {
        if (e.pointerType === "mouse") return;
        toggle(!open);
        if (!open) timer.current = setTimeout(() => setOpen(false), T_TOUCH);
      }}
      onFocus={(e) => e.currentTarget.matches(":focus-visible") && toggle(true)}
      onBlur={() => toggle(false)}
      // `after` : zone de survol et de toucher plus large que le point.
      className="relative size-2 shrink-0 rounded-full outline-none after:absolute after:-inset-3 focus-visible:ring-3 focus-visible:ring-ring/30"
    >
      <span
        className={cn(
          "block size-2 rounded-full bg-emerald-500 motion-reduce:animate-none",
          !open && "animate-slow-blink",
        )}
      />
      <AnimatePresence>
        {open && (
          <motion.span
            aria-hidden
            className="pointer-events-none absolute bottom-1/2 left-full ml-1 origin-bottom-left -rotate-12 text-sm leading-none font-medium whitespace-pre text-emerald-600"
            exit={{ opacity: 0, transition: { duration: 0.15 } }}
          >
            {Array.from(label).map((letter, i) => (
              <motion.span
                key={i}
                className="inline-block"
                initial={reducedMotion ? { opacity: 0 } : { opacity: 0, x: -8, y: 8, scale: 0.4 }}
                animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
                transition={{
                  type: "spring",
                  stiffness: 480,
                  damping: 22,
                  delay: reducedMotion ? 0 : i * STAGGER,
                }}
              >
                {letter}
              </motion.span>
            ))}
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}
