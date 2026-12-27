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
  /** Centre du sticker, en % de la planche. */
  x: number;
  y: number;
  /** Largeur en % de la planche. Fixée par le fichier : à une autre valeur, le
   *  liseré blanc n'aurait plus la même épaisseur que sur les autres. */
  size: number;
  rotate: number;
};

// L'ordre est celui du collage : un sticker recouvre les précédents.
const BRAND_STICKERS: BrandSticker[] = [
  { name: "Apple", file: "apple", px: [354, 413], x: 15.5, y: 25, size: 27.2, rotate: -8 },
  { name: "Wooting", file: "wooting", px: [367, 286], x: 83, y: 25.5, size: 28.2, rotate: 7 },
  { name: "Haize Project", file: "haize", px: [575, 261], x: 49.5, y: 20.5, size: 44.2, rotate: 3 },
  { name: "Karo", file: "karo", px: [562, 238], x: 46, y: 35, size: 43.2, rotate: -5 },
  { name: "MSCHF", file: "mschf", px: [328, 328], x: 82.5, y: 43, size: 25.2, rotate: -8 },
  { name: "Stoots", file: "stoots", px: [523, 176], x: 20.5, y: 45.5, size: 40.2, rotate: 5 },
  { name: "Nothing", file: "nothing", px: [546, 247], x: 57, y: 51.5, size: 42, rotate: -3 },
  { name: "Trendt Vision", file: "trendt-vision", px: [497, 274], x: 20, y: 60, size: 38.2, rotate: -6 },
  { name: "Human With Attitude", file: "human-with-attitude", px: [549, 357], x: 78.5, y: 63, size: 42.2, rotate: 6 },
  { name: "Made In", file: "made-in", px: [471, 252], x: 43.5, y: 68, size: 36.2, rotate: 4 },
  { name: "On", file: "on", px: [313, 370], x: 14, y: 81, size: 24, rotate: -7 },
  { name: "Matador", file: "matador", px: [549, 208], x: 77.5, y: 79.5, size: 42.2, rotate: -6 },
  { name: "Gentle Mates", file: "gentle-mates", px: [575, 231], x: 47, y: 88, size: 44.2, rotate: 3 },
];

export function BrandStickers({ isFront }: { isFront: boolean }) {
  return (
    // La planche garde le ratio de la carte, un peu réduite et descendue pour
    // laisser de l'air sous le libellé.
    <div className="pointer-events-none absolute left-[3.5%] top-[7.5%] h-[93%] w-[93%] select-none">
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
