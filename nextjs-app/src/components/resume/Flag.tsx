import type { Locale } from "@/i18n/locale";
import { cn } from "@/lib/utils";

// Dessinés ici : les drapeaux en emoji n'existent pas sous Windows, qui écrit « GB » et « FR ».
const FLAGS: Record<Locale, React.ReactNode> = {
  en: (
    <>
      <path fill="#012169" d="M0 0h20v14H0z" />
      <path stroke="#fff" strokeWidth="2.8" d="m0 0 20 14M20 0 0 14" />
      <path stroke="#C8102E" strokeWidth="1.2" d="m0 0 20 14M20 0 0 14" />
      <path stroke="#fff" strokeWidth="4.6" d="M10 0v14M0 7h20" />
      <path stroke="#C8102E" strokeWidth="2.6" d="M10 0v14M0 7h20" />
    </>
  ),
  fr: (
    <>
      <path fill="#fff" d="M0 0h20v14H0z" />
      <path fill="#000091" d="M0 0h6.67v14H0z" />
      <path fill="#E1000F" d="M13.33 0H20v14h-6.67z" />
    </>
  ),
};

/**
 * Le drapeau d'une langue, décoratif : le nom de la langue est toujours écrit à côté, ou
 * dans le libellé du bouton. `cover` : il remplit la forme de son parent, quitte à être rogné.
 */
export function Flag({
  locale,
  cover = false,
  className,
}: {
  locale: Locale;
  cover?: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 20 14"
      preserveAspectRatio={cover ? "xMidYMid slice" : undefined}
      aria-hidden="true"
      className={cn("h-3.5 w-5 shrink-0 rounded-[3px] ring-1 ring-foreground/10", className)}
    >
      {FLAGS[locale]}
    </svg>
  );
}
