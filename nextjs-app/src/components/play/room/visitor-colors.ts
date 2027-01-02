import type { CSSProperties } from "react";
import { COLOR_IDS, type ColorId, type VisitorColor } from "@/lib/play-room/protocol";

/** Les couleurs toutes faites, celles du site d'abord ; `hue` : leur place sur la réglette. */
const PRESETS: Record<ColorId, { css: string; hue: number }> = {
  blue: { css: "var(--color-main-500)", hue: 226 },
  green: { css: "var(--color-emerald-500)", hue: 163 },
  pink: { css: "var(--color-pink-500)", hue: 354 },
  violet: { css: "var(--color-violet-500)", hue: 293 },
  yellow: { css: "var(--color-amber-400)", hue: 84 },
  orange: { css: "var(--color-orange-500)", hue: 48 },
  red: { css: "var(--color-red-500)", hue: 25 },
  black: { css: "var(--color-zinc-900)", hue: 0 },
};

const isPreset = (color: VisitorColor): color is ColorId => (COLOR_IDS as readonly string[]).includes(color);

/** Clarté et intensité fixes : le blanc reste lisible sur toutes les teintes. */
const hueCss = (hue: number) => `oklch(0.7 0.17 ${hue})`;

export function visitorHue(color: VisitorColor) {
  return isPreset(color) ? PRESETS[color].hue : Number(color.slice(4));
}

/** Pose `--visitor`, que lisent les classes ci-dessous. */
export function visitorStyle(color: VisitorColor) {
  return { "--visitor": isPreset(color) ? PRESETS[color].css : hueCss(visitorHue(color)) } as CSSProperties;
}

/** Aplat, pastille claire, texte ou tracé. */
export const VISITOR = {
  solid: "bg-(--visitor)",
  soft: "bg-[color-mix(in_oklab,var(--visitor)_10%,white)] text-[color-mix(in_oklab,var(--visitor)_72%,black)]",
  ink: "text-(--visitor)",
};

/** Le fond de la réglette : toutes les teintes qu'elle propose. */
export const HUE_TRACK = `linear-gradient(to right, ${Array.from({ length: 37 }, (_, i) => hueCss(i * 10)).join(", ")})`;
