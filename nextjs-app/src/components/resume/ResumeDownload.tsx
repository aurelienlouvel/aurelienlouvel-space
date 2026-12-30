"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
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
import { EASE_IN, EASE_OUT } from "@/lib/easings";
import { cn } from "@/lib/utils";
import { ResumePreview, type ResumeVariant } from "./ResumePreview";

const FORMATS: { label: string; value: ResumeFormat }[] = [
  { label: ".pdf", value: "pdf" },
  { label: ".doc", value: "docx" },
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

// Tous les fichiers proposés : l'aperçu les dessine d'avance.
const VARIANTS: ResumeVariant[] = LOCALES.flatMap((locale) =>
  FORMATS.map(({ value }) => ({
    src: resumePath(locale, value),
    format: value,
  })),
);

// Les fichiers existent déjà : ce délai joue leur génération après chaque choix.
const GENERATE_MS = 280;

// La carte ouverte, en pixels : `w-78 h-46`.
const CARD = { width: 312, height: 184 };

// Le conteneur part vite et se pose sans rebond visible ; ce qui arrive dedans
// part presque en même temps que lui, un élément après l'autre.
const CONTAINER_SPRING = {
  type: "spring",
  stiffness: 560,
  damping: 38,
} as const;
const ENTER_SPRING = { type: "spring", stiffness: 520, damping: 32 } as const;
const HOVER_SPRING = { type: "spring", stiffness: 400, damping: 17 } as const;
/** Écart entre deux éléments qui arrivent, en secondes. */
const STAGGER = 0.045;
// Le libellé tombe en accélérant ; le contenu de la carte s'efface avant que le conteneur ne le rogne.
const DROP = { duration: 0.1, ease: EASE_IN } as const;
const LEAVE = { duration: 0.08, ease: EASE_OUT } as const;

/**
 * Le CV, généré depuis le contenu de la page (`lib/resume`). Au clic, le conteneur
 * gris du bouton grandit sur place : son libellé tombe, puis l'aperçu, le format, la
 * langue et le téléchargement arrivent dedans, un par un. C'est le même conteneur d'un bout à
 * l'autre, et le reste de la page ne bouge pas. Un clic en dehors, ou Échap, rejoue
 * le tout à l'envers.
 */
export function ResumeDownload() {
  const t = useMessages();
  const locale = useLocale();
  const still = useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [selecting, setSelecting] = useState(false);
  // La taille du bouton, que garde la mise en page : le conteneur en part et y revient.
  const [button, setButton] = useState<typeof CARD | null>(null);
  // Rien ne s'anime avant la première ouverture (mesure, chargement des polices).
  const [moved, setMoved] = useState(false);
  // L'aperçu se charge quand le bouton approche de l'écran, puis reste monté. Pas au
  // survol : dessiner le PDF à ce moment-là ferait sauter l'animation du bouton.
  const [previewed, setPreviewed] = useState(false);
  const [language, setLanguage] = useState<Locale>(locale);
  const [format, setFormat] = useState<ResumeFormat>("pdf");
  const src = resumePath(language, format);
  // Le fichier « prêt » : il rattrape le choix après la fausse génération.
  const [made, setMade] = useState(src);
  const generating = made !== src;

  useEffect(() => {
    if (made === src) return;
    const timer = setTimeout(() => setMade(src), GENERATE_MS);
    return () => clearTimeout(timer);
  }, [src, made]);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const measure = () =>
      setButton({ width: el.offsetWidth, height: el.offsetHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let idle = 0;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        idle = window.setTimeout(() => setPreviewed(true), 300);
      },
      { rootMargin: "400px" },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      window.clearTimeout(idle);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    card.current?.focus({ preventScroll: true });
    const onPointerDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  const instant = still || !moved;
  const timing = <T extends object>(transition: T) =>
    instant ? { duration: 0 } : transition;
  /** Le n-ième élément de la carte : il entre à son tour, et tous sortent ensemble. */
  const item = (index: number) => ({
    initial: false,
    animate: open ? { scale: 1, opacity: 1 } : { scale: 0.86, opacity: 0 },
    transition: open
      ? timing({ ...ENTER_SPRING, delay: 0.03 + index * STAGGER })
      : timing(LEAVE),
  });

  return (
    // Garde dans la page la place du bouton, et rien de plus.
    <div
      ref={root}
      onKeyDown={(event) => {
        // Échap ferme d'abord la liste des langues.
        if (event.key !== "Escape" || !open || selecting) return;
        setOpen(false);
        trigger.current?.focus({ preventScroll: true });
      }}
      className="relative z-10"
    >
      <span
        aria-hidden="true"
        className="invisible flex items-center gap-2 px-3 py-2 text-base"
      >
        <DownloadIcon />
        {t.info.resume}
      </span>

      <motion.div
        initial={false}
        animate={{
          width: open ? CARD.width : (button?.width ?? "100%"),
          height: open ? CARD.height : (button?.height ?? "100%"),
          borderRadius: open ? 24 : 20,
          rotate: open ? 0 : -1,
          boxShadow: open
            ? "0 12px 32px -12px rgb(0 0 0 / 0.18)"
            : "0 12px 32px -12px rgb(0 0 0 / 0)",
        }}
        whileHover={open ? undefined : { scale: 1.06 }}
        whileTap={open ? undefined : { scale: 0.98 }}
        transition={{
          ...timing(CONTAINER_SPRING),
          // Le survol rebondit dès le premier passage, avant toute ouverture (pas de
          // `timing`, qui le rendrait instantané) ; à l'ouverture, l'échelle suit le conteneur.
          scale: still
            ? { duration: 0 }
            : open
              ? CONTAINER_SPRING
              : HOVER_SPRING,
        }}
        style={{ x: "-50%" }}
        className="absolute bottom-0 left-1/2 overflow-hidden bg-stone-50"
      >
        <motion.button
          ref={trigger}
          type="button"
          aria-expanded={open}
          aria-haspopup="dialog"
          inert={open}
          onClick={() => {
            setPreviewed(true);
            setMoved(true);
            setOpen(true);
          }}
          initial={false}
          animate={open ? { y: 14, opacity: 0 } : { y: 0, opacity: 1 }}
          transition={
            open ? timing(DROP) : timing({ ...ENTER_SPRING, delay: 0.06 })
          }
          className="absolute inset-0 flex items-center justify-center gap-2 whitespace-nowrap text-base text-stone-800 outline-none focus-visible:ring-3 focus-visible:ring-ring/30 focus-visible:ring-inset"
        >
          <DownloadIcon />
          {t.info.resume}
        </motion.button>

        <div
          ref={card}
          role="dialog"
          aria-label={t.info.resumeTitle}
          tabIndex={-1}
          inert={!open}
          className="absolute top-1/2 left-1/2 flex h-46 w-78 -translate-1/2 gap-3 p-3 outline-none"
        >
          <motion.div {...item(0)}>
            {previewed ? (
              <ResumePreview
                src={made}
                variants={VARIANTS}
                generating={generating}
              />
            ) : null}
          </motion.div>
          <div className="ml-auto flex w-40 flex-col gap-2">
            <motion.div {...item(1)}>
              <SegmentedControl
                label={t.info.resumeFormat}
                options={FORMATS}
                value={format}
                onValueChange={setFormat}
              />
            </motion.div>
            <motion.div {...item(2)}>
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
            </motion.div>
            {/* Dans un conteneur à part : le `transition-all` du bouton ralentirait son entrée. */}
            <motion.div {...item(3)} className="mt-auto">
              <a
                href={src}
                download
                aria-disabled={generating}
                onClick={(event) => {
                  if (generating) return event.preventDefault();
                  posthog.capture("resume_downloaded", {
                    resume_language: language,
                    resume_format: format,
                  });
                }}
                className={cn(
                  buttonVariants({ size: "lg" }),
                  "relative w-full gap-2 overflow-hidden rounded-xl text-base",
                  generating && "pointer-events-none opacity-50",
                )}
              >
                <DownloadIcon />
                {t.info.resumeDownload}
                {generating ? (
                  <span
                    aria-hidden="true"
                    className="resume-sheen pointer-events-none absolute inset-y-0 -left-full w-full bg-linear-to-r from-transparent via-white/30 to-transparent motion-reduce:hidden"
                  />
                ) : null}
              </a>
            </motion.div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
