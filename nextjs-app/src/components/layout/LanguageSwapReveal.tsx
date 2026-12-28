"use client";

import { useEffect } from "react";
import { revealLanguage } from "@/lib/language-swap";

/** Finit l'animation de changement de langue sur la page traduite. */
export function LanguageSwapReveal() {
  useEffect(() => {
    void revealLanguage();
  }, []);
  return null;
}
