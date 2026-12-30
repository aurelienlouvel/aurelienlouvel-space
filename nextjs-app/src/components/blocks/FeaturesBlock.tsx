"use client"; // required for PortableText

import { PortableText } from "@portabletext/react";
import type { BlockFeatures, FeatureItem } from "@/sanity/queries";
import { MediaCarousel, type CarouselItem } from "./MediaCarousel";

// Texte d'une fonctionnalité : paragraphes simples, gras et italique gardés.
const bodyComponents = {
  block: {
    normal: ({ children }: { children?: React.ReactNode }) => <p>{children}</p>,
  },
  marks: {
    strong: ({ children }: { children?: React.ReactNode }) => (
      <strong className="font-[640] text-zinc-700 [--font-wght:640]">{children}</strong>
    ),
  },
};

// Tous les visuels d'un bloc partagent le même cadre (oré, 30/12 : « des
// visuels aux tailles identiques », recadrés en haut et en bas en gardant la
// largeur) : le format du plus large des visuels ordinaires. Les très larges
// (plus de 2:1) restent entiers, sur fond gris, plutôt que coupés sur les côtés.
const WIDE = 2;
const ratioOf = (i: FeatureItem) =>
  i.imageWidth && i.imageHeight ? i.imageWidth / i.imageHeight : 16 / 9;

// Une fonctionnalité devient un média du carrousel : la vidéo prime sur l'image,
// le titre sert de légende, le texte riche et les interactions passent dessous.
function toCarouselItem(item: FeatureItem, frame: number): CarouselItem {
  return {
    _key: item._key,
    mediaType: item.videoFileUrl ? "video" : "image",
    imageUrl: item.imageUrl,
    imageRef: item.imageRef,
    imageAlt: item.imageAlt ?? item.title,
    imageWidth: frame,
    imageHeight: 1,
    imageHotspot: item.imageHotspot,
    imageCrop: item.imageCrop,
    videoFileUrl: item.videoFileUrl,
    videoUrl: null,
    caption: item.title,
    embedProvider: null,
    embedUrl: null,
    embedScrollable: null,
    embedScrollFactor: null,
    link: item.link,
    body: item.description ? (
      <PortableText
        value={item.description as Parameters<typeof PortableText>[0]["value"]}
        components={bodyComponents}
      />
    ) : undefined,
    shortcuts: item.shortcuts,
    fit: ratioOf(item) > WIDE ? "contain" : "cover",
  };
}

/**
 * Liste de fonctionnalités en carrousel (oré, 30/12) : un média par
 * fonctionnalité, avec sous chacun son titre, son texte et ses interactions
 * (« ⌘+Click », « ⌥+L »…) affichées en touches.
 */
export function FeaturesBlock({ block }: { block: BlockFeatures }) {
  const items = (block.items ?? []).filter(
    (i) => i.videoFileUrl || i.imageRef || i.imageUrl,
  );
  if (items.length === 0) return null;
  const ordinary = items.map(ratioOf).filter((r) => r <= WIDE);
  const frame = ordinary.length ? Math.max(...ordinary) : 16 / 9;
  return <MediaCarousel items={items.map((i) => toCarouselItem(i, frame))} />;
}
