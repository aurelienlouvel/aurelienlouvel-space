"use client";

import { useMessages } from "@/i18n/LocaleContext";
import type { ReactNode } from "react";
import posthog from "posthog-js";
import {
  DashboardSquare01Icon,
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
// Apps : une grille d'icônes, comme sur un téléphone. Marques : de vrais stickers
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
    // Couleur choisie par oré : le liseré blanc des stickers ressort dessus.
    card: "bg-[#2E2C2E] text-white",
  },
  foundries: {
    icon: TextFontIcon,
    card: "bg-stone-100 text-stone-900",
    tile: "rounded-lg bg-white shadow-sm",
    logo: "h-full w-full object-cover",
    initial: "opacity-70",
  },
} as const;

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

const APPS_COLUMNS = 3;
const APPS_ROWS = 3;

// Les icônes rangées comme sur l'écran d'accueil d'un téléphone : trois par
// ligne, à plat, le nom dessous. La grille est calée en bas à droite de la carte ;
// s'il reste des places libres, en haut à gauche, elles sont dessinées au trait.
// Ni survol, ni lien, ni animation d'apparition : un clic passe à la story
// suivante, comme sur la carte des marques.
function AppsGrid({ items }: { items: FavoriteItem[] }) {
  const apps = items.slice(0, APPS_COLUMNS * APPS_ROWS);
  const emptySlots = APPS_COLUMNS * APPS_ROWS - apps.length;

  return (
    // Tailles en `cqw` (largeur de la grille) : les trois lignes tiennent sous le
    // libellé de la carte, quelle que soit sa largeur.
    <div className="@container pointer-events-none absolute inset-x-4 bottom-4 select-none">
      <div
        className="grid justify-between gap-y-[5.5cqw]"
        style={{ gridTemplateColumns: `repeat(${APPS_COLUMNS}, 22cqw)` }}
      >
        {Array.from({ length: emptySlots }, (_, i) => (
          <div
            key={`empty-${i}`}
            aria-hidden
            className="aspect-square self-start rounded-[22%] border border-white/20"
          />
        ))}
        {apps.map((item) => (
          <div key={item._key} className="flex flex-col items-center gap-[2cqw]">
            <div
              className={cn(
                "flex aspect-square w-full items-center justify-center overflow-hidden",
                FAVORITES_STYLE.apps.tile,
              )}
            >
              {item.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={item.logoUrl}
                  alt=""
                  draggable={false}
                  className={FAVORITES_STYLE.apps.logo}
                />
              ) : (
                <span
                  aria-hidden
                  className={cn("text-xl font-bold", FAVORITES_STYLE.apps.initial)}
                >
                  {item.name.charAt(0)}
                </span>
              )}
            </div>
            <span className="whitespace-nowrap text-[clamp(11px,4.5cqw,13px)] font-medium leading-tight text-white/90">
              {item.name}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function FavoritesCard({ slide }: { slide: FavoritesSlide }) {
  const t = useMessages().stories;
  if (slide.kind === "apps") {
    const { card, icon } = FAVORITES_STYLE.apps;
    return (
      <div className={cn("relative h-full w-full overflow-hidden", card)}>
        <CardHeader icon={slide.icon} fallback={icon} label={slide.cardTitle || t.apps} />
        <AppsGrid items={slide.items} />
      </div>
    );
  }
  if (slide.kind === "brands") {
    const { card, icon } = FAVORITES_STYLE.brands;
    return (
      <div className={cn("relative h-full w-full overflow-hidden", card)}>
        <CardHeader icon={slide.icon} fallback={icon} label={slide.cardTitle || t.brands} />
        <BrandStickers />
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
