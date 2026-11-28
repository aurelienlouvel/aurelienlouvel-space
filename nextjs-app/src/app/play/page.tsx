import { client } from "@/sanity/client";
import { playArtifactsQuery, playCompositionQuery, type PlayArtifact } from "@/sanity/queries";
import { PlayMount } from "@/components/play/PlayHost";
import { normalizeComposition, type PlayCompositionDoc } from "@/components/play/play-composition";

export const revalidate = 60;

export default async function PlayPage() {
  const [artifacts, compositionDoc] = await Promise.all([
    client.fetch<PlayArtifact[]>(playArtifactsQuery),
    client.fetch<PlayCompositionDoc>(playCompositionQuery),
  ]);
  // Sans élément posé, /play retombe sur le placement automatique.
  const composition = compositionDoc ? normalizeComposition(compositionDoc) : null;
  // La scène 3D vit dans le layout (cf. PlayHost) : la page ne fait que lui passer les données.
  return <PlayMount artifacts={artifacts} composition={composition} />;
}
