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
import { ResumePreview } from "./ResumePreview";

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

// La carte ouverte, en pixels : `w-78 h-46`.
const CARD = { width: 312, height: 184 };

// Les ressorts du site : celui de la barre d'action pour le conteneur, celui des
// entrées de page (`AnimatedItem`) pour ce qui arrive dedans.
const CONTAINER_SPRING = { type: "spring", stiffness: 320, damping: 28 } as const;
const ENTER_SPRING = { type: "spring", stiffness: 300, damping: 26 } as const;
const HOVER_SPRING = { type: "spring", stiffness: 400, damping: 17 } as const;
// Le libellé tombe en accélérant ; le contenu de la carte s'efface avant que le conteneur ne le rogne.
const DROP = { duration: 0.14, ease: EASE_IN } as const;
const LEAVE = { duration: 0.1, ease: EASE_OUT } as const;

/**
 * Le CV, généré depuis le contenu de la page (`lib/resume`). Au clic, le conteneur
 * gris du bouton grandit sur place : son libellé tombe, puis l'aperçu, le format, la
 * langue et le téléchargement arrivent dedans. C'est le même conteneur d'un bout à
 * l'autre, et le reste de la page ne bouge pas. Un clic en dehors, ou Échap, rejoue
 * le tout à l'envers.
 */
export function ResumeDownload() {
  const t = useMessages();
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
  // L'aperçu se charge dès que le pointeur approche, puis reste monté.
  const [previewed, setPreviewed] = useState(false);
  const [language, setLanguage] = useState<Locale>(useLocale());
  const [format, setFormat] = useState<ResumeFormat>("pdf");
  const src = resumePath(language, format);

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
  // Ce qui arrive attend que ce qui part ait libéré la place.
  const enter = (delay: number) => timing({ ...ENTER_SPRING, delay });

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
          // Le survol rebondit ; à l'ouverture, l'échelle suit le conteneur sans trembler.
          scale: timing(open ? CONTAINER_SPRING : HOVER_SPRING),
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
          onPointerEnter={() => setPreviewed(true)}
          onClick={() => {
            setPreviewed(true);
            setMoved(true);
            setOpen(true);
          }}
          initial={false}
          animate={open ? { y: 18, opacity: 0 } : { y: 0, opacity: 1 }}
          transition={open ? timing(DROP) : enter(0.1)}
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
          <motion.div
            initial={false}
            animate={open ? { scale: 1, opacity: 1 } : { scale: 0.8, opacity: 0 }}
            transition={open ? enter(0.08) : timing(LEAVE)}
            className="origin-right"
          >
            {previewed ? <ResumePreview src={src} format={format} /> : null}
          </motion.div>
          <motion.div
            initial={false}
            animate={open ? { scale: 1, opacity: 1 } : { scale: 0.8, opacity: 0 }}
            transition={open ? enter(0.12) : timing(LEAVE)}
            className="ml-auto flex w-40 origin-left flex-col gap-2"
          >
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
          </motion.div>
        </div>
      </motion.div>
    </div>
  );
}
