"use client";

import { useState, useRef, useLayoutEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  MessageMultiple02Icon,
  ArrowLeft02Icon,
  CursorMagicSelection04Icon,
} from "@hugeicons/core-free-icons";
import { motion, AnimatePresence, useMotionValue, animate } from "motion/react";
import { useActionBar } from "@/contexts/ActionBarContext";
import { useCloseProject } from "@/lib/use-close-project";
import { useLocale, useMessages } from "@/i18n/LocaleContext";
import { localizePath, stripLocale } from "@/i18n/locale";
import { useFont } from "@/lib/appearance";
import { TOAST_COLORS } from "@/lib/toast-colors";
import { cn } from "@/lib/utils";
import { LogoBubbles } from "@/components/nav/LogoBubbles";
import { PlayPillPixels } from "@/components/nav/PlayPillPixels";
import posthog from "posthog-js";

const NAV_LINKS = [
  { path: "/work", label: "work" },
  { path: "/play", label: "play" },
  { path: "/info", label: "info" },
] as const;

const NAV_PILL_LAYOUT_ID = "action-bar-nav-pill";
const NAV_PILL_TRANSITION = {
  type: "spring",
  stiffness: 200,
  damping: 26,
  mass: 1,
} as const;

const sep = (
  <span className="mx-3 h-5 w-px max-[22rem]:mx-1.5 shrink-0 bg-border" aria-hidden="true" />
);

type ToastState = {
  id: number;
  color: (typeof TOAST_COLORS)[number];
  rotate: number;
};

function NavLink({
  path,
  label,
  isActive,
}: {
  /** Chemin sans préfixe de langue. */
  path: string;
  label: string;
  isActive: boolean;
}) {
  const locale = useLocale();
  const [hovered, setHovered] = useState(false);
  // Chaque survol de « play » relance la vague de pixels (le compteur sert de key).
  const [hoverKey, setHoverKey] = useState(0);
  const fontWeight = isActive ? 600 : hovered ? 520 : undefined;

  return (
    <Link
      href={localizePath(path, locale)}
      onMouseEnter={() => {
        setHovered(true);
        if (path === "/play") setHoverKey((k) => k + 1);
      }}
      onMouseLeave={() => setHovered(false)}
      className={cn(
        "relative flex h-11 items-center rounded-[14px] px-3 text-base transition-all",
        !isActive && "hover:scale-[0.98]",
        isActive
          ? "text-zinc-950 -rotate-3 scale-105"
          : "text-zinc-600 hover:text-zinc-950",
      )}
    >
      {isActive && (
        <motion.div
          layoutId={NAV_PILL_LAYOUT_ID}
          className="absolute inset-0 rounded-[14px] bg-zinc-50"
          transition={NAV_PILL_TRANSITION}
        />
      )}
      {path === "/play" && <PlayPillPixels active={isActive} hoverKey={hoverKey} />}
      <span className="relative z-10 inline-grid text-center">
        <span
          aria-hidden="true"
          className="invisible col-start-1 row-start-1"
          style={{ fontWeight: 600, fontVariationSettings: "'wght' 600" }}
        >
          {label}
        </span>
        <span
          className="col-start-1 row-start-1 transition-[font-variation-settings] duration-100 ease-out"
          style={{
            fontWeight: fontWeight ?? 480,
            fontVariationSettings: `'wght' ${fontWeight ?? 480}`,
          }}
        >
          {label}
        </span>
      </span>
    </Link>
  );
}

export function ActionBar() {
  const pathname = stripLocale(usePathname());
  const t = useMessages().nav;
  const closeProject = useCloseProject();
  const { mode, projectData } = useActionBar();
  const font = useFont();

  const [toast, setToast] = useState<ToastState | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastRotateRef = useRef<number>(2);

  const barRef = useRef<HTMLDivElement>(null);
  const widthMv = useMotionValue<number | string>("auto");
  const initialized = useRef(false);

  useLayoutEffect(() => {
    const el = barRef.current;
    if (!el) return;

    const measure = () => {
      const saved = el.style.width;
      el.style.width = "max-content";
      // ceil : offsetWidth arrondit vers le bas → ellipsis fantôme d'1px
      const natural = Math.ceil(el.getBoundingClientRect().width);
      el.style.width = saved;
      return Math.min(natural, window.innerWidth - 24);
    };

    const first = !initialized.current;
    initialized.current = true;
    let target = measure();
    const resize = () => {
      if (first) widthMv.set(target);
      else
        animate(widthMv, target, {
          type: "spring",
          stiffness: 320,
          damping: 28,
          mass: 1,
        });
    };
    resize();
    let cancelled = false;
    // Une police qui arrive après coup change la largeur des textes.
    document.fonts?.ready.then(() => {
      if (cancelled) return;
      const width = measure();
      if (width === target) return;
      target = width;
      resize();
    });

    const onResize = () => widthMv.set(measure());
    window.addEventListener("resize", onResize);
    return () => {
      cancelled = true;
      window.removeEventListener("resize", onResize);
    };
  }, [mode, projectData, font]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleCopy = () => {
    posthog.capture("contact_email_copied", { source: "action_bar" });
    navigator.clipboard.writeText("hey@aurelienlouvel.space");
    if (timerRef.current) clearTimeout(timerRef.current);
    const rotate = lastRotateRef.current === -2 ? 2 : -2;
    lastRotateRef.current = rotate;
    const color = TOAST_COLORS[Math.floor(Math.random() * TOAST_COLORS.length)];
    setToast({ id: Date.now(), color, rotate });
    timerRef.current = setTimeout(() => setToast(null), 1100);
  };

  // L'éditeur de /play occupe tout l'écran et a son propre bouton pour sortir.
  if (pathname.startsWith("/play/edit")) return null;

  return (
    <div
      className="fixed bottom-12 inset-x-0 z-50 flex justify-center pointer-events-none px-3"
      style={{ viewTransitionName: "action-bar" }}
    >
      <div className="pointer-events-auto">
        <motion.div
          ref={barRef}
          data-action-bar
          style={{ width: widthMv }}
          className="relative h-16 rounded-[24px] border border-border/60 bg-white shadow-md backdrop-blur-2xl"
        >
          {mode === "nav" ? (
            <div className="flex h-full items-center px-2 whitespace-nowrap">
              <LogoBubbles />

              {sep}

              <nav className="flex items-center" aria-label={t.label}>
                {NAV_LINKS.map(({ path, label }) => (
                  <NavLink
                    key={path}
                    path={path}
                    label={t[label]}
                    isActive={pathname.startsWith(path)}
                  />
                ))}
              </nav>

              <div className="hidden sm:flex items-center">
                {sep}

                <div className="relative">
                  <AnimatePresence>
                    {toast !== null && (
                      <motion.span
                        key={toast.id}
                        className={cn(
                          "pointer-events-none absolute bottom-full left-1/2 mb-2 -translate-x-1/2 whitespace-nowrap rounded-full px-2.5 py-1 text-xs",
                          toast.color,
                        )}
                        initial={{ opacity: 0, y: 40, rotate: toast.rotate }}
                        animate={{ opacity: 1, y: -8, rotate: toast.rotate }}
                        exit={{
                          opacity: 0,
                          y: -20,
                          x: toast.rotate > 0 ? 10 : -10,
                          rotate: toast.rotate,
                          transition: { duration: 0.26, ease: "easeOut" },
                        }}
                        transition={{
                          type: "spring",
                          stiffness: 460,
                          damping: 28,
                        }}
                      >
                        {t.copied}
                      </motion.span>
                    )}
                  </AnimatePresence>

                  <motion.button
                    onClick={handleCopy}
                    className="flex h-10 items-center gap-1.5 rounded-[14px] bg-main-50 px-3 text-base text-main-500 cursor-pointer transition-colors duration-300"
                    style={{ fontWeight: 520, fontVariationSettings: "'wght' 520" }}
                    whileHover={{ scale: 0.95, rotate: -1.5 }}
                    whileTap={{ scale: 0.87, rotate: -2 }}
                    transition={{ type: "spring", stiffness: 400, damping: 17 }}
                  >
                    <HugeiconsIcon
                      icon={MessageMultiple02Icon}
                      size={15}
                      strokeWidth={2}
                    />
                    {t.contact}
                  </motion.button>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex h-full items-center px-2 overflow-hidden">
              <motion.button
                onClick={() => {
                  if (projectData?.onBack) {
                    projectData.onBack();
                    return;
                  }
                  closeProject();
                }}
                aria-label={t.back}
                className="flex h-10 w-12 shrink-0 items-center justify-center rounded-[14px] bg-zinc-50 text-zinc-600 cursor-pointer"
                whileHover={{ scale: 0.93 }}
                whileTap={{ scale: 0.87 }}
                transition={{ type: "spring", stiffness: 400, damping: 17 }}
              >
                <HugeiconsIcon
                  icon={ArrowLeft02Icon}
                  size={16}
                  strokeWidth={2}
                />
              </motion.button>

              {projectData?.title && (
                <span className="min-w-0 flex-1 truncate px-3 text-base font-medium text-zinc-950">
                  {projectData.title}
                </span>
              )}

              {projectData?.redirectUrl && (
                <>
                  {sep}
                  <motion.a
                    href={projectData.redirectUrl}
                    onClick={() =>
                      posthog.capture("project_visit_clicked", {
                        source: "project_action_bar",
                      })
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex h-10 shrink-0 items-center gap-1.5 rounded-[14px] bg-main-50 px-3 text-base font-medium text-main-500"
                    whileHover={{ scale: 0.95, rotate: -1.5 }}
                    whileTap={{ scale: 0.87, rotate: -2 }}
                    transition={{ type: "spring", stiffness: 400, damping: 17 }}
                  >
                    <HugeiconsIcon
                      icon={CursorMagicSelection04Icon}
                      size={15}
                      strokeWidth={2}
                    />
                    {t.visit}
                  </motion.a>
                </>
              )}
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
