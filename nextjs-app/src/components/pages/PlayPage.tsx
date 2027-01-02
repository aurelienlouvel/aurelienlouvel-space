import { client } from "@/sanity/client";
import { playArtifactsQuery, playCompositionQuery, type PlayArtifact } from "@/sanity/queries";
import { Copyright } from "@/components/layout/Copyright";
import { LanguageMenu } from "@/components/nav/LanguageMenu";
import { PlayMount } from "@/components/play/PlayHost";
import { normalizeComposition, type PlayCompositionDoc } from "@/components/play/play-composition";
import { buildPlayScene } from "@/components/play/play-scene";
import { withSpreadLove } from "@/components/play/spread-love";
import { localize } from "@/i18n/content";
import type { Locale } from "@/i18n/locale";

export async function PlayPage({ locale }: { locale: Locale }) {
  const [artifacts, compositionDoc] = await Promise.all([
    client.fetch<PlayArtifact[]>(playArtifactsQuery),
    client.fetch<PlayCompositionDoc>(playCompositionQuery),
  ]);
  // Sans élément posé, /play retombe sur le placement automatique.
  const composition = compositionDoc ? normalizeComposition(compositionDoc) : null;
  // Le plan vit dans le layout (cf. PlayHost) : la page ne fait que lui passer la scène.
  return (
    <>
      <PlayMount scene={buildPlayScene(localize(withSpreadLove(artifacts), locale), composition)} />
      <Copyright />
      <LanguageMenu />
    </>
  );
}
