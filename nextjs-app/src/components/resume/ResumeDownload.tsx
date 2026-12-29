"use client";

import { useEffect, useRef, useState } from "react";
import posthog from "posthog-js";
import { buttonVariants } from "@/components/ui/Button";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/Select";
import { useLocale, useMessages } from "@/i18n/LocaleContext";
import { LOCALE_NAMES, LOCALES, type Locale } from "@/i18n/locale";
import { resumePath, type ResumeFormat } from "@/lib/resume/path";
import { cn } from "@/lib/utils";
import { ResumePreview } from "./ResumePreview";

const FORMATS: { label: string; value: ResumeFormat }[] = [
  { label: "PDF", value: "pdf" },
  { label: "Doc", value: "docx" },
];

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

/**
 * Le CV, généré depuis le contenu de la page (`lib/resume`). Au clic, le bouton se
 * transforme sur place en petite carte : aperçu du fichier, format, langue et
 * téléchargement. Le reste de la page ne bouge pas ; un clic en dehors, ou Échap,
 * la retransforme en bouton.
 */
export function ResumeDownload() {
  const t = useMessages();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [selecting, setSelecting] = useState(false);
  // L'aperçu se charge dès que le pointeur approche, puis reste monté.
  const [previewed, setPreviewed] = useState(false);
  const [language, setLanguage] = useState<Locale>(useLocale());
  const [format, setFormat] = useState<ResumeFormat>("pdf");
  const src = resumePath(language, format);

  useEffect(() => {
    if (!open) return;
    card.current?.focus({ preventScroll: true });
    const onPointerDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  return (
    <div
      ref={root}
      onKeyDown={(event) => {
        // Échap ferme d'abord la liste des langues.
        if (event.key !== "Escape" || !open || selecting) return;
        setOpen(false);
        trigger.current?.focus({ preventScroll: true });
      }}
      className={cn(
        "relative transition-[scale,rotate] duration-200 ease-out motion-reduce:transition-none",
        open
          ? "z-10"
          : "-rotate-1 hover:scale-[1.06] active:scale-[0.98]",
      )}
    >
      {/* La surface : à la taille du bouton, puis de la carte. */}
      <div
        className={cn(
          "absolute left-1/2 -translate-x-1/2 overflow-hidden bg-stone-50 ring-1 transition-[width,height,bottom,border-radius,box-shadow] duration-350 motion-reduce:transition-none",
          open
            ? "bottom-0 h-46 w-78 rounded-[24px] shadow-lg ring-foreground/5 ease-[cubic-bezier(0.34,1.3,0.64,1)] sm:-bottom-6"
            : "bottom-0 h-full w-full rounded-xl ring-transparent ease-[cubic-bezier(0.22,1,0.36,1)]",
        )}
      >
        <div
          ref={card}
          role="dialog"
          aria-label={t.info.resumeTitle}
          tabIndex={-1}
          inert={!open}
          className={cn(
            "absolute top-1/2 left-1/2 flex h-46 w-78 -translate-1/2 gap-3 p-3 outline-none transition-[opacity,scale] motion-reduce:transition-none",
            open
              ? "opacity-100 delay-75 duration-250"
              : "scale-75 opacity-0 duration-150",
          )}
        >
          {previewed ? (
            <ResumePreview key={src} src={src} format={format} />
          ) : null}
          <div className="ml-auto flex w-40 flex-col gap-2">
            <SegmentedControl
              label={t.info.resumeFormat}
              options={FORMATS}
              value={format}
              onValueChange={setFormat}
            />
            <Select
              items={LOCALE_NAMES}
              modal={false}
              value={language}
              onValueChange={(next) => next && setLanguage(next)}
              onOpenChange={setSelecting}
            >
              <SelectTrigger aria-label={t.language}>
                <SelectValue />
              </SelectTrigger>
              {/* Dans la racine : choisir une langue n'est pas un clic en dehors. */}
              <SelectContent container={root}>
                {LOCALES.map((l) => (
                  <SelectItem key={l} value={l}>
                    {LOCALE_NAMES[l]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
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
                "mt-auto w-full gap-2 rounded-xl text-base",
              )}
            >
              <DownloadIcon />
              {t.info.resumeDownload}
            </a>
          </div>
        </div>
      </div>
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        inert={open}
        onPointerEnter={() => setPreviewed(true)}
        onClick={() => {
          setPreviewed(true);
          setOpen(true);
        }}
        className={cn(
          "relative flex items-center gap-2 rounded-xl px-3 py-2 text-base text-stone-800 outline-none transition-opacity focus-visible:ring-3 focus-visible:ring-ring/30 motion-reduce:transition-none",
          open ? "opacity-0 duration-100" : "delay-150 duration-200",
        )}
      >
        <DownloadIcon />
        {t.info.resume}
      </button>
    </div>
  );
}
