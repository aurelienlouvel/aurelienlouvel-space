/**
 * /play à plusieurs : ce que le navigateur et le serveur s'échangent (`/api/play-room`).
 * Partagé par les deux, et par `scripts/play-room-dev.ts` : pas d'alias `@/` ici.
 *
 * Les positions sont en unités du plan, ramenées dans la tuile qui se répète.
 */

export const LIMITS = {
  name: 20,
  comment: 140,
  /** Au-delà, les plus anciens ne sont plus affichés. */
  marks: 300,
} as const;

/** Les stickers à coller, dessinés dans `components/play/room/PixelSticker.tsx`. */
export const STICKER_IDS = ["heart", "smile", "star", "flower", "bolt", "ghost", "cherry", "eyes"] as const;
export type StickerId = (typeof STICKER_IDS)[number];

type MarkBase = { id: string; name: string; x: number; y: number; at: string };
export type StickerMark = MarkBase & { kind: "sticker"; sticker: StickerId; rot: number };
export type CommentMark = MarkBase & { kind: "comment"; text: string };
/** `mine` : posé par ce visiteur, qui peut donc le retirer. */
export type Mark = (StickerMark | CommentMark) & { mine: boolean };

/** Ce que le visiteur envoie pour poser quelque chose : le serveur ajoute le nom et la date. */
export type NewMark =
  | { id: string; kind: "sticker"; sticker: StickerId; rot: number; x: number; y: number }
  | { id: string; kind: "comment"; text: string; x: number; y: number };

export type Peer = { id: string; name: string };

/** Pourquoi le serveur refuse une pose. */
export type Refusal = "slow" | "link" | "failed";

export type ClientMessage =
  /** Premier message : `secret` prouve d'une visite à l'autre qu'un élément est à soi. */
  | { t: "hello"; secret: string }
  | { t: "join"; name: string }
  | { t: "leave" }
  | { t: "cursor"; x: number; y: number }
  /** Le curseur a quitté le plan. */
  | { t: "away" }
  | { t: "add"; mark: NewMark }
  | { t: "remove"; id: string };

export type ServerMessage =
  | { t: "welcome"; marks: Mark[]; peers: Peer[] }
  | { t: "peer"; peer: Peer }
  | { t: "gone"; id: string }
  | { t: "cursor"; id: string; x: number; y: number }
  | { t: "away"; id: string }
  | { t: "mark"; mark: Mark }
  | { t: "unmark"; id: string }
  /** `id` vide : c'est le pseudo qui est refusé. */
  | { t: "refused"; id: string; why: Refusal };

/** Une ligne, sans caractères de contrôle ni espaces en trop, coupée à `max` caractères. */
export function cleanText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  const line = value.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+/gu, (c) => (c === "\u200d" ? c : " "));
  return [...line.replace(/\s+/g, " ").trim()].slice(0, max).join("").trim();
}

const LINK = /(https?:|www\.|\b[a-z0-9-]+\.(com|net|org|io|ru|cn|xyz|top|info|shop|site|online|link|fr)\b)/i;

/** Une adresse web, refusée dans un pseudo ou un commentaire : c'est l'essentiel du spam. */
export function hasLink(text: string): boolean {
  return LINK.test(text);
}
