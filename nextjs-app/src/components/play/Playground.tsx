"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { AnimatePresence } from "motion/react";
import { useActionBar } from "@/contexts/ActionBarContext";
import { buildImageUrl } from "@/lib/sanity-image";
import { playMediaUrl } from "@/lib/sanity-utils";
import { readAlpha, type AlphaMap } from "./alpha-map";
import { copiesFor, PLAY_TUNING, PlayEngine, type PlayPoint } from "./play-engine";
import { focusFrame } from "./play-frame";
import type { PlayScene } from "./play-scene";
import { PlayLoader } from "./PlayLoader";
import { PlayPanel } from "./PlayPanel";
import { PlaySticker, type StickerMedia } from "./PlaySticker";

/** Au-delà, on montre le plan même si une image traîne. */
const LOAD_TIMEOUT_MS = 6000;
/** Largeurs demandées au CDN : sur le plan (écran retina compris), puis PNG ouvert. */
const REST_WIDTHS = [480, 640, 960, 1280, 1600];
const LARGE_WIDTH = 1800;

const subscribeResize = (onChange: () => void) => {
  window.addEventListener("resize", onChange);
  return () => window.removeEventListener("resize", onChange);
};

/** Taille de la fenêtre (une chaîne, pour rester stable entre deux rendus). */
function useViewport() {
  const size = useSyncExternalStore(
    subscribeResize,
    () => `${window.innerWidth}x${window.innerHeight}`,
    () => "1440x900",
  );
  return useMemo(() => {
    const [vw, vh] = size.split("x").map(Number);
    return { vw, vh };
  }, [size]);
}

/** Charge chaque image une fois et en lit la découpe. `null` tant que ce n'est pas prêt. */
function useAlphaMaps(media: StickerMedia[]) {
  const [maps, setMaps] = useState<(AlphaMap | null)[] | null>(null);
  useEffect(() => {
    let done = false;
    const found: (AlphaMap | null)[] = media.map(() => null);
    const finish = () => {
      if (done) return;
      done = true;
      setMaps(found);
    };
    const timer = setTimeout(finish, LOAD_TIMEOUT_MS);
    Promise.all(
      media.map(
        (m, i) =>
          new Promise<void>((resolve) => {
            // Dans un objet, c'est le cadre qui donne la découpe, écran compris.
            const shape = m.frame?.src ?? (m.kind === "image" ? m.src : "");
            if (!shape) return resolve();
            const img = new Image();
            img.onload = () => {
              found[i] = readAlpha(img, m.frame?.screen);
              // Arrivée après le délai : la découpe est donnée quand même.
              if (done) setMaps([...found]);
              resolve();
            };
            img.onerror = () => resolve();
            img.src = shape;
          }),
      ),
    ).then(finish);
    return () => {
      done = true;
      clearTimeout(timer);
    };
  }, [media]);
  return maps;
}

/**
 * /play : un terrain de jeu infini de PNG posés dans `/play/edit`. Un clic zoome sur
 * un PNG, qui passe à gauche ; ses infos arrivent à droite, dans un side panel.
 * Le mouvement vit dans `play-engine.ts`, ce composant ne rend que la matière.
 */
export function Playground({ scene, active }: { scene: PlayScene; active: boolean }) {
  const { artifacts, points, tile } = scene;
  const { vw, vh } = useViewport();
  const { setProject, clearProject } = useActionBar();

  const media = useMemo<StickerMedia[]>(() => {
    const widest = artifacts.map(() => 0);
    for (const p of points) widest[p.artifactIndex] = Math.max(widest[p.artifactIndex], p.w);
    return scene.media.map((m, i) => {
      const { cutout, frame } = m;
      if (m.kind === "video") return { kind: "video", src: m.url, large: "", cutout, frame };
      if (m.src) return { kind: "image", src: m.src, large: "", cutout, frame };
      const need = widest[i] * PLAY_TUNING.camera.zoom * 2;
      const width = REST_WIDTHS.find((w) => w >= need) ?? REST_WIDTHS[REST_WIDTHS.length - 1];
      const url = (w: number) =>
        m.ref ? playMediaUrl(buildImageUrl(m.ref, null, null, null, { width: w })) : "";
      return { kind: "image", src: url(width), large: url(LARGE_WIDTH), cutout };
    });
  }, [artifacts, points, scene.media]);

  // La tuile est rendue assez de fois pour couvrir l'écran ; le moteur la répète ensuite.
  const largest = useMemo(() => Math.max(0, ...points.map((p) => Math.hypot(p.w, p.h))), [points]);
  const nx = copiesFor(vw, tile.w, largest);
  const ny = copiesFor(vh, tile.h, largest);
  const stickers = useMemo(() => {
    const list: { key: string; point: PlayPoint; copyX: number; copyY: number }[] = [];
    for (let copyY = 0; copyY < ny; copyY++) {
      for (let copyX = 0; copyX < nx; copyX++) {
        points.forEach((point, i) => list.push({ key: `${copyX}.${copyY}.${i}`, point, copyX, copyY }));
      }
    }
    return list;
  }, [points, nx, ny]);

  const alphaMaps = useAlphaMaps(media);
  const ready = alphaMaps !== null;

  const surfaceRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const fadeRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<PlayEngine | null>(null);
  const elements = useRef(new Map<string, HTMLElement>());

  const [selected, setSelected] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  // `shown` suit `active` à l'arrivée et retombe une fois la sortie de page jouée.
  const [shown, setShown] = useState(active);
  if (active && !shown) setShown(true);

  useLayoutEffect(() => {
    const [surface, world, fade] = [
      surfaceRef.current,
      worldRef.current,
      fadeRef.current,
    ];
    if (!surface || !world || !fade) return;
    const engine = new PlayEngine(
      { surface, world, fade },
      scene.dots,
      {
        onOpen: (index) => {
          setSelected(index);
          setRevealed(false);
        },
        onReveal: () => setRevealed(true),
        onClose: () => {
          setSelected(null);
          setRevealed(false);
        },
        onHidden: () => setShown(false),
      },
      scene.start,
    );
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [scene]);

  useLayoutEffect(() => {
    const list = stickers.flatMap((s) => {
      const el = elements.current.get(s.key);
      return el ? [{ ...s, el }] : [];
    });
    engineRef.current?.setStickers(list, { w: tile.w, h: tile.h, nx, ny });
    if (alphaMaps) engineRef.current?.setAlpha(alphaMaps);
  }, [scene, stickers, tile, nx, ny, alphaMaps]);

  useLayoutEffect(() => {
    engineRef.current?.setPage(active, ready);
  }, [scene, active, ready]);

  // La barre du site passe en mode projet : titre, retour, lien.
  const open = selected !== null ? artifacts[selected] : null;
  useEffect(() => {
    if (!open || !active) return;
    setProject({
      title: open.title,
      redirectUrl: open.link ?? null,
      onBack: () => engineRef.current?.close(),
    });
    return clearProject;
  }, [open, active, setProject, clearProject]);

  const onOpen = useCallback((el: HTMLElement) => engineRef.current?.openElement(el), []);
  const onFocus = useCallback((el: HTMLElement) => engineRef.current?.revealElement(el), []);
  const frame = useMemo(() => focusFrame(vw, vh), [vw, vh]);

  return (
    <div
      ref={surfaceRef}
      id="play-surface"
      data-lenis-prevent=""
      inert={!active}
      className={`play-surface ${shown ? "" : "invisible"} ${active ? "" : "pointer-events-none"}`}
    >
      <PlayLoader isReady={ready} />

      <div ref={worldRef} className={`play-world ${ready ? "" : "invisible"}`}>
        {stickers.map(({ key, point, copyX, copyY }) => (
          <PlaySticker
            key={key}
            point={point}
            media={media[point.artifactIndex]}
            title={artifacts[point.artifactIndex].title}
            primary={copyX === 0 && copyY === 0}
            onOpen={onOpen}
            onFocus={onFocus}
            elRef={(el) => {
              if (el) elements.current.set(key, el);
              else elements.current.delete(key);
            }}
          />
        ))}
      </div>

      <div ref={fadeRef} aria-hidden="true" className="play-fade" />

      <AnimatePresence custom={frame.wide}>
        {open && selected !== null && revealed && (
          <PlayPanel
            key={open._id}
            artifact={open}
            image={media[selected].kind === "image" ? media[selected].src : (media[selected].frame?.src ?? null)}
            frame={frame}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
