"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { markWorkReturn } from "@/lib/scroll";

/** Ferme la page projet : retour à la grille /work, là où on l'avait laissée. */
export function useCloseProject() {
  const router = useRouter();
  return useCallback(() => {
    markWorkReturn();
    router.push("/work", { scroll: false, transitionTypes: ["nav-back"] });
  }, [router]);
}
