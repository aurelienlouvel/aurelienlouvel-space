"use client";

import { useEffect, useRef, useState } from "react";
import { useMessages } from "@/i18n/LocaleContext";
import type { ResumeFormat } from "@/lib/resume/path";
import { cn } from "@/lib/utils";

/** Dessine chaque page du PDF dans un canvas : le lecteur du navigateur n'existe pas sur mobile. */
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
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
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
    }
  } finally {
    await task.destroy();
  }
}

// `docx-preview` ne place pas les tabulations : les dates (style `dated` de
// `lib/resume/word.ts`) sont calées à droite ici. Les 8pt donnent l'interligne
// d'Arial 7pt dans Word.
const WORD_STYLES = `
  :host { all: initial; display: block; width: max-content; font-size: 8pt; }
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
  host.style.zoom = String(width / host.offsetWidth);
}

const DRAW: Record<ResumeFormat, typeof drawPdf> = {
  pdf: drawPdf,
  docx: drawWord,
};

/** L'aperçu du fichier tel qu'il sera téléchargé. À monter avec `src` en `key`. */
export function ResumePreview({
  src,
  format,
}: {
  src: string;
  format: ResumeFormat;
}) {
  const t = useMessages().info;
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    const target = ref.current;
    if (!target) return;
    const controller = new AbortController();
    // Un conteneur par passage : un rendu abandonné n'écrit pas dans le suivant.
    const pages = document.createElement("div");
    target.append(pages);

    (async () => {
      try {
        const response = await fetch(src, { signal: controller.signal });
        if (!response.ok) throw new Error(`${src}: ${response.status}`);
        await DRAW[format](await response.arrayBuffer(), pages);
        if (!controller.signal.aborted) setState("ready");
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error(error);
        setState("failed");
      }
    })();

    return () => {
      controller.abort();
      pages.remove();
    };
  }, [src, format]);

  return (
    <div
      role="img"
      aria-label={t.resumePreview}
      aria-busy={state === "loading"}
      className="relative aspect-[210/297] overflow-x-hidden overflow-y-auto rounded-lg bg-white shadow-sm ring-1 ring-foreground/5"
      data-lenis-prevent
    >
      <div
        ref={ref}
        // L'aperçu se regarde : ses liens ne se cliquent pas.
        inert
        className={cn(
          "transition-opacity duration-200",
          state !== "ready" && "opacity-0",
        )}
      />
      {state === "loading" && (
        <div className="absolute inset-0 animate-pulse bg-stone-50 motion-reduce:animate-none" />
      )}
      {state === "failed" && (
        <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-muted-foreground">
          {t.resumePreviewFailed}
        </p>
      )}
    </div>
  );
}
