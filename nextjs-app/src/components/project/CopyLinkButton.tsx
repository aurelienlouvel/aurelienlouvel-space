"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Link01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import posthog from "posthog-js";
import { RoundButton } from "@/components/project/RoundButton";
import { useMessages } from "@/i18n/LocaleContext";

/** Copie le lien de la page projet, pour la partager. */
export function CopyLinkButton() {
  const t = useMessages().project;
  const [result, setResult] = useState<{ ok: boolean } | null>(null);

  // Un nouvel objet à chaque clic : recopier relance le délai.
  useEffect(() => {
    if (!result) return;
    const timer = setTimeout(() => setResult(null), 1600);
    return () => clearTimeout(timer);
  }, [result]);

  const copy = async () => {
    const { origin, pathname } = window.location;
    try {
      await navigator.clipboard.writeText(origin + pathname);
      posthog.capture("project_link_copied", { path: pathname });
      setResult({ ok: true });
    } catch {
      setResult({ ok: false });
    }
  };

  return (
    <div className="relative">
      <RoundButton
        icon={result?.ok ? Tick02Icon : Link01Icon}
        onClick={copy}
        aria-label={t.copyLink}
      />
      <span
        role="status"
        className="pointer-events-none absolute inset-y-0 right-full mr-2 flex items-center"
      >
        <AnimatePresence>
          {result && (
            <motion.span
              className="rounded-full bg-stone-100 px-3 py-1 text-sm whitespace-nowrap text-stone-600"
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 12 }}
              transition={{ type: "spring", stiffness: 460, damping: 32 }}
            >
              {result.ok ? t.linkCopied : t.linkNotCopied}
            </motion.span>
          )}
        </AnimatePresence>
      </span>
    </div>
  );
}
