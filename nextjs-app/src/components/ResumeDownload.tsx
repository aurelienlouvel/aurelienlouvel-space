"use client";

import posthog from "posthog-js";
import { useLocale, useMessages } from "@/i18n/LocaleContext";
import { LOCALE_NAMES, LOCALES, type Locale } from "@/i18n/locale";
import { resumePath } from "@/lib/resume/path";

const LANGUAGE =
  "rounded-lg px-2 py-1 text-sm uppercase text-stone-500 transition-colors";

/**
 * Télécharge le CV, généré depuis le contenu de la page (`lib/resume`). Le libellé
 * donne celui de la langue de la page, les autres langues suivent dans la même pastille.
 */
export function ResumeDownload() {
  const t = useMessages();
  const locale = useLocale();
  const linkProps = (language: Locale) => ({
    href: resumePath(language),
    hrefLang: language,
    download: true,
    onClick: () =>
      posthog.capture("resume_downloaded", { resume_language: language }),
  });

  return (
    <div className="inline-flex items-center rounded-xl bg-stone-50 p-1 text-base text-stone-800 -rotate-1 transition-[scale] duration-200 ease-out hover:scale-[1.06] active:scale-[0.98] motion-reduce:transition-none">
      <a
        {...linkProps(locale)}
        className="group/resume inline-flex items-center gap-2 rounded-lg py-1 pl-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/30"
      >
        <svg
          width="13"
          height="13"
          viewBox="0 0 13 13"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M6.5 1v8M3.5 6.5l3 3 3-3M1.5 11.5h10" />
        </svg>
        {t.info.resume}
        <span
          className={`${LANGUAGE} group-hover/resume:bg-white group-hover/resume:text-stone-950`}
        >
          {locale}
        </span>
      </a>
      {LOCALES.filter((l) => l !== locale).map((l) => (
        <a
          key={l}
          {...linkProps(l)}
          aria-label={`${t.info.resume} (${LOCALE_NAMES[l]})`}
          className={`${LANGUAGE} outline-none hover:bg-white hover:text-stone-950 focus-visible:ring-3 focus-visible:ring-ring/30`}
        >
          {l}
        </a>
      ))}
    </div>
  );
}
