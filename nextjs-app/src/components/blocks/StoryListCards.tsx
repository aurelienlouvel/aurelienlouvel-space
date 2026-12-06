"use client";

import { memo, type ReactNode } from "react";
import { motion } from "motion/react";
import posthog from "posthog-js";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Bicycle01Icon,
  Clock01Icon,
  DashboardSquare01Icon,
  FilmIcon,
  GiftIcon,
  GameController03Icon,
  StarIcon,
  SwimmingIcon,
  TextFontIcon,
  WalkingIcon,
  WorkoutRunIcon,
} from "@hugeicons/core-free-icons";
import { Icon } from "@/components/primitives/Icon";
import { cn } from "@/lib/utils";
import type { StorySlide } from "./StoryCard";

// Cartes « liste » des stories de la page Info : les 3 dernières activités d'une
// source (Strava, films, Valorant) et les favoris (apps, fonderies). Même en-tête
// que les autres cartes (icône 16 px + libellé en capitales), puis une liste
// courte posée en bas de la carte.

type RecentSlide = Extract<StorySlide, { type: "recent" }>;
type FavoritesSlide = Extract<StorySlide, { type: "favorites" }>;

function CardHeader({
  icon,
  fallback,
  label,
  className,
}: {
  icon: string | null;
  fallback: Parameters<typeof Icon>[0]["fallback"];
  label: string;
  className?: string;
}) {
  return (
    <div className={cn("relative flex items-center gap-1.5 p-4", className)}>
      <Icon name={icon} fallback={fallback} size={16} strokeWidth={2} />
      <span className="text-xs font-medium uppercase tracking-wide opacity-80">{label}</span>
    </div>
  );
}

// ─── Recent activity ────────────────────────────────────────────────────────

const RECENT_STYLE = {
  strava: {
    label: "Recent runs",
    icon: WorkoutRunIcon,
    background: `
      radial-gradient(ellipse at 88% 8%, rgba(251,146,60,0.60) 0%, transparent 55%),
      radial-gradient(ellipse at 12% 92%, rgba(249,115,22,0.34) 0%, transparent 50%),
      linear-gradient(150deg, #c2410c 0%, #ea580c 30%, #9a3412 66%, #5a1e0a 100%)
    `,
  },
  letterboxd: {
    label: "Recent movies",
    icon: FilmIcon,
    background: "linear-gradient(160deg, #292524 0%, #1c1917 60%, #0c0a09 100%)",
  },
  valorant: {
    label: "Recent games",
    icon: GameController03Icon,
    background: `
      radial-gradient(ellipse at 85% 10%, rgba(255,70,85,0.45) 0%, transparent 55%),
      linear-gradient(160deg, #1f2731 0%, #0f1923 70%, #0a1017 100%)
    `,
  },
} as const;

function activityIcon(type: string | null) {
  const t = type?.toLowerCase() ?? "";
  if (t === "ride" || t === "virtualride" || t === "ebikeride") return Bicycle01Icon;
  if (t === "swim") return SwimmingIcon;
  if (t === "walk" || t === "hike") return WalkingIcon;
  return WorkoutRunIcon;
}

function RecentThumb({ item, source }: { item: RecentSlide["items"][number]; source: RecentSlide["source"] }) {
  if (item.imageUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={item.imageUrl}
        alt=""
        className={cn(
          "shrink-0 object-cover shadow-md",
          source === "letterboxd" ? "h-12 w-8 rounded-md" : "size-10 rounded-lg bg-white/10",
        )}
      />
    );
  }
  return (
    <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-white/15">
      <HugeiconsIcon
        icon={source === "strava" ? activityIcon(item.kind) : Clock01Icon}
        size={18}
        strokeWidth={2}
      />
    </div>
  );
}

export function RecentCard({ slide }: { slide: RecentSlide }) {
  const style = RECENT_STYLE[slide.source];
  const items = slide.items.slice(0, 3);

  return (
    <div
      className="relative flex h-full w-full flex-col overflow-hidden text-white"
      style={{ background: style.background }}
    >
      {/* Films : l'affiche du plus récent, floutée, en fond. */}
      {slide.source === "letterboxd" && items[0]?.imageUrl && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={items[0].imageUrl}
            alt=""
            className="absolute inset-0 h-full w-full scale-125 object-cover opacity-60 blur-xl"
          />
          <div className="absolute inset-0 bg-black/55" />
        </>
      )}

      <CardHeader icon={slide.icon} fallback={style.icon} label={slide.cardTitle || style.label} />

      {items.length === 0 ? (
        <p className="relative mt-auto p-5 text-sm text-white/60">Nothing yet.</p>
      ) : (
        <ul className="relative mt-auto flex flex-col gap-3 p-4 pt-0">
          {items.map((item, i) => {
            const row = (
              <>
                <RecentThumb item={item} source={slide.source} />
                <div className="min-w-0 flex-1">
                  <p className="flex items-baseline gap-1.5 text-sm font-semibold leading-tight">
                    {item.badge && (
                      <span className="shrink-0" style={{ color: item.badge.color }}>
                        {item.badge.label}
                      </span>
                    )}
                    <span className="truncate">{item.title}</span>
                  </p>
                  {item.meta && (
                    <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-white/70">
                      {item.rating != null && (
                        <HugeiconsIcon icon={StarIcon} size={10} strokeWidth={2.5} className="shrink-0" />
                      )}
                      {item.meta}
                    </p>
                  )}
                </div>
                {item.date && (
                  <span className="shrink-0 self-start pt-0.5 text-[0.625rem] font-medium text-white/50">
                    {item.date}
                  </span>
                )}
              </>
            );
            return (
              <li key={i}>
                {item.url ? (
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noreferrer"
                    // Un clic sur le lien ne fait pas passer à la story suivante.
                    onClick={(e) => e.stopPropagation()}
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
      )}
    </div>
  );
}

// ─── Favoris (apps, fonderies) ──────────────────────────────────────────────

const FAVORITES_STYLE = {
  apps: {
    label: "Apps",
    icon: DashboardSquare01Icon,
    card: "bg-gradient-to-br from-zinc-800 via-zinc-900 to-black text-white",
    note: "text-white/70",
    tile: "rounded-[22%] bg-white/10",
  },
  foundries: {
    label: "Favorite foundries",
    icon: TextFontIcon,
    card: "bg-stone-100 text-stone-900",
    note: "text-stone-500",
    tile: "rounded-lg bg-white shadow-sm",
  },
} as const;

function FavoriteLogo({
  item,
  tileClass,
}: {
  item: FavoritesSlide["items"][number];
  tileClass: string;
}) {
  return (
    <div className={cn("flex size-11 shrink-0 items-center justify-center overflow-hidden", tileClass)}>
      {item.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.logoUrl} alt="" className="h-full w-full object-cover" />
      ) : (
        <span className="text-lg font-bold opacity-70">{item.name.charAt(0)}</span>
      )}
    </div>
  );
}

// Apps en vrac, comme des stickers posés sur la carte (même esprit que la carte
// jeux de société) : chaque case a sa place, sa taille et sa rotation, réglées à
// la main. En % de la carte ; `size` en % de sa largeur. Jusqu'à 4 apps, une
// disposition plus grande et resserrée au centre ; de 5 à 8, l'autre.
type AppSlot = { left: number; top: number; size: number; rotate: number; z: number };

const APP_SLOTS_FEW: AppSlot[] = [
  { left: 13, top: 27, size: 33, rotate: -7, z: 2 },
  { left: 53, top: 22, size: 31, rotate: 8, z: 1 },
  { left: 22, top: 56, size: 30, rotate: 5, z: 3 },
  { left: 57, top: 58, size: 32, rotate: -9, z: 2 },
];

// Trois apps : un triangle, pour que la carte reste équilibrée.
const APP_SLOTS_THREE: AppSlot[] = [
  { left: 11, top: 29, size: 35, rotate: -7, z: 2 },
  { left: 53, top: 23, size: 34, rotate: 8, z: 1 },
  { left: 31, top: 56, size: 35, rotate: 4, z: 3 },
];

const APP_SLOTS_MANY: AppSlot[] = [
  { left: 7, top: 22, size: 26, rotate: -8, z: 2 },
  { left: 38, top: 17, size: 24, rotate: 6, z: 1 },
  { left: 67, top: 25, size: 25, rotate: -4, z: 2 },
  { left: 21, top: 45, size: 27, rotate: 5, z: 3 },
  { left: 53, top: 47, size: 24, rotate: -10, z: 2 },
  { left: 5, top: 70, size: 23, rotate: 9, z: 1 },
  { left: 37, top: 72, size: 25, rotate: -3, z: 2 },
  { left: 68, top: 66, size: 24, rotate: 11, z: 1 },
];

const APP_POP = { duration: 0.3, ease: "backOut" } as const;

function favoriteHref(item: FavoritesSlide["items"][number]) {
  return item.affiliateUrl ?? item.url;
}

function trackFavoriteClick(item: FavoritesSlide["items"][number], kind: FavoritesSlide["kind"]) {
  posthog.capture("story_favorite_clicked", {
    kind,
    name: item.name,
    is_referral: Boolean(item.affiliateUrl),
  });
}

const AppsCard = memo(function AppsCard({
  slide,
  isFront,
}: {
  slide: FavoritesSlide;
  isFront: boolean;
}) {
  const style = FAVORITES_STYLE.apps;
  const apps = slide.items.slice(0, APP_SLOTS_MANY.length);
  const slots =
    apps.length === 3
      ? APP_SLOTS_THREE
      : apps.length <= APP_SLOTS_FEW.length
        ? APP_SLOTS_FEW
        : APP_SLOTS_MANY;

  return (
    <div className={cn("relative h-full w-full overflow-hidden", style.card)}>
      <CardHeader icon={slide.icon} fallback={style.icon} label={slide.cardTitle || style.label} />

      {apps.map((item, i) => {
        const slot = slots[i];
        const href = favoriteHref(item);
        const tile = (
          <>
            <div className="flex aspect-square w-full items-center justify-center overflow-hidden rounded-[22%] bg-zinc-700 shadow-lg ring-1 ring-white/10">
              {item.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.logoUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                <span className="text-xl font-bold text-white/70">{item.name.charAt(0)}</span>
              )}
            </div>
            {item.affiliateUrl && (
              <span className="absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full bg-white text-zinc-900 shadow">
                <HugeiconsIcon icon={GiftIcon} size={11} strokeWidth={2.2} />
              </span>
            )}
            {/* Le nom au survol, sous l'icône, remis droit. */}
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
            transition={{ ...APP_POP, delay: isFront ? 0.1 + i * 0.06 : 0 }}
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
                  trackFavoriteClick(item, "apps");
                }}
                className="relative block"
              >
                {tile}
              </a>
            ) : (
              <div className="relative">{tile}</div>
            )}
          </motion.div>
        );
      })}
    </div>
  );
});

export function FavoritesCard({ slide, isFront = true }: { slide: FavoritesSlide; isFront?: boolean }) {
  const style = FAVORITES_STYLE[slide.kind];

  if (slide.kind === "apps") return <AppsCard slide={slide} isFront={isFront} />;

  const items = slide.items.slice(0, 4);

  return (
    <div className={cn("relative flex h-full w-full flex-col overflow-hidden", style.card)}>
      <CardHeader icon={slide.icon} fallback={style.icon} label={slide.cardTitle || style.label} />

      <ul className="mt-auto flex flex-col gap-3 p-4 pt-0">
        {items.map((item) => {
          const row: ReactNode = (
            <>
              <FavoriteLogo item={item} tileClass={style.tile} />
              <div className="min-w-0">
                <p className="truncate text-base font-semibold leading-tight">{item.name}</p>
                {item.note && <p className={cn("mt-0.5 truncate text-xs", style.note)}>{item.note}</p>}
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
