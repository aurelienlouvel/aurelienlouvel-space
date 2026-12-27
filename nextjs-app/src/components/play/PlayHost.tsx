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
import type { PlayArtifact } from "@/sanity/queries";
import { PlayCanvas } from "@/components/play/PlayCanvas";
import type { PlayComposition } from "@/components/play/play-composition";

type PlayHostValue = {
  artifacts: PlayArtifact[] | null;
  /** Composition posée dans /play/edit ; `null` = placement automatique. */
  composition: PlayComposition | null;
  setArtifacts: (artifacts: PlayArtifact[], composition: PlayComposition | null) => void;
  /** /play est la page affichée : le canvas est visible et reçoit les gestes. */
  active: boolean;
};

const PlayHostContext = createContext<PlayHostValue | null>(null);

/**
 * Garde la scène 3D de /play en vie tant que le site est ouvert.
 *
 * Monté une fois dans le layout : le canvas n'est créé qu'à la première visite
 * de /play, puis il reste en mémoire — invisible, rendu en pause
 * (`frameloop="never"`), sans écouteurs actifs — quand on navigue ailleurs.
 * Revenir sur /play ne recrée ni le contexte WebGL ni les textures.
 *
 * Fournit aussi `data-play` sur <html>, qui active les curseurs SVG de /play
 * (cf. globals.css) uniquement sur cette partie du site.
 */
export function PlayHostProvider({ children }: { children: ReactNode }) {
  const pathname = stripLocale(usePathname());
  // L'éditeur (/play/edit) a sa propre vue : la scène reste en pause derrière.
  const active =
    (pathname === "/play" || pathname.startsWith("/play/")) && !pathname.startsWith("/play/edit");
  const [data, setData] = useState<{
    artifacts: PlayArtifact[];
    composition: PlayComposition | null;
  } | null>(null);

  const value = useMemo<PlayHostValue>(
    () => ({
      artifacts: data?.artifacts ?? null,
      composition: data?.composition ?? null,
      // La première liste (et sa composition) suffit : la remplacer reconstruirait toute la scène.
      setArtifacts: (artifacts, composition) =>
        setData((prev) => prev ?? { artifacts, composition }),
      active,
    }),
    [data, active],
  );

  useEffect(() => {
    document.documentElement.toggleAttribute("data-play", active);
    return () => document.documentElement.removeAttribute("data-play");
  }, [active]);

  return <PlayHostContext.Provider value={value}>{children}</PlayHostContext.Provider>;
}

/** La scène persistante, à placer dans le layout (sous la navigation, au-dessus des pages). */
export function PlayCanvasHost() {
  const ctx = useContext(PlayHostContext);
  if (!ctx || !ctx.artifacts) return null;
  return <PlayCanvas artifacts={ctx.artifacts} composition={ctx.composition} active={ctx.active} />;
}

/**
 * Rendu par la page /play : transmet les artifacts à l'hôte, qui monte (ou
 * réactive) la scène. La page elle-même n'affiche rien.
 */
export function PlayMount({
  artifacts,
  composition = null,
}: {
  artifacts: PlayArtifact[];
  composition?: PlayComposition | null;
}) {
  const ctx = useContext(PlayHostContext);
  const setArtifacts = ctx?.setArtifacts;
  useEffect(() => {
    setArtifacts?.(artifacts, composition);
  }, [artifacts, composition, setArtifacts]);
  return null;
}
