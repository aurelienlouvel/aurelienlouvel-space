"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";

/** Écart avec la bulle, et marge gardée avec les bords de l'écran (px). */
const GAP = 8;
const MARGIN = 12;
const PIN = 36;

/**
 * La petite carte d'un commentaire, au-dessus de sa bulle, ou en dessous quand la place manque.
 * Elle suit le plan avec elle, décalée juste ce qu'il faut pour rester à l'écran à l'ouverture.
 */
export function FloatingCard({
  at,
  className,
  children,
}: {
  /** Recalcule la place quand il change. */
  at?: unknown;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    // Après que le moteur a posé la bulle (effet du parent, même rendu).
    const frame = requestAnimationFrame(() => {
      const el = ref.current;
      const anchor = el?.parentElement?.getBoundingClientRect();
      if (!el || !anchor) return;
      const { offsetWidth: w, offsetHeight: h } = el;
      const below = anchor.top - PIN - GAP - h < MARGIN;
      const left = Math.max(MARGIN, Math.min(anchor.left, window.innerWidth - w - MARGIN));
      el.style.left = `${left - anchor.left}px`;
      el.style.top = `${below ? GAP : -PIN - GAP - h}px`;
      el.style.visibility = "";
    });
    return () => cancelAnimationFrame(frame);
  }, [at]);

  return (
    <motion.div
      ref={ref}
      style={{ visibility: "hidden" }}
      initial={{ opacity: 0, scale: 0.9, y: 8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 460, damping: 28 }}
      className={cn(
        "absolute w-64 rounded-[20px] border border-border/60 bg-white shadow-md select-text",
        className,
      )}
    >
      {children}
    </motion.div>
  );
}
