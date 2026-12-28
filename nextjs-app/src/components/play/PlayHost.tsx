"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import { stripLocale } from "@/i18n/locale";
import { Playground } from "@/components/play/Playground";
import type { PlayScene } from "@/components/play/play-scene";

type PlayHostValue = {
  scene: PlayScene | null;
  setScene: (scene: PlayScene) => void;
  /** /play est la page affichée : le plan est visible et reçoit les gestes. */
  active: boolean;
};

const PlayHostContext = createContext<PlayHostValue | null>(null);

/**
 * Garde le plan de /play en vie tant que le site est ouvert.
 *
 * Monté une fois dans le layout : le plan n'est créé qu'à la première visite de
 * /play, puis il reste en mémoire (invisible, boucle arrêtée) quand on navigue
 * ailleurs. Il peut ainsi jouer sa sortie par-dessus la page qui arrive, et revenir
 * sur /play retrouve l'endroit qu'on avait quitté.
 *
 * Fournit aussi `data-play` sur <html>, qui active les curseurs SVG de /play
 * (cf. globals.css) uniquement sur cette partie du site.
 */
export function PlayHostProvider({ children }: { children: ReactNode }) {
  const pathname = stripLocale(usePathname());
  // L'éditeur (/play/edit) a sa propre vue : le plan reste en pause derrière.
  const active =
    (pathname === "/play" || pathname.startsWith("/play/")) && !pathname.startsWith("/play/edit");
  const [scene, setSceneState] = useState<PlayScene | null>(null);

  const value = useMemo<PlayHostValue>(
    () => ({
      scene,
      // La première suffit : la remplacer reconstruirait tout le plan.
      setScene: (next) => setSceneState((prev) => prev ?? next),
      active,
    }),
    [scene, active],
  );

  useEffect(() => {
    document.documentElement.toggleAttribute("data-play", active);
    return () => document.documentElement.removeAttribute("data-play");
  }, [active]);

  return <PlayHostContext.Provider value={value}>{children}</PlayHostContext.Provider>;
}

/** Le plan persistant, à placer dans le layout (sous la navigation, au-dessus des pages). */
export function PlaygroundHost() {
  const ctx = useContext(PlayHostContext);
  if (!ctx?.scene) return null;
  return <Playground scene={ctx.scene} active={ctx.active} />;
}

/** Rendu par la page /play : transmet la scène à l'hôte. La page elle-même n'affiche rien. */
export function PlayMount({ scene }: { scene: PlayScene }) {
  const setScene = useContext(PlayHostContext)?.setScene;
  useEffect(() => {
    setScene?.(scene);
  }, [scene, setScene]);
  return null;
}
