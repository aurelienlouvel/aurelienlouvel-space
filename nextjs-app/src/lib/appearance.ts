"use client";

import { useSyncExternalStore } from "react";

/**
 * La couleur et la police du site, choisies dans les bulles du logo (`nav/LogoBubbles`).
 * Elles sont des attributs de `<html>` (`data-accent`, `data-font`), que `globals.css`
 * traduit en variables, et le navigateur les retient. `appearance-boot.ts` les repose
 * avant le premier affichage.
 */
export const ACCENTS = ["blue", "green", "pink"] as const;
export const FONTS = ["sans", "serif", "mono"] as const;
export type Accent = (typeof ACCENTS)[number];
export type Font = (typeof FONTS)[number];

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function choose(name: "accent" | "font", value: string) {
  document.documentElement.dataset[name] = value;
  try {
    localStorage.setItem(name, value);
  } catch {
    // Sans stockage, le choix tient le temps de la page.
  }
  for (const listener of listeners) listener();
}

export const setAccent = (accent: Accent) => choose("accent", accent);
export const setFont = (font: Font) => choose("font", font);

export function useAccent(): Accent {
  return useSyncExternalStore(
    subscribe,
    () => ACCENTS.find((a) => a === document.documentElement.dataset.accent) ?? "blue",
    () => "blue",
  );
}

export function useFont(): Font {
  return useSyncExternalStore(
    subscribe,
    () => FONTS.find((f) => f === document.documentElement.dataset.font) ?? "sans",
    () => "sans",
  );
}
