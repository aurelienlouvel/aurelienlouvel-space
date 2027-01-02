import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { SocialPlatform } from "@/sanity/queries";
import type { ResumeData } from "./data";

export type LogoImages = Map<string, Buffer | null>;

const FOLDER = path.join(process.cwd(), "src/lib/resume");

/** Un logo injoignable ne doit pas empêcher le CV de se générer : l'initiale le remplace. */
async function loadLogo(url: string): Promise<Buffer | null> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
    return response.ok ? Buffer.from(await response.arrayBuffer()) : null;
  } catch {
    return null;
  }
}

/** Les logos du CV, par URL. */
export async function loadLogos(data: ResumeData): Promise<LogoImages> {
  const urls = new Set(
    [
      ...data.sections.flatMap((section) => section.entries),
      ...data.awards,
      ...data.tools,
    ].flatMap((entry) => (entry.logoUrl ? [entry.logoUrl] : [])),
  );
  return new Map(
    await Promise.all(
      [...urls].map(async (url) => [url, await loadLogo(url)] as const),
    ),
  );
}

export function loadPortrait(): Promise<Buffer> {
  return readFile(path.join(FOLDER, "portrait.png"));
}

/** Word ne dessine pas de SVG sans image de repli : les logos de `social-logos.ts` en PNG. */
export function loadSocialLogo(platform: SocialPlatform): Promise<Buffer> {
  return readFile(path.join(FOLDER, "socials", `${platform}.png`));
}
