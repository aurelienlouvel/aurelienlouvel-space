import type { ColorId } from "@/lib/play-room/protocol";

/** Les couleurs des visiteurs : celles du site d'abord. `solid` : aplat, `soft` : pastille, `ink` : texte et tracé. */
export const VISITOR_COLORS: Record<ColorId, { solid: string; soft: string; ink: string }> = {
  blue: { solid: "bg-main-500", soft: "bg-main-50 text-main-700", ink: "text-main-500" },
  green: { solid: "bg-emerald-500", soft: "bg-emerald-50 text-emerald-700", ink: "text-emerald-500" },
  pink: { solid: "bg-pink-500", soft: "bg-pink-50 text-pink-700", ink: "text-pink-500" },
  violet: { solid: "bg-violet-500", soft: "bg-violet-50 text-violet-700", ink: "text-violet-500" },
  yellow: { solid: "bg-amber-400", soft: "bg-amber-50 text-amber-700", ink: "text-amber-400" },
  orange: { solid: "bg-orange-500", soft: "bg-orange-50 text-orange-700", ink: "text-orange-500" },
  red: { solid: "bg-red-500", soft: "bg-red-50 text-red-700", ink: "text-red-500" },
  black: { solid: "bg-zinc-900", soft: "bg-zinc-100 text-zinc-900", ink: "text-zinc-900" },
};
