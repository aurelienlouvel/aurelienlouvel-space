import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { Font, renderToBuffer } from "@react-pdf/renderer";
import type { ResumeData } from "./data";
import { ResumeDocument, type LogoImages } from "./ResumeDocument";

// Le PDF ne sait pas lire la police variable du site : trois graisses fixes en
// sont tirées (`fonts/`, embarquées par `outputFileTracingIncludes`).
const FONTS = path.join(process.cwd(), "src/lib/resume/fonts");

Font.register({
  family: "Neue Montreal",
  fonts: [
    { src: path.join(FONTS, "PPNeueMontreal-Regular.ttf"), fontWeight: 400 },
    { src: path.join(FONTS, "PPNeueMontreal-Medium.ttf"), fontWeight: 500 },
    { src: path.join(FONTS, "PPNeueMontreal-Bold.ttf"), fontWeight: 700 },
  ],
});
Font.register({
  family: "Instrument Serif",
  src: path.join(FONTS, "InstrumentSerif-Italic.ttf"),
  fontStyle: "italic",
});
// Jamais de mot coupé.
Font.registerHyphenationCallback((word) => [word]);

/** Un logo injoignable ne doit pas empêcher le CV de se générer : l'initiale le remplace. */
async function loadLogo(url: string): Promise<Buffer | null> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
    return response.ok ? Buffer.from(await response.arrayBuffer()) : null;
  } catch {
    return null;
  }
}

export async function renderResume(data: ResumeData): Promise<Buffer> {
  const urls = new Set(
    [
      ...data.sections.flatMap((section) => section.entries),
      ...data.awards,
    ].flatMap((entry) => (entry.logoUrl ? [entry.logoUrl] : [])),
  );
  const logos: LogoImages = new Map(
    await Promise.all(
      [...urls].map(async (url) => [url, await loadLogo(url)] as const),
    ),
  );
  const portrait = await readFile(
    path.join(process.cwd(), "src/lib/resume/portrait.png"),
  );

  return renderToBuffer(
    <ResumeDocument data={data} logos={logos} portrait={portrait} />,
  );
}
