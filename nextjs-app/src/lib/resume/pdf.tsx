import "server-only";
import path from "node:path";
import { Font, renderToBuffer } from "@react-pdf/renderer";
import type { ResumeData } from "./data";
import { loadLogos, loadPortrait } from "./images";
import { ResumeDocument } from "./ResumeDocument";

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

export async function renderPdf(data: ResumeData): Promise<Buffer> {
  const [logos, portrait] = await Promise.all([
    loadLogos(data),
    loadPortrait(),
  ]);
  return renderToBuffer(
    <ResumeDocument data={data} logos={logos} portrait={portrait} />,
  );
}
