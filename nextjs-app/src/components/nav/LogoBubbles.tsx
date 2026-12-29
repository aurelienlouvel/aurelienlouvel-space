"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import posthog from "posthog-js";
import { LanguageLink } from "@/components/nav/LanguageLink";
import { Logo } from "@/components/nav/Logo";
import { Flag } from "@/components/resume/Flag";
import { useLocale, useMessages } from "@/i18n/LocaleContext";
import { LOCALES } from "@/i18n/locale";
import { ACCENTS, FONTS, setAccent, setFont, useAccent, useFont } from "@/lib/appearance";
import { isLanguageSwapping } from "@/lib/language-swap";
import { cn } from "@/lib/utils";

/** Le temps de passer du logo à une bulle sans qu'elles se referment (ms). */
const CLOSE_DELAY = 260;
/** L'indice de la première visite sur tactile, où rien ne se survole (ms). */
const HINT_DELAY = 1800;
const HINT_MS = 2200;
const HINT_KEY = "bubbles-hint";
/** Changer de langue recharge la page : les bulles y sont encore ouvertes. */
const REOPEN_KEY = "bubbles-open";

const next = <T,>(list: readonly T[], value: T): T =>
  list[(list.indexOf(value) + 1) % list.length];

/** Place de chaque bulle depuis le centre du logo, en rem, et rythme de son flottement. */
const PLACES = [
  { x: -2.25, y: -4, float: "[--float-x:2px] [--float-y:-5px] [--float-time:3.4s]" },
  { x: 1, y: -5.25, float: "[--float-x:-2px] [--float-y:-6px] [--float-time:4.1s]" },
  { x: 4.25, y: -4, float: "[--float-x:-3px] [--float-y:-4px] [--float-time:3.7s]" },
];

const BUBBLE =
  "relative block size-11 overflow-hidden rounded-full bg-white shadow-md ring-1 ring-black/5 outline-none transition-transform duration-200 ease-out hover:scale-110 active:scale-90 focus-visible:ring-3 focus-visible:ring-ring/50";

function session(key: string, value?: string): string | null {
  try {
    if (value !== undefined) sessionStorage.setItem(key, value);
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Le contenu d'une bulle : le nouveau s'ouvre en rond par-dessus l'ancien. */
function Face({ id, className, children }: { id: string; className?: string; children?: ReactNode }) {
  return (
    <AnimatePresence initial={false}>
      <motion.span
        key={id}
        aria-hidden="true"
        className={cn("absolute inset-0 flex items-center justify-center", className)}
        initial={{ clipPath: "circle(0% at 50% 50%)", zIndex: 1 }}
        animate={{ clipPath: "circle(75% at 50% 50%)", zIndex: 1 }}
        exit={{ zIndex: 0, opacity: 0.99 }}
        transition={{ duration: 0.4, ease: [0.32, 0.72, 0, 1], zIndex: { duration: 0 } }}
      >
        {children}
      </motion.span>
    </AnimatePresence>
  );
}

/**
 * Le logo de l'ActionBar, et les réglages du site qu'il cache : au survol (au toucher sur
 * tactile), trois bulles en sortent et flottent au-dessus, la couleur, la langue et la
 * police en cours. Un clic sur une bulle passe au choix suivant.
 */
export function LogoBubbles() {
  const ref = useRef<HTMLDivElement>(null);
  const closing = useRef<ReturnType<typeof setTimeout>>(undefined);
  const pointer = useRef("");
  const [open, setOpen] = useState(false);
  const still = useReducedMotion();
  const t = useMessages().bubbles;
  const locale = useLocale();
  const accent = useAccent();
  const font = useFont();
  const nextLocale = next(LOCALES, locale);
  const nextAccent = next(ACCENTS, accent);
  const nextFont = next(FONTS, font);
  /** La langue demandée, affichée sans attendre la page traduite. */
  const [flag, setFlag] = useState(locale);

  const keepOpen = () => clearTimeout(closing.current);
  const closeSoon = () => {
    clearTimeout(closing.current);
    closing.current = setTimeout(() => setOpen(false), CLOSE_DELAY);
  };

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    if (session(REOPEN_KEY)) {
      session(REOPEN_KEY, "");
      if (isLanguageSwapping()) timers.push(setTimeout(() => setOpen(true)));
    } else if (window.matchMedia("(hover: none)").matches) {
      timers.push(
        setTimeout(() => {
          if (session(HINT_KEY)) return;
          session(HINT_KEY, "1");
          setOpen(true);
          closing.current = setTimeout(() => setOpen(false), HINT_MS);
        }, HINT_DELAY),
      );
    }
    // Retour arrière : la page peut revenir telle qu'on l'a quittée, avec l'autre drapeau.
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) setFlag(locale);
    };
    window.addEventListener("pageshow", onShow);
    return () => {
      timers.forEach(clearTimeout);
      clearTimeout(closing.current);
      window.removeEventListener("pageshow", onShow);
    };
  }, [locale]);

  // Fermer se décide depuis la page entière : après un rechargement, ou quand une bulle
  // bouge sous le pointeur, le logo ne reçoit pas toujours de `pointerleave`.
  useEffect(() => {
    if (!open) return;
    const inside = (event: Event) =>
      event.target instanceof Node && !!ref.current?.contains(event.target);
    let wasInside = true;
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const isInside = inside(event);
      if (isInside) keepOpen();
      else if (wasInside) closeSoon();
      wasInside = isInside;
    };
    const onDown = (event: PointerEvent) => {
      if (!inside(event)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointermove", onMove);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    document.documentElement.addEventListener("mouseleave", closeSoon);
    // Les autres polices ne se chargent qu'ici, pour ne pas peser sur la page.
    const styles = getComputedStyle(document.documentElement);
    for (const name of ["--font-serif-face", "--font-geist-mono"])
      void document.fonts.load(`480 1em ${styles.getPropertyValue(name)}`).catch(() => {});
    return () => {
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
      document.documentElement.removeEventListener("mouseleave", closeSoon);
    };
  }, [open]);

  const bubbles = [
    <button
      key="accent"
      type="button"
      className={BUBBLE}
      aria-label={t.accent(t.accents[accent], t.accents[nextAccent])}
      onClick={() => {
        setAccent(nextAccent);
        posthog.capture("accent_changed", { accent: nextAccent });
      }}
    >
      <Face id={accent} className={ACCENT_FILL[accent]} />
    </button>,
    <span
      key="language"
      onClickCapture={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        setFlag(nextLocale);
        session(REOPEN_KEY, "1");
      }}
    >
      <LanguageLink language={nextLocale} className={BUBBLE}>
        <Face id={flag}>
          <Flag locale={flag} className="size-full rounded-none ring-0" cover />
        </Face>
      </LanguageLink>
    </span>,
    <button
      key="font"
      type="button"
      data-swap-keep
      className={BUBBLE}
      aria-label={t.font(t.fonts[font], t.fonts[nextFont])}
      onClick={() => {
        setFont(nextFont);
        posthog.capture("font_changed", { font: nextFont });
      }}
    >
      <Face id={font} className="bg-white text-lg font-medium text-zinc-950">
        Aa
      </Face>
    </button>,
  ];

  return (
    <div
      ref={ref}
      className="relative shrink-0"
      onKeyDown={(event) => {
        // /play écoute Entrée et Espace sur toute la fenêtre, pour ouvrir une carte.
        if (event.key === "Enter" || event.key === " ") event.stopPropagation();
      }}
      onBlur={(event) => {
        const to = event.relatedTarget;
        if (to instanceof Node && !event.currentTarget.contains(to)) setOpen(false);
      }}
    >
      <button
        type="button"
        aria-label={t.label}
        aria-expanded={open}
        className="flex h-11 items-center rounded-[14px] pl-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/30"
        onPointerEnter={(event) => {
          if (event.pointerType !== "mouse") return;
          keepOpen();
          setOpen(true);
        }}
        onPointerDown={(event) => {
          pointer.current = event.pointerType;
        }}
        onClick={() => {
          keepOpen();
          // À la souris, le survol a déjà ouvert les bulles : cliquer ne les referme pas.
          const mouse = pointer.current === "mouse";
          pointer.current = "";
          setOpen((o) => mouse || !o);
        }}
      >
        <Logo />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            key="bubbles"
            role="group"
            aria-label={t.label}
            className="absolute top-1/2 left-1/2 ml-1.5"
            exit={{ opacity: 1 }}
          >
            {/* Le chemin du logo aux bulles compte comme le logo. */}
            <span aria-hidden="true" className="absolute -top-20 -left-16 h-20 w-44" />
            {bubbles.map((bubble, i) => {
              const { x, y, float } = PLACES[i];
              const away = still
                ? { opacity: 0, x: `${x}rem`, y: `${y}rem` }
                : { opacity: 0, x: "0rem", y: "-1rem", scale: 0.2 };
              return (
                <motion.div
                  key={bubble.key}
                  className="absolute -top-5.5 -left-5.5"
                  initial={away}
                  animate={{ opacity: 1, x: `${x}rem`, y: `${y}rem`, scale: 1 }}
                  exit={{
                    ...away,
                    transition: { duration: 0.18, ease: "easeIn", delay: (2 - i) * 0.02 },
                  }}
                  transition={{
                    type: "spring",
                    stiffness: 380,
                    damping: 20,
                    delay: i * 0.045,
                    opacity: { duration: 0.15, delay: i * 0.045 },
                  }}
                >
                  <div className={cn("bubble-float", float)}>{bubble}</div>
                </motion.div>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const ACCENT_FILL = {
  blue: "bg-logo-500",
  green: "bg-emerald-500",
  pink: "bg-pink-500",
} as const;
