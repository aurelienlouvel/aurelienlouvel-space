"use client";

import { useEffect, useRef, useState } from "react";
import { useMessages } from "@/i18n/LocaleContext";
import { cn } from "@/lib/utils";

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

/**
 * La feuille du CV en miniature, dessinée depuis le vrai PDF. Une seule image : elle
 * ne suit ni le format ni la langue choisis à côté.
 */
export function ResumePreview({ src }: { src: string }) {
  const t = useMessages().info;
  const ref = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const target = ref.current;
    if (!target) return;
    const controller = new AbortController();
    // Un conteneur par passage : un rendu abandonné n'écrit pas dans le suivant.
    const page = document.createElement("div");
    target.append(page);

    (async () => {
      try {
        const response = await fetch(src, { signal: controller.signal });
        if (!response.ok) throw new Error(`${src}: ${response.status}`);
        await drawPdf(await response.arrayBuffer(), page);
        if (!controller.signal.aborted) setReady(true);
      } catch (error) {
        // Sans aperçu, la feuille reste blanche et le téléchargement marche quand même.
        if (!controller.signal.aborted) console.error(error);
      }
    })();

    return () => {
      controller.abort();
      page.remove();
    };
  }, [src]);

  return (
    <div
      role="img"
      aria-label={t.resumePreview}
      aria-busy={!ready}
      className="relative aspect-[210/297] h-40 shrink-0 overflow-hidden rounded-md bg-white shadow-sm ring-1 ring-foreground/5"
    >
      <div
        ref={ref}
        className={cn(
          "transition-opacity duration-200 motion-reduce:transition-none",
          !ready && "opacity-0",
        )}
      />
    </div>
  );
}
