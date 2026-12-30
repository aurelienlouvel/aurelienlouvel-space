"use client"; // required for PortableText

import { PortableText } from "@portabletext/react";
import type { BlockFeatures, FeatureItem } from "@/sanity/queries";
import { buildImageUrl, hotspotToObjectPosition } from "@/lib/sanity-image";
import { Badge } from "@/components/ui/Badge";
import { portableComponents } from "./TextBlock";
import { cn } from "@/lib/utils";

// Média d'une fonctionnalité : la vidéo prime sur l'image si les deux sont là.
function FeatureMedia({ item }: { item: FeatureItem }) {
  let media: React.ReactNode = null;

  if (item.videoFileUrl) {
    media = (
      <video
        src={item.videoFileUrl}
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
        className="w-full block"
      />
    );
  } else if (item.imageRef || item.imageUrl) {
    media = (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={
          item.imageRef
            ? buildImageUrl(item.imageRef, item.imageUrl, item.imageHotspot, item.imageCrop, { width: 1200 })
            : (item.imageUrl ?? "")
        }
        alt={item.imageAlt ?? item.title ?? ""}
        loading="lazy"
        className="w-full block"
        style={{ objectPosition: hotspotToObjectPosition(item.imageHotspot) }}
      />
    );
  }

  if (!media) return null;

  const frame = (
    <div className="overflow-hidden rounded-2xl border border-border bg-stone-50">{media}</div>
  );

  return item.link ? (
    <a href={item.link} target="_blank" rel="noopener noreferrer" className="block">
      {frame}
    </a>
  ) : (
    frame
  );
}

/**
 * Liste de fonctionnalités : une ligne par fonctionnalité, média d'un côté et
 * texte de l'autre, en alternance (média à gauche sur les lignes paires).
 * Sur mobile, une seule colonne, média au-dessus.
 */
export function FeaturesBlock({ block }: { block: BlockFeatures }) {
  const items = block.items ?? [];
  if (items.length === 0) return null;

  return (
    <div className="flex flex-col gap-12 sm:gap-16">
      {items.map((item, i) => {
        const hasMedia = Boolean(item.videoFileUrl || item.imageRef || item.imageUrl);
        return (
          <div
            key={item._key}
            className={cn(
              "grid gap-6 items-center",
              hasMedia && "sm:grid-cols-2 sm:gap-10",
            )}
          >
            {hasMedia && (
              <div className={cn(i % 2 === 1 && "sm:order-2")}>
                <FeatureMedia item={item} />
              </div>
            )}
            <div className="flex flex-col gap-3">
              {item.title && (
                <h3 className="text-lg font-[640] [--font-wght:640] text-stone-900">{item.title}</h3>
              )}
              {item.shortcuts && item.shortcuts.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {item.shortcuts.map((s, j) => (
                    <Badge key={j} variant="outline" className="font-mono">
                      {s}
                    </Badge>
                  ))}
                </div>
              )}
              {item.description && (
                <div className="prose prose-stone prose-sm max-w-none dark:prose-invert text-block">
                  <PortableText
                    value={item.description as Parameters<typeof PortableText>[0]["value"]}
                    components={portableComponents}
                  />
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
