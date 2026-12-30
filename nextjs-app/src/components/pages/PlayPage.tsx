import { client } from "@/sanity/client";
import { playArtifactsQuery, playCompositionQuery, type PlayArtifact } from "@/sanity/queries";
import { Copyright } from "@/components/layout/Copyright";
import { LanguageMenu } from "@/components/nav/LanguageMenu";
import { PlayMount } from "@/components/play/PlayHost";
import { normalizeComposition, type PlayCompositionDoc } from "@/components/play/play-composition";
import { buildPlayScene } from "@/components/play/play-scene";
import { BuildProgress } from "@/components/play/BuildProgress";
import { localize } from "@/i18n/content";
import type { Locale } from "@/i18n/locale";
import { getMessages } from "@/i18n/messages";

// En production (aurelienlouvel.space, seul déploiement où Vercel met `VERCEL_ENV` à "production"),
// /play n'est pas encore montré : un texte à la place de la scène. Les previews (staging compris) et
// le dev gardent /play entier.
const PLAY_HIDDEN = process.env.VERCEL_ENV === "production";

export async function PlayPage({ locale }: { locale: Locale }) {
  if (PLAY_HIDDEN) {
    return (
      <main className="relative flex min-h-dvh flex-col items-center justify-center gap-6 px-6">
        <p className="text-muted-foreground">{getMessages(locale).buildInProgress}</p>
        <BuildProgress />
        <Copyright />
        <LanguageMenu />
      </main>
    );
  }
  const [artifacts, compositionDoc] = await Promise.all([
    client.fetch<PlayArtifact[]>(playArtifactsQuery),
    client.fetch<PlayCompositionDoc>(playCompositionQuery),
  ]);
  // Sans élément posé, /play retombe sur le placement automatique.
  const composition = compositionDoc ? normalizeComposition(compositionDoc) : null;
  // Le plan vit dans le layout (cf. PlayHost) : la page ne fait que lui passer la scène.
  return (
    <>
      <PlayMount scene={buildPlayScene(localize(artifacts, locale), composition)} />
      <Copyright />
      <LanguageMenu />
    </>
  );
}
