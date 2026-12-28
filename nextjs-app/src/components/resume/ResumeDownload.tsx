"use client";

import { useId, useState } from "react";
import { Cancel01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import posthog from "posthog-js";
import { buttonVariants } from "@/components/ui/Button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/Dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/Select";
import { useLocale, useMessages } from "@/i18n/LocaleContext";
import { LOCALE_NAMES, LOCALES, type Locale } from "@/i18n/locale";
import {
  RESUME_FORMATS,
  resumePath,
  type ResumeFormat,
} from "@/lib/resume/path";
import { cn } from "@/lib/utils";
import { ResumePreview } from "./ResumePreview";

const FORMAT_NAMES: Record<ResumeFormat, string> = { pdf: "PDF", docx: "Doc" };

function DownloadIcon() {
  return (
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
      className="size-[13px]"
    >
      <path d="M6.5 1v8M3.5 6.5l3 3 3-3M1.5 11.5h10" />
    </svg>
  );
}

function Choice<T extends string>({
  label,
  names,
  options,
  value,
  onChange,
}: {
  label: string;
  names: Record<T, string>;
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <Select
      items={names}
      value={value}
      onValueChange={(next) => next && onChange(next)}
    >
      <div className="flex flex-col gap-1.5">
        <SelectLabel className="lowercase">{label}</SelectLabel>
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
      </div>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option} value={option}>
            {names[option]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/**
 * Le bouton du CV, généré depuis le contenu de la page (`lib/resume`). Il ouvre une
 * modale : l'aperçu du fichier à gauche, le format et la langue à droite.
 */
export function ResumeDownload() {
  const t = useMessages();
  const [language, setLanguage] = useState<Locale>(useLocale());
  const [format, setFormat] = useState<ResumeFormat>("pdf");
  const titleId = useId();
  const src = resumePath(language, format);

  return (
    <Dialog>
      <DialogTrigger className="inline-flex items-center gap-2 rounded-xl bg-stone-50 px-3 py-2 text-base text-stone-800 -rotate-1 outline-none transition-[scale] duration-200 ease-out hover:scale-[1.06] focus-visible:ring-3 focus-visible:ring-ring/30 active:scale-[0.98] motion-reduce:transition-none">
        <DownloadIcon />
        {t.info.resume}
      </DialogTrigger>
      <DialogContent
        aria-labelledby={titleId}
        data-lenis-prevent
        className="grid max-w-[40rem] rounded-[24px] p-2 sm:grid-cols-[1fr_15rem]"
      >
        <div className="min-w-0 rounded-[16px] bg-stone-100 p-4 max-sm:px-12">
          <ResumePreview key={src} src={src} format={format} />
        </div>
        <div className="flex flex-col gap-4 p-4">
          <div className="flex items-center justify-between">
            <DialogTitle id={titleId} className="text-stone-800">{t.info.resumeTitle}</DialogTitle>
            <DialogClose
              aria-label={t.info.resumeClose}
              className="-mr-1.5 flex size-8 items-center justify-center rounded-full text-stone-400 outline-none transition-colors hover:bg-stone-100 hover:text-stone-600 focus-visible:ring-3 focus-visible:ring-ring/30"
            >
              <HugeiconsIcon icon={Cancel01Icon} size={16} strokeWidth={1.8} />
            </DialogClose>
          </div>
          <Choice
            label={t.info.resumeFormat}
            names={FORMAT_NAMES}
            options={RESUME_FORMATS}
            value={format}
            onChange={setFormat}
          />
          <Choice
            label={t.language}
            names={LOCALE_NAMES}
            options={LOCALES}
            value={language}
            onChange={setLanguage}
          />
          <a
            href={src}
            download
            onClick={() =>
              posthog.capture("resume_downloaded", {
                resume_language: language,
                resume_format: format,
              })
            }
            className={cn(
              buttonVariants({ size: "lg" }),
              "mt-auto w-full gap-2 rounded-xl text-base max-sm:mt-2",
            )}
          >
            <DownloadIcon />
            {t.info.resumeDownload}
          </a>
        </div>
      </DialogContent>
    </Dialog>
  );
}
