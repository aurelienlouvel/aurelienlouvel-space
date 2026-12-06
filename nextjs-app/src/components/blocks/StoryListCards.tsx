"use client";

import type { ReactNode } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Bicycle01Icon,
  Clock01Icon,
  DashboardSquare01Icon,
  FilmIcon,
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
    label: "Favorite apps",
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

export function FavoritesCard({ slide }: { slide: FavoritesSlide }) {
  const style = FAVORITES_STYLE[slide.kind];

  // Apps : une grille d'icônes façon écran d'accueil (jusqu'à 8, 4 par rangée),
  // le nom sous l'icône. Fonderies : une liste (jusqu'à 4), le nom en grand.
  if (slide.kind === "apps") {
    const apps = slide.items.slice(0, 8);
    return (
      <div className={cn("relative flex h-full w-full flex-col overflow-hidden", style.card)}>
        <CardHeader icon={slide.icon} fallback={style.icon} label={slide.cardTitle || style.label} />
        <ul className="mt-auto grid grid-cols-4 gap-x-2 gap-y-3 p-4 pt-0">
          {apps.map((item) => {
            const tile: ReactNode = (
              <>
                <div
                  className={cn(
                    "flex aspect-square w-full items-center justify-center overflow-hidden",
                    style.tile,
                  )}
                >
                  {item.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.logoUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <span className="text-lg font-bold opacity-70">{item.name.charAt(0)}</span>
                  )}
                </div>
                <span className={cn("mt-1 block w-full truncate text-center text-[0.6875rem] font-medium", style.note)}>
                  {item.name}
                </span>
              </>
            );
            return (
              <li key={item._key} className="min-w-0">
                {item.url ? (
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noreferrer"
                    // Un clic sur le lien ne fait pas passer à la story suivante.
                    onClick={(e) => e.stopPropagation()}
                    className="block transition-transform hover:scale-105"
                    title={item.note ?? item.name}
                  >
                    {tile}
                  </a>
                ) : (
                  <div title={item.note ?? item.name}>{tile}</div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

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
          return (
            <li key={item._key}>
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
    </div>
  );
}
