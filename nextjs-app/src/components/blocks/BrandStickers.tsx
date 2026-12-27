"use client";

import { motion } from "motion/react";
import { EASE_OUT } from "@/lib/easings";

// Marques favorites de /info, collées en vrac sur la carte comme des stickers.
// La liste vit ici et pas dans Sanity : chaque sticker est une image préparée
// (découpe blanche, reflet, coin décollé) avec sa place réglée à la main.
// Aucun survol ni lien : un clic passe à la story suivante, comme partout.

type BrandSticker = {
  name: string;
  file: string;
  /** Taille du fichier, pour réserver le bon ratio. */
  px: [number, number];
  /** Centre du sticker, en % de la carte. */
  x: number;
  y: number;
  /** Largeur en % de la carte. */
  size: number;
  rotate: number;
};

// L'ordre est celui du collage : un sticker recouvre les précédents.
const BRAND_STICKERS: BrandSticker[] = [
  { name: "Apple", file: "apple", px: [382, 469], x: 16, y: 27, size: 24, rotate: -8 },
  { name: "Wooting", file: "wooting", px: [554, 384], x: 83, y: 26, size: 28, rotate: 8 },
  { name: "Haize Project", file: "haize", px: [561, 227], x: 49, y: 20, size: 42, rotate: 4 },
  { name: "MSCHF", file: "mschf", px: [396, 396], x: 82, y: 44, size: 23, rotate: -9 },
  { name: "Karo", file: "karo", px: [561, 232], x: 48, y: 35, size: 43, rotate: -5 },
  { name: "On", file: "on", px: [446, 525], x: 14, y: 81, size: 22, rotate: -7 },
  { name: "Trendt Vision", file: "trendt-vision", px: [528, 257], x: 20, y: 61, size: 35, rotate: -6 },
  { name: "Stoots", file: "stoots", px: [561, 150], x: 20, y: 45, size: 36, rotate: 6 },
  { name: "Human With Attitude", file: "human-with-attitude", px: [513, 309], x: 78, y: 63, size: 39, rotate: 7 },
  { name: "Nothing", file: "nothing", px: [561, 217], x: 55, y: 50, size: 37, rotate: -3 },
  { name: "Made In", file: "made-in", px: [561, 279], x: 43, y: 69, size: 33, rotate: 4 },
  { name: "Matador", file: "matador", px: [561, 213], x: 78, y: 81, size: 41, rotate: -7 },
  { name: "Gentle Mates", file: "gentle-mates", px: [561, 228], x: 46, y: 88, size: 45, rotate: 3 },
];

export function BrandStickers({ isFront }: { isFront: boolean }) {
  return (
    <div className="pointer-events-none absolute inset-0 select-none">
      {BRAND_STICKERS.map((sticker, i) => (
        <div
          key={sticker.file}
          className="absolute -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${sticker.x}%`, top: `${sticker.y}%`, width: `${sticker.size}%` }}
        >
          <motion.img
            src={`/stickers/${sticker.file}.webp`}
            alt={sticker.name}
            width={sticker.px[0]}
            height={sticker.px[1]}
            draggable={false}
            className="block h-auto w-full"
            // Collé d'un geste : il arrive de près, un peu de travers, et se pose.
            initial={{ opacity: 0, scale: 1.5, rotate: sticker.rotate + 10 }}
            animate={
              isFront
                ? { opacity: 1, scale: 1, rotate: sticker.rotate }
                : { opacity: 0, scale: 1.5, rotate: sticker.rotate + 10 }
            }
            transition={{ duration: 0.28, ease: EASE_OUT, delay: isFront ? 0.15 + i * 0.05 : 0 }}
          />
        </div>
      ))}
    </div>
  );
}
