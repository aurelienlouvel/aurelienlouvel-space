"use client";

import { useEffect, useRef, useState } from "react";
import { useMessages } from "@/i18n/LocaleContext";
import type { ResumeFormat } from "@/lib/resume/path";
import { cn } from "@/lib/utils";

/** Dessine la première page du PDF dans un canvas : le lecteur du navigateur n'existe pas sur mobile. */
async function drawPdf(file: ArrayBuffer, target: HTMLElement) {
  const { GlobalWorkerOptions, getDocument } =
    await import("pdfjs-dist/legacy/build/pdf.mjs");
  GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/legacy/build/pdf.worker.min.mjs",
    import.meta.url,
  ).toString();

  const task = getDocument({ data: file });
  try {
    const pdf = await task.promise;
    const page = await pdf.getPage(1);
    const { width } = page.getViewport({ scale: 1 });
    const scale =
      (target.clientWidth / width) * Math.max(window.devicePixelRatio, 2);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    canvas.className = "block w-full";
    await page.render({ canvas, viewport }).promise;
    target.append(canvas);
  } finally {
    await task.destroy();
  }
}

// `docx-preview` ne place pas les tabulations : les dates (style `dated` de
// `lib/resume/word.ts`) sont calées à droite ici. Les 8pt donnent l'interligne
// d'Arial 7pt dans Word.
const WORD_STYLES = `
  :host { all: initial; display: block; width: max-content; font-size: 8pt; transform-origin: 0 0; }
  p.docx_dated { display: flex; }
  p.docx_dated > :last-child { margin-left: auto; }
`;

/**
 * Le fichier Word rendu en HTML à sa taille réelle, puis réduit à la largeur de
 * l'aperçu. Dans un shadow DOM : les styles du site changeraient sa mise en page.
 */
async function drawWord(file: ArrayBuffer, target: HTMLElement) {
  const { renderAsync } = await import("docx-preview");
  const width = target.clientWidth;
  const host = document.createElement("div");
  target.append(host);
  const root = host.attachShadow({ mode: "open" });
  const styles = document.createElement("style");
  styles.textContent = WORD_STYLES;
  const page = document.createElement("div");
  root.append(styles, page);
  await renderAsync(file, page, undefined, { inWrapper: false });
  host.style.transform = `scale(${width / host.offsetWidth})`;
}

const DRAW: Record<ResumeFormat, typeof drawPdf> = {
  pdf: drawPdf,
  docx: drawWord,
};

const BLUR = "blur(6px)";
const FADE_MS = 350;

export type ResumeVariant = { src: string; format: ResumeFormat };

/**
 * L'aperçu du fichier tel qu'il sera téléchargé. Chaque variante (format, langue) est
 * dessinée une fois, d'avance, sur son propre calque : changer de choix ne charge rien,
 * le calque voulu arrive en fondu par-dessus l'ancien, du flou au net. La feuille
 * n'est jamais vide.
 */
export function ResumePreview({
  src,
  variants,
  generating = false,
}: {
  src: string;
  variants: ResumeVariant[];
  /** Le fichier « se génère » : la feuille reste floue sous un loader. */
  generating?: boolean;
}) {
  const t = useMessages().info;
  const ref = useRef<HTMLDivElement>(null);
  const layers = useRef(new Map<string, HTMLElement>());
  const top = useRef<HTMLElement | null>(null);
  const first = useRef(src);
  const [ready, setReady] = useState<ReadonlySet<string>>(new Set());

  // Dessine toutes les variantes l'une après l'autre, celle affichée d'abord.
  useEffect(() => {
    const sheet = ref.current;
    if (!sheet) return;
    const controller = new AbortController();
    const { signal } = controller;
    const drawn = layers.current;
    const created: HTMLElement[] = [];
    const ordered = [...variants].sort(
      (a, b) =>
        Number(b.src === first.current) - Number(a.src === first.current),
    );

    (async () => {
      for (const variant of ordered) {
        if (signal.aborted) return;
        const layer = document.createElement("div");
        layer.className =
          "absolute inset-0 overflow-hidden bg-white transition-[filter,opacity] ease-out motion-reduce:transition-none";
        layer.style.transitionDuration = `${FADE_MS}ms`;
        layer.style.filter = BLUR;
        layer.style.opacity = "0";
        sheet.append(layer);
        created.push(layer);
        try {
          const response = await fetch(variant.src, { signal });
          if (!response.ok)
            throw new Error(`${variant.src}: ${response.status}`);
          await DRAW[variant.format](await response.arrayBuffer(), layer);
        } catch (error) {
          // Sans aperçu, le calque reste blanc et le téléchargement marche quand même.
          if (!signal.aborted) console.error(error);
        }
        if (signal.aborted) return;
        drawn.set(variant.src, layer);
        setReady((previous) => new Set(previous).add(variant.src));
      }
    })();

    return () => {
      controller.abort();
      for (const layer of created) layer.remove();
      drawn.clear();
      top.current = null;
    };
  }, [variants]);

  const busy = generating || !ready.has(src);

  // Pendant la génération, la feuille affichée se floute sous le loader.
  useEffect(() => {
    if (top.current) top.current.style.filter = generating ? BLUR : "none";
  }, [generating]);

  // Le calque demandé passe devant et devient net ; l'ancien reste dessous le temps du fondu.
  useEffect(() => {
    const previous = top.current;
    const next = layers.current.get(src);
    if (next === previous) return;
    // Pas encore dessiné : l'ancien se floute en attendant.
    if (previous) previous.style.filter = BLUR;
    if (!next) return;
    ref.current?.append(next);
    // Lit la mise en page pour que le navigateur parte bien de l'état flou et transparent.
    void next.offsetWidth;
    next.style.filter = "none";
    next.style.opacity = "1";
    top.current = next;
    if (!previous) return;
    const timer = setTimeout(() => {
      if (top.current !== previous) previous.style.opacity = "0";
    }, FADE_MS);
    return () => clearTimeout(timer);
  }, [src, ready]);

  return (
    <div
      role="img"
      aria-label={t.resumePreview}
      aria-busy={busy}
      className="relative aspect-[210/297] h-40 shrink-0 overflow-hidden rounded-md bg-white shadow-sm ring-1 ring-foreground/5"
    >
      {/* L'aperçu se regarde : ses liens ne se cliquent pas. */}
      <div ref={ref} inert className="absolute inset-0" />
      {/* Le loader du site : un reflet qui traverse la feuille, sans pastille par-dessus. */}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-0 overflow-hidden transition-opacity duration-150 ease-out motion-reduce:hidden",
          !busy && "opacity-0",
        )}
      >
        <div className="resume-sheen absolute inset-y-0 -left-full w-full bg-linear-to-r from-transparent via-stone-400/25 to-transparent" />
      </div>
    </div>
  );
}
