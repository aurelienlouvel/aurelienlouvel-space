"use client";

import { motion } from "motion/react";
import { EASE_OUT } from "@/lib/easings";

// Marques favorites de /info, collées en vrac sur la carte comme des stickers.
// La liste vit ici et pas dans Sanity : chaque sticker est une image préparée
// (découpe blanche, vinyle mat) avec sa place réglée à la main.
// Aucun survol ni lien : un clic passe à la story suivante, comme partout.

type BrandSticker = {
  name: string;
  file: string;
  /** Taille du fichier, pour réserver le bon ratio. */
  px: [number, number];
  /** Centre du sticker, en % de la carte. */
  x: number;
  y: number;
  /** Largeur en % de la carte. Fixée par le fichier : à une autre valeur, le
   *  liseré blanc n'aurait plus la même épaisseur que sur les autres. */
  size: number;
  rotate: number;
};

// L'ordre est celui du collage : un sticker recouvre les précédents.
const BRAND_STICKERS: BrandSticker[] = [
  { name: "Apple", file: "apple", px: [322, 382], x: 15.5, y: 25, size: 24.8, rotate: -8 },
  { name: "Wooting", file: "wooting", px: [335, 255], x: 83, y: 25.5, size: 25.8, rotate: 7 },
  { name: "Haize Project", file: "haize", px: [543, 230], x: 49.5, y: 20.5, size: 41.8, rotate: 3 },
  { name: "Karo", file: "karo", px: [530, 207], x: 46, y: 35, size: 40.8, rotate: -5 },
  { name: "MSCHF", file: "mschf", px: [296, 296], x: 82.5, y: 43, size: 22.8, rotate: -8 },
  { name: "Stoots", file: "stoots", px: [491, 144], x: 20.5, y: 45.5, size: 37.8, rotate: 5 },
  { name: "Nothing", file: "nothing", px: [515, 216], x: 57, y: 51.5, size: 39.6, rotate: -3 },
  { name: "Trendt Vision", file: "trendt-vision", px: [465, 242], x: 20, y: 60, size: 35.8, rotate: -6 },
  { name: "Human With Attitude", file: "human-with-attitude", px: [517, 326], x: 78.5, y: 63, size: 39.8, rotate: 6 },
  { name: "Made In", file: "made-in", px: [439, 221], x: 43.5, y: 68, size: 33.8, rotate: 4 },
  { name: "On", file: "on", px: [281, 338], x: 14, y: 81, size: 21.6, rotate: -7 },
  { name: "Matador", file: "matador", px: [517, 177], x: 77.5, y: 79.5, size: 39.8, rotate: -6 },
  { name: "Gentle Mates", file: "gentle-mates", px: [543, 199], x: 47, y: 88, size: 41.8, rotate: 3 },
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
