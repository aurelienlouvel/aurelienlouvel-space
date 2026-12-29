"use client";

import { useEffect, useRef, useState } from "react";
import { useMessages } from "@/i18n/LocaleContext";
import type { ResumeFormat } from "@/lib/resume/path";

/** Dessine la première page du PDF dans un canvas : le lecteur du navigateur n'existe pas sur mobile. */
async function drawPdf(file: ArrayBuffer, target: HTMLElement) {
  const { GlobalWorkerOptions, getDocument } = await import(
    "pdfjs-dist/legacy/build/pdf.mjs"
  );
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
const BLUR_MS = 300;

/**
 * L'aperçu du fichier tel qu'il sera téléchargé. D'un fichier à l'autre, l'ancien
 * se floute et reste en place jusqu'à ce que le nouveau, dessiné, apparaisse par-dessus
 * et redevienne net : la feuille n'est jamais vide.
 */
export function ResumePreview({
  src,
  format,
}: {
  src: string;
  format: ResumeFormat;
}) {
  const t = useMessages().info;
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState<string | null>(null);

  useEffect(() => {
    const sheet = ref.current;
    if (!sheet) return;
    const controller = new AbortController();
    const { signal } = controller;

    const previous = [...sheet.children] as HTMLElement[];
    for (const layer of previous) layer.style.filter = BLUR;

    const layer = document.createElement("div");
    layer.className =
      "absolute inset-0 overflow-hidden bg-white transition-[filter,opacity] ease-out motion-reduce:transition-none";
    layer.style.transitionDuration = `${BLUR_MS}ms`;
    layer.style.filter = BLUR;
    layer.style.opacity = "0";
    sheet.append(layer);
    let drawn = false;

    (async () => {
      try {
        const response = await fetch(src, { signal });
        if (!response.ok) throw new Error(`${src}: ${response.status}`);
        await DRAW[format](await response.arrayBuffer(), layer);
      } catch (error) {
        // Sans aperçu, la feuille devient blanche et le téléchargement marche quand même.
        if (!signal.aborted) console.error(error);
      }
      if (signal.aborted) return;
      drawn = true;
      layer.style.filter = "none";
      layer.style.opacity = "1";
      setShown(src);
      setTimeout(() => previous.forEach((old) => old.remove()), BLUR_MS);
    })();

    return () => {
      controller.abort();
      if (!drawn) layer.remove();
    };
  }, [src, format]);

  return (
    <div
      role="img"
      aria-label={t.resumePreview}
      aria-busy={shown !== src}
      className="relative aspect-[210/297] h-40 shrink-0 overflow-hidden rounded-md bg-white shadow-sm ring-1 ring-foreground/5"
    >
      {/* L'aperçu se regarde : ses liens ne se cliquent pas. */}
      <div ref={ref} inert className="absolute inset-0" />
    </div>
  );
}
