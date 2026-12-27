"use client";

import { motion } from "motion/react";
import { useMessages } from "@/i18n/LocaleContext";

/**
 * Mot de fin de la grille, entre les dernières cards et l'ActionBar.
 *
 * `instant` : au retour d'un projet, visible dès le premier rendu pour figurer
 * dans le snapshot de la View Transition (comme les cards).
 */
export function WorkOutro({ instant }: { instant: boolean }) {
  const t = useMessages().work;
  return (
    <motion.p
      className="pt-20 text-center text-base text-zinc-400"
      style={{ fontWeight: 480, fontVariationSettings: "'wght' 480" }}
      initial={instant ? false : { opacity: 0, y: 16, rotate: -1.5 }}
      whileInView={{ opacity: 1, y: 0, rotate: 0 }}
      viewport={{ once: true, amount: "all" }}
      transition={{ type: "spring", visualDuration: 0.4, bounce: 0.32 }}
    >
      {t.outro}
    </motion.p>
  );
}
