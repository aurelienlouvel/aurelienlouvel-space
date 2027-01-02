import type { Metadata } from "next";
import { client } from "@/sanity/client";
import { playArtifactsQuery, playCompositionQuery, type PlayArtifact } from "@/sanity/queries";
import { normalizeComposition, type PlayCompositionDoc } from "@/components/play/play-composition";
import { isOnPlay, withGameJam } from "@/components/play/play-objects";
import { PlayEditor } from "@/components/play/editor/PlayEditor";

export const metadata: Metadata = {
  title: "Play · édition",
  robots: { index: false, follow: false },
};

// Toujours la dernière version sauvée : pas de cache, ni Next ni CDN Sanity.
export const revalidate = 0;

export default async function PlayEditPage() {
  const fresh = client.withConfig({ useCdn: false });
  const [artifacts, compositionDoc] = await Promise.all([
    fresh.fetch<PlayArtifact[]>(playArtifactsQuery),
    fresh.fetch<PlayCompositionDoc>(playCompositionQuery),
  ]);
  // Les projets retirés de /play ne sont pas à placer non plus.
  const saved = compositionDoc ? normalizeComposition(compositionDoc) : null;
  return (
    <PlayEditor
      artifacts={withGameJam(artifacts).filter((a) => isOnPlay(a._id))}
      saved={saved && { ...saved, items: saved.items.filter((it) => isOnPlay(it.artifactId)) }}
    />
  );
}
