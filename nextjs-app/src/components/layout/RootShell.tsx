import type { Metadata } from "next";
import localFont from "next/font/local";
import { Geist_Mono } from "next/font/google";
import "@/app/globals.css";
import { ActionBar } from "@/components/nav/ActionBar";
import { ActionBarProvider } from "@/contexts/ActionBarContext";
import { ScrollInit } from "@/components/ScrollInit";
import { BodyTheme } from "@/components/BodyTheme";
import { AnimatedTitle } from "@/components/AnimatedTitle";
import { LanguageSwapReveal } from "@/components/layout/LanguageSwapReveal";
import { LocaleProvider } from "@/i18n/LocaleContext";
import type { Locale } from "@/i18n/locale";
import { getMessages } from "@/i18n/messages";
import { coverScript, restoreScript } from "@/lib/language-swap-boot";
import { PlayCanvasHost, PlayHostProvider } from "@/components/play/PlayHost";

const neueMontreal = localFont({
  src: "../../app/fonts/PPNeueMontreal-Variable.ttf",
  variable: "--font-sans",
  weight: "100 900",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
});

export const metadata: Metadata = {
  // The apex is the primary domain (www and the old domains redirect to it):
  // link previews (opengraph-image.png) must cite it, not the host Next would
  // otherwise guess from Vercel's env vars.
  metadataBase: new URL("https://aurelienlouvel.space"),
  title: "oré ˖ ࣪⊹) product designer",
  description: "aurélien louvel's internet space",
  // L'image est donnée en adresse complète : `app/opengraph-image.png` est au-dessus des layouts de langue,
  // donc Next la résout sans ce `metadataBase` et prend le domaine de production de Vercel (le .com, qui redirige).
  openGraph: {
    type: "website",
    images: [
      {
        url: "https://aurelienlouvel.space/opengraph-image.png",
        width: 2000,
        height: 1212,
        alt: "oré, @aurelienlouvel — product designer, paris, france",
      },
    ],
  },
  icons: {
    // Supplementary animated favicon, additive to the file-convention icons
    // (favicon.ico, icon.png, icon.svg) which don't support animation. Must
    // go through the `icons` metadata field — not a hand-rolled <link> in
    // the JSX tree — because only this path is resolved into real <head>
    // HTML at SSR time; a plain <link> here only ends up in the RSC flight
    // payload and never reaches the actual server-rendered head. GIF (not
    // webp — browsers don't treat webp as a valid favicon format at all,
    // even statically) animates in Firefox always, and in Chrome/Edge while
    // the tab is active; Safari shows the first frame only.
    icon: [{ url: "/favicon.gif", type: "image/gif", sizes: "512x512" }],
  },
};

/**
 * Le document commun à toutes les langues. Chaque langue a son propre layout racine
 * (`app/(en)`, `app/(fr)`), pour que `<html lang>` soit juste dès le rendu serveur :
 * passer de l'une à l'autre recharge donc la page. Les deux scripts en ligne tiennent
 * l'animation entre les deux documents (`language-swap-boot.ts`), d'où l'attribut que
 * React trouve sur `<html>`.
 */
export function RootShell({
  locale,
  children,
}: {
  locale: Locale;
  children: React.ReactNode;
}) {
  return (
    <html
      lang={locale}
      className={`${neueMontreal.variable} ${geistMono.variable} antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-dvh bg-white text-foreground">
        <script dangerouslySetInnerHTML={{ __html: coverScript() }} />
        <BodyTheme />
        <AnimatedTitle available={getMessages(locale).available} />
        <LocaleProvider locale={locale}>
          <ActionBarProvider>
            <PlayHostProvider>
              <ScrollInit />
              {children}
              {/* Scène 3D de /play : montée une seule fois, gardée en vie entre les pages. */}
              <PlayCanvasHost />
              <ActionBar />
            </PlayHostProvider>
          </ActionBarProvider>
        </LocaleProvider>
        <LanguageSwapReveal />
        <script dangerouslySetInnerHTML={{ __html: restoreScript() }} />
      </body>
    </html>
  );
}
