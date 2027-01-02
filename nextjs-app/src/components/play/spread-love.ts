/**
 * #spreadthatfckinloveinsideus sur /play (demande d'oré, 2027-01-02). Le projet n'a pas de fiche
 * dans Sanity : ses infos et sa place sont ici. Une fiche créée avec cet `_id`, puis posée dans
 * `/play/edit`, prend le relais.
 */

import type { PlayArtifact } from "@/sanity/queries";
import type { PlayComposition, PlayCompositionItem } from "./play-composition";

export const SPREAD_LOVE = "5b9e0f52-7c1d-4a86-9f3e-2d64c8a1b7e0";

/** Coupé comme sur le logo quand la place manque (espaces sans largeur). */
const TITLE = ["#spread", "thatfckin", "loveinside", "us"].join("\u200b");

/** Tags repris des autres projets, pour garder leur couleur et leur picto. */
const TAGS = ["branding", "experience", "side project"];

/** Posé deux fois, comme la plupart des projets. */
const PLACES: PlayCompositionItem[] = [
  { _key: "spread-love-1", artifactId: SPREAD_LOVE, x: 1332, y: 380, scale: 1.35, rotation: 1.1 },
  { _key: "spread-love-2", artifactId: SPREAD_LOVE, x: -466, y: 1570, scale: 1.2, rotation: -2 },
];

export function withSpreadLove(artifacts: PlayArtifact[]): PlayArtifact[] {
  if (artifacts.some((a) => a._id === SPREAD_LOVE)) return artifacts;
  const known = artifacts.flatMap((a) => a.tags ?? []);
  return [
    ...artifacts,
    {
      _id: SPREAD_LOVE,
      title: TITLE,
      description: "Hand out chocolates to every human we meet, to share some love",
      link: "https://www.instagram.com/spreadthatfckinloveinsideus",
      startDate: "2024-12-08",
      endDate: "2025-01-18",
      tags: TAGS.flatMap((name) => known.find((t) => t.name === name) ?? []),
    },
  ];
}

/** Pose le projet aux places laissées libres par ceux retirés de /play, tant qu'il n'est pas dans la composition. */
export function placeSpreadLove(composition: PlayComposition | null): PlayComposition | null {
  if (!composition?.items.length || composition.items.some((it) => it.artifactId === SPREAD_LOVE)) return composition;
  return { ...composition, items: [...composition.items, ...PLACES] };
}
