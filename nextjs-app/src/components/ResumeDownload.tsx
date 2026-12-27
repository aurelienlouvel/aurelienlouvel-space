"use client";

import posthog from "posthog-js";
import { useLocale, useMessages } from "@/i18n/LocaleContext";
import { resumePath } from "@/lib/resume/path";

/** Télécharge le CV, généré depuis le contenu de la page (`lib/resume`). */
export function ResumeDownload() {
  const t = useMessages();
  const locale = useLocale();
  return (
    <a
      href={resumePath(locale)}
      download
      onClick={() =>
        posthog.capture("resume_downloaded", { resume_language: locale })
      }
      className="inline-flex items-center gap-2 rounded-xl bg-stone-50 px-3 py-2 text-base text-stone-800 -rotate-1 transition-[scale] duration-200 ease-out hover:scale-[1.06] active:scale-[0.98] motion-reduce:transition-none"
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
    </a>
  );
}
