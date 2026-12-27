"use client";

import { useMessages } from "@/i18n/LocaleContext";
import { memo, type ReactNode } from "react";
import { motion } from "motion/react";
import posthog from "posthog-js";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  DashboardSquare01Icon,
  GiftIcon,
  ShoppingBag02Icon,
  TextFontIcon,
} from "@hugeicons/core-free-icons";
import { Icon } from "@/components/primitives/Icon";
import { StoryIcon } from "./StoryIcon";
import { cn } from "@/lib/utils";
import { BrandStickers } from "./BrandStickers";
import type { StorySlide } from "./StoryCard";

// Cartes « favoris » des stories de la page Info : apps, marques, fonderies.
// Même en-tête que les autres cartes (icône 16 px + libellé en capitales).
// Apps : logos posés en vrac sur la carte. Marques : de vrais stickers
// (BrandStickers).
// Fonderies : une liste courte en bas de la carte.

type FavoritesSlide = Extract<StorySlide, { type: "favorites" }>;
type FavoriteItem = FavoritesSlide["items"][number];

function CardHeader({
  icon,
  fallback,
  label,
}: {
  icon: string | null;
  fallback: Parameters<typeof Icon>[0]["fallback"];
  label: string;
}) {
  return (
    <div className="relative flex items-center gap-1.5 p-4">
      <StoryIcon name={icon} fallback={fallback} />
      <span className="text-xs font-medium uppercase tracking-wide opacity-80">{label}</span>
    </div>
  );
}

const FAVORITES_STYLE = {
  apps: {
    icon: DashboardSquare01Icon,
    card: "bg-gradient-to-br from-zinc-800 via-zinc-900 to-black text-white",
    // Icône d'app : remplit toute la case.
    tile: "rounded-[22%] bg-zinc-700 shadow-lg ring-1 ring-white/10",
    logo: "h-full w-full object-cover",
    initial: "text-white/70",
  },
  brands: {
    icon: ShoppingBag02Icon,
    // Gris graphite : le liseré blanc des stickers ressort, sans virer au noir.
    card: "bg-[#3A3B40] text-white",
  },
  foundries: {
    icon: TextFontIcon,
    card: "bg-stone-100 text-stone-900",
    tile: "rounded-lg bg-white shadow-sm",
    logo: "h-full w-full object-cover",
    initial: "opacity-70",
  },
} as const;

// Chaque case a sa place, sa taille et sa rotation, réglées à la main. En % de
// la carte ; `size` en % de sa largeur. Jusqu'à 4 logos, une disposition plus
// grande et resserrée au centre ; trois, un triangle ; de 5 à 8, l'autre.
type StickerSlot = { left: number; top: number; size: number; rotate: number; z: number };

const SLOTS_FEW: StickerSlot[] = [
  { left: 13, top: 27, size: 33, rotate: -7, z: 2 },
  { left: 53, top: 22, size: 31, rotate: 8, z: 1 },
  { left: 22, top: 56, size: 30, rotate: 5, z: 3 },
  { left: 57, top: 58, size: 32, rotate: -9, z: 2 },
];

const SLOTS_THREE: StickerSlot[] = [
  { left: 11, top: 29, size: 35, rotate: -7, z: 2 },
  { left: 53, top: 23, size: 34, rotate: 8, z: 1 },
  { left: 31, top: 56, size: 35, rotate: 4, z: 3 },
];

const SLOTS_MANY: StickerSlot[] = [
  { left: 7, top: 22, size: 26, rotate: -8, z: 2 },
  { left: 38, top: 17, size: 24, rotate: 6, z: 1 },
  { left: 67, top: 25, size: 25, rotate: -4, z: 2 },
  { left: 21, top: 45, size: 27, rotate: 5, z: 3 },
  { left: 53, top: 47, size: 24, rotate: -10, z: 2 },
  { left: 5, top: 70, size: 23, rotate: 9, z: 1 },
  { left: 37, top: 72, size: 25, rotate: -3, z: 2 },
  { left: 68, top: 66, size: 24, rotate: 11, z: 1 },
];

const POP = { duration: 0.3, ease: "backOut" } as const;

function favoriteHref(item: FavoriteItem) {
  return item.affiliateUrl ?? item.url;
}

function trackFavoriteClick(item: FavoriteItem, kind: FavoritesSlide["kind"]) {
  posthog.capture("story_favorite_clicked", {
    kind,
    name: item.name,
    is_referral: Boolean(item.affiliateUrl),
  });
}

const StickersCard = memo(function StickersCard({
  slide,
  isFront,
}: {
  slide: FavoritesSlide;
  isFront: boolean;
}) {
  const t = useMessages().stories;
  const style = FAVORITES_STYLE.apps;
  const items = slide.items.slice(0, SLOTS_MANY.length);
  const slots =
    items.length === 3 ? SLOTS_THREE : items.length <= SLOTS_FEW.length ? SLOTS_FEW : SLOTS_MANY;

  return (
    <div className={cn("relative h-full w-full overflow-hidden", style.card)}>
      <CardHeader icon={slide.icon} fallback={style.icon} label={slide.cardTitle || t[slide.kind]} />

      {items.map((item, i) => {
        const slot = slots[i];
        const href = favoriteHref(item);
        const tile = (
          <>
            <div
              className={cn(
                "flex aspect-square w-full items-center justify-center overflow-hidden",
                style.tile,
              )}
            >
              {item.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.logoUrl} alt="" className={style.logo} />
              ) : (
                <span className={cn("text-xl font-bold", style.initial)}>{item.name.charAt(0)}</span>
              )}
            </div>
            {item.affiliateUrl && (
              <span className="absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full bg-white text-zinc-900 shadow">
                <HugeiconsIcon icon={GiftIcon} size={11} strokeWidth={2.2} />
              </span>
            )}
            {/* Le nom au survol, sous le logo, remis droit. */}
            <span
              className="pointer-events-none absolute left-1/2 top-full mt-1.5 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/75 px-2 py-0.5 text-[0.6875rem] font-medium text-white opacity-0 transition-opacity group-hover:opacity-100"
              style={{ rotate: `${-slot.rotate}deg` }}
            >
              {item.name}
            </span>
          </>
        );
        return (
          <motion.div
            key={item._key}
            className="group absolute hover:!z-20"
            style={{ left: `${slot.left}%`, top: `${slot.top}%`, width: `${slot.size}%`, zIndex: slot.z }}
            initial={{ opacity: 0, scale: 0, rotate: 0 }}
            animate={
              isFront
                ? { opacity: 1, scale: 1, rotate: slot.rotate }
                : { opacity: 0, scale: 0, rotate: 0 }
            }
            whileHover={{ scale: 1.08, rotate: 0 }}
            transition={{ ...POP, delay: isFront ? 0.1 + i * 0.06 : 0 }}
          >
            {href ? (
              <a
                href={href}
                target="_blank"
                rel={item.affiliateUrl ? "sponsored noreferrer" : "noreferrer"}
                aria-label={item.name}
                // Un clic sur le lien ne fait pas passer à la story suivante.
                onClick={(e) => {
                  e.stopPropagation();
                  trackFavoriteClick(item, slide.kind);
                }}
                className="relative block"
              >
                {tile}
              </a>
            ) : (
              <div className="relative" aria-label={item.name}>
                {tile}
              </div>
            )}
          </motion.div>
        );
      })}
    </div>
  );
});

export function FavoritesCard({ slide, isFront = true }: { slide: FavoritesSlide; isFront?: boolean }) {
  const t = useMessages().stories;
  if (slide.kind === "apps") return <StickersCard slide={slide} isFront={isFront} />;
  if (slide.kind === "brands") {
    const { card, icon } = FAVORITES_STYLE.brands;
    return (
      <div className={cn("relative h-full w-full overflow-hidden", card)}>
        <CardHeader icon={slide.icon} fallback={icon} label={slide.cardTitle || t.brands} />
        <BrandStickers isFront={isFront} />
      </div>
    );
  }

  const style = FAVORITES_STYLE.foundries;
  const items = slide.items.slice(0, 4);

  return (
    <div className={cn("relative flex h-full w-full flex-col overflow-hidden", style.card)}>
      <CardHeader icon={slide.icon} fallback={style.icon} label={slide.cardTitle || t[slide.kind]} />

      <ul className="mt-auto flex flex-col gap-3 p-4 pt-0">
        {items.map((item) => {
          const row: ReactNode = (
            <>
              <div
                className={cn(
                  "flex size-11 shrink-0 items-center justify-center overflow-hidden",
                  style.tile,
                )}
              >
                {item.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.logoUrl} alt="" className={style.logo} />
                ) : (
                  <span className={cn("text-lg font-bold", style.initial)}>{item.name.charAt(0)}</span>
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate text-base font-semibold leading-tight">{item.name}</p>
                {item.note && <p className="mt-0.5 truncate text-xs text-stone-500">{item.note}</p>}
              </div>
            </>
          );
          const href = favoriteHref(item);
          return (
            <li key={item._key}>
              {href ? (
                <a
                  href={href}
                  target="_blank"
                  rel={item.affiliateUrl ? "sponsored noreferrer" : "noreferrer"}
                  // Un clic sur le lien ne fait pas passer à la story suivante.
                  onClick={(e) => {
                    e.stopPropagation();
                    trackFavoriteClick(item, slide.kind);
                  }}
                  className="flex items-center gap-3 transition-opacity hover:opacity-80"
                >
                  {row}
                </a>
              ) : (
                <div className="flex items-center gap-3">{row}</div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
