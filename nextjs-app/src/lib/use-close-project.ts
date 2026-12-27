"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/i18n/LocaleContext";
import { localizePath } from "@/i18n/locale";
import { markWorkReturn } from "@/lib/scroll";

/** Ferme la page projet : retour à la grille /work, là où on l'avait laissée. */
export function useCloseProject() {
  const router = useRouter();
  const locale = useLocale();
  return useCallback(() => {
    markWorkReturn();
    router.push(localizePath("/work", locale), { scroll: false, transitionTypes: ["nav-back"] });
  }, [router, locale]);
}
