"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Link01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import posthog from "posthog-js";
import { RoundButton } from "@/components/project/RoundButton";
import { useMessages } from "@/i18n/LocaleContext";
import { cn } from "@/lib/utils";

const COLORS = [
  "bg-sky-100 text-sky-700",
  "bg-emerald-100 text-emerald-700",
  "bg-pink-100 text-pink-700",
];

/** Arc où l'étiquette jaillit : 100° centrés sur le sud-ouest (axe y vers le bas). */
const ARC_CENTER = 135;
const ARC = 100;
/** Distance du centre du bouton à celui de l'étiquette, plus large que haute (px). */
const RADIUS = { x: 98, y: 58 };

type Pop = { id: number; ok: boolean; x: number; y: number; rotate: number; color: string };

/** Une étiquette au hasard sur l'arc, jamais deux fois de suite la même couleur. */
function randomPop(ok: boolean, previous?: Pop): Pop {
  const angle = ((ARC_CENTER + (Math.random() - 0.5) * ARC) * Math.PI) / 180;
  const reach = 1 + Math.random() * 0.2;
  const colors = COLORS.filter((color) => color !== previous?.color);
  return {
    id: (previous?.id ?? 0) + 1,
    ok,
    x: Math.cos(angle) * RADIUS.x * reach,
    y: Math.sin(angle) * RADIUS.y * reach,
    rotate: (Math.random() - 0.5) * 20,
    color: colors[Math.floor(Math.random() * colors.length)],
  };
}

/** Copie le lien de la page projet, pour la partager. */
export function CopyLinkButton() {
  const t = useMessages().project;
  const reducedMotion = useReducedMotion();
  const [pop, setPop] = useState<Pop>();
  const [visible, setVisible] = useState(false);

  // Chaque clic crée une étiquette : recopier relance le délai.
  useEffect(() => {
    if (!pop) return;
    const timer = setTimeout(() => setVisible(false), 1400);
    return () => clearTimeout(timer);
  }, [pop]);

  const show = (ok: boolean) => {
    setPop((previous) => randomPop(ok, previous));
    setVisible(true);
  };

  const copy = async () => {
    const { origin, pathname } = window.location;
    try {
      await navigator.clipboard.writeText(origin + pathname);
      posthog.capture("project_link_copied", { path: pathname });
      show(true);
    } catch {
      show(false);
    }
  };

  return (
    <div className="relative">
      <RoundButton
        icon={visible && pop?.ok ? Tick02Icon : Link01Icon}
        onClick={copy}
        aria-label={t.copyLink}
      />
      {/* Centré sur le bouton, d'où part l'étiquette. */}
      <span
        role="status"
        className="pointer-events-none absolute top-1/2 left-1/2 grid h-7 w-40 -translate-1/2 place-items-center"
      >
        <AnimatePresence>
          {visible && pop && (
            <motion.span
              key={pop.id}
              className={cn(
                "col-start-1 row-start-1 rounded-full px-3 py-1 text-sm font-medium whitespace-nowrap",
                pop.color,
              )}
              initial={{
                opacity: 0,
                scale: 0.4,
                rotate: 0,
                ...(reducedMotion && { x: pop.x, y: pop.y, scale: 1 }),
              }}
              animate={{ opacity: 1, scale: 1, x: pop.x, y: pop.y, rotate: pop.rotate }}
              exit={{
                opacity: 0,
                scale: 0.9,
                x: pop.x * 1.15,
                y: pop.y * 1.15,
                transition: { duration: 0.22, ease: "easeOut" },
              }}
              transition={{ type: "spring", stiffness: 480, damping: 20 }}
            >
              {pop.ok ? t.linkCopied : t.linkNotCopied}
            </motion.span>
          )}
        </AnimatePresence>
      </span>
    </div>
  );
}
