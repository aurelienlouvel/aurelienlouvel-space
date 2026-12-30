"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  FullscreenIcon,
  MinusSignIcon,
  PlusSignIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { MediaItem } from "@/sanity/queries";
import { Button } from "@/components/ui/Button";
import { useMessages } from "@/i18n/LocaleContext";
import { buildImageUrl } from "@/lib/sanity-image";

/** Hauteur de référence d'un média sur la planche ; tout le reste se règle au zoom. */
const ITEM_H = 1000;
const ITEM_GAP = 80;
/** Marge autour de la planche, en px d'écran */
const PAD = 24;
const ZOOM_STEP = 1.5;
/** Zoom maximal, en multiples du cadrage « hauteur entière » : au moins MIN_MAX,
 * puis jusqu'à la taille réelle du fichier, pour ne pas zoomer dans le flou. */
const MIN_MAX = 2;
const MAX_ZOOM = 8;

type View = { x: number; y: number; k: number };
type Point = { x: number; y: number };

const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));

/** Planche plus petite que le cadre : centrée. Plus grande : elle ne quitte pas ses bords. */
const clampAxis = (pos: number, size: number, frame: number) =>
  size + PAD * 2 <= frame
    ? (frame - size) / 2
    : clamp(pos, frame - size - PAD, PAD);

/**
 * Planche de médias à explorer (benchmark, wireframes…) : on glisse pour se
 * déplacer, on zoome avec les boutons, un pincement ou ⌘ / Ctrl + molette.
 * La molette seule n'est jamais captée : la page continue de défiler. Au doigt,
 * un geste vertical fait défiler la page, un geste horizontal déplace la planche.
 */
export function MediaCanvas({ items }: { items: MediaItem[] }) {
  const t = useMessages().canvas;
  const frameRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const view = useRef<View>({ x: 0, y: 0, k: 0 });
  const pointers = useRef(new Map<number, Point>());
  const moved = useRef(false);
  const [limits, setLimits] = useState({ min: true, max: false });

  const media = items.filter(
    (i) => i.mediaType === "image" && i.imageRef && i.imageWidth && i.imageHeight,
  );
  const widths = media.map((i) => (i.imageWidth! / i.imageHeight!) * ITEM_H);
  const boardW =
    widths.reduce((a, b) => a + b, 0) + Math.max(0, media.length - 1) * ITEM_GAP;

  const native = Math.max(0, ...media.map((i) => i.imageHeight!)) / ITEM_H;

  /** Zooms utiles pour ce cadre : planche entière, hauteur entière, maximum. */
  const zooms = useCallback(() => {
    const f = frameRef.current!;
    const height = (f.clientHeight - PAD * 2) / ITEM_H;
    const all = Math.min(height, (f.clientWidth - PAD * 2) / boardW);
    return { all, height, max: clamp(native, height * MIN_MAX, height * MAX_ZOOM) };
  }, [boardW, native]);

  const apply = useCallback(
    (next: View, animate = false) => {
      const f = frameRef.current;
      const b = boardRef.current;
      if (!f || !b) return;
      const z = zooms();
      const k = clamp(next.k, z.all, z.max);
      const v = {
        k,
        x: clampAxis(next.x, boardW * k, f.clientWidth),
        y: clampAxis(next.y, ITEM_H * k, f.clientHeight),
      };
      view.current = v;
      b.style.transition =
        animate && !matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "transform 300ms cubic-bezier(0.2, 0, 0, 1)"
          : "none";
      b.style.transform = `translate(${v.x}px, ${v.y}px) scale(${v.k})`;
      const min = k <= z.all * 1.001;
      const max = k >= z.max * 0.999;
      setLimits((l) => (l.min === min && l.max === max ? l : { min, max }));
    },
    [boardW, zooms],
  );

  /** Zoome en gardant fixe le point `at` du cadre (son centre par défaut). */
  const zoomBy = useCallback(
    (factor: number, at?: Point, animate = false) => {
      const f = frameRef.current;
      if (!f) return;
      const p = at ?? { x: f.clientWidth / 2, y: f.clientHeight / 2 };
      const { x, y, k } = view.current;
      const z = zooms();
      const nk = clamp(k * factor, z.all, z.max);
      const r = nk / k;
      apply({ k: nk, x: p.x - (p.x - x) * r, y: p.y - (p.y - y) * r }, animate);
    },
    [apply, zooms],
  );

  // Cadrage d'ouverture : toute la hauteur, calée à gauche. Tant qu'on n'a pas
  // touché à la planche il suit la taille du cadre ; ensuite on garde la vue.
  useEffect(() => {
    const f = frameRef.current;
    if (!f) return;
    const ro = new ResizeObserver(() => {
      apply(
        moved.current ? view.current : { x: PAD, y: PAD, k: zooms().height },
      );
    });
    ro.observe(f);
    return () => ro.disconnect();
  }, [apply, zooms]);

  // Écouteur natif : React pose les siens en passif, or il faut empêcher le zoom
  // de la page pendant un pincement au trackpad (reçu comme Ctrl + molette).
  useEffect(() => {
    const f = frameRef.current;
    if (!f) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return; // la page défile normalement
      e.preventDefault();
      e.stopPropagation();
      moved.current = true;
      const r = f.getBoundingClientRect();
      const delta = clamp(e.deltaY * (e.deltaMode === 1 ? 16 : 1), -50, 50);
      zoomBy(Math.exp(-delta * 0.01), {
        x: e.clientX - r.left,
        y: e.clientY - r.top,
      });
    };
    f.addEventListener("wheel", onWheel, { passive: false });
    return () => f.removeEventListener("wheel", onWheel);
  }, [zoomBy]);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const before = pointers.current.get(e.pointerId);
    if (!before) return;
    const now = { x: e.clientX, y: e.clientY };
    const other = [...pointers.current].find(([id]) => id !== e.pointerId)?.[1];
    pointers.current.set(e.pointerId, now);
    moved.current = true;

    if (!other) {
      const { x, y, k } = view.current;
      apply({ k, x: x + now.x - before.x, y: y + now.y - before.y });
      return;
    }
    // Deux doigts : l'écart zoome, le milieu déplace.
    const r = e.currentTarget.getBoundingClientRect();
    const dist = (p: Point) => Math.hypot(p.x - other.x, p.y - other.y) || 1;
    const mid = (p: Point) => ({
      x: (p.x + other.x) / 2 - r.left,
      y: (p.y + other.y) / 2 - r.top,
    });
    const from = mid(before);
    const to = mid(now);
    zoomBy(dist(now) / dist(before), from);
    const v = view.current;
    apply({ k: v.k, x: v.x + to.x - from.x, y: v.y + to.y - from.y });
  };

  const onPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
  };

  const button = (factor: number) => {
    moved.current = true;
    zoomBy(factor, undefined, true);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const { x, y, k } = view.current;
    if (e.key === "ArrowLeft") apply({ k, y, x: x + 120 }, true);
    else if (e.key === "ArrowRight") apply({ k, y, x: x - 120 }, true);
    else if (e.key === "+" || e.key === "=") zoomBy(ZOOM_STEP, undefined, true);
    else if (e.key === "-") zoomBy(1 / ZOOM_STEP, undefined, true);
    else return;
    moved.current = true;
    e.preventDefault();
  };

  if (media.length === 0) return null;
  const caption = media.length === 1 ? media[0].caption : null;

  return (
    <figure>
      <div className="relative">
        <div
          ref={frameRef}
          role="group"
          aria-label={t.label}
          tabIndex={0}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
          onKeyDown={onKeyDown}
          className="relative aspect-square touch-pan-y overflow-hidden rounded-2xl bg-zinc-50 outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/30 sm:aspect-video"
        >
          <div
            ref={boardRef}
            className="absolute top-0 left-0 flex origin-top-left"
            style={{ width: boardW, height: ITEM_H, gap: ITEM_GAP }}
          >
            {media.map((item, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={item._key}
                src={buildImageUrl(
                  item.imageRef!,
                  item.imageUrl,
                  null,
                  item.imageCrop,
                  // Sans agrandir le fichier : la définition sert au zoom.
                  { width: Math.min(item.imageWidth!, 6000) },
                )}
                alt={item.imageAlt ?? item.caption ?? ""}
                draggable={false}
                loading="lazy"
                className="block h-full max-w-none shrink-0"
                style={{ width: widths[i] }}
              />
            ))}
          </div>
        </div>
        <div className="absolute right-4 bottom-4 flex gap-1 rounded-full bg-white p-1 shadow-sm">
          <Button
            variant="ghost"
            size="icon"
            className="text-zinc-600"
            aria-label={t.zoomOut}
            disabled={limits.min}
            onClick={() => button(1 / ZOOM_STEP)}
          >
            <HugeiconsIcon icon={MinusSignIcon} strokeWidth={2} />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="text-zinc-600"
            aria-label={t.zoomIn}
            disabled={limits.max}
            onClick={() => button(ZOOM_STEP)}
          >
            <HugeiconsIcon icon={PlusSignIcon} strokeWidth={2} />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="text-zinc-600"
            aria-label={t.fit}
            disabled={limits.min}
            onClick={() => button(0)}
          >
            <HugeiconsIcon icon={FullscreenIcon} strokeWidth={2} />
          </Button>
        </div>
      </div>
      {caption && (
        <figcaption className="mt-4 px-1 text-center text-balance font-mono text-[13px] font-[600] uppercase tracking-[0.06em] text-zinc-400 [--font-wght:600]">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}
