"use client";

import { motion } from "motion/react";
import { HugeiconsIcon } from "@hugeicons/react";
import { WinkIcon } from "@hugeicons/core-free-icons";

/**
 * Mot de fin de la grille, entre les dernières cards et l'ActionBar.
 *
 * `instant` : au retour d'un projet, visible dès le premier rendu pour figurer
 * dans le snapshot de la View Transition (comme les cards).
 */
export function WorkOutro({ instant }: { instant: boolean }) {
  return (
    <motion.p
      className="flex items-center justify-center gap-2 pt-20 text-base text-zinc-500"
      style={{ fontWeight: 480, fontVariationSettings: "'wght' 480" }}
      initial={instant ? false : { opacity: 0, y: 16, rotate: -1.5 }}
      whileInView={{ opacity: 1, y: 0, rotate: 0 }}
      viewport={{ once: true, amount: "all" }}
      transition={{ type: "spring", visualDuration: 0.4, bounce: 0.32 }}
    >
      that&apos;s all for now, more soon
      <HugeiconsIcon
        icon={WinkIcon}
        size={20}
        strokeWidth={2}
        className="-rotate-6 text-main-500"
        aria-hidden="true"
      />
    </motion.p>
  );
}
