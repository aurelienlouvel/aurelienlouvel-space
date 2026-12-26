"use client";

import { useEffect } from "react";

/**
 * Anime le <title> de l'onglet façon éditeur de texte (frappe et curseur).
 * Boucle :
 *
 *   product designer
 *   → available for work  (effacé lettre à lettre, puis réécrit)
 *   → product designer
 *
 * Fiabilité : toute l'animation est calculée d'avance en une liste d'images
 * (texte + durée). L'état se résume à un index dans cette liste et à un seul
 * timer, donc aucune lettre ne peut s'accumuler, quoi qu'il arrive :
 * - onglet masqué : timer arrêté, titre remis au repos ; au retour, on repart du début ;
 * - `prefers-reduced-motion` : pas d'animation (suivi en direct) ;
 * - démontage (et double montage du strict mode) : timer, listeners et observer libérés ;
 * - Next.js change le titre (navigation vers une page qui a le sien) : on s'arrête
 *   et on ne l'écrase pas ; on reprend si le titre revient à « … product designer ».
 *
 * Le préfixe est lu dans le <title> rendu côté serveur (metadata de layout.tsx), qui
 * reste statique pour le SEO et les partages.
 */

const ROLE = "product designer";
const CARET = "_";

// Rythme (ms).
const T_BACKSPACE = 70;
const T_TYPE = 120;
const T_JITTER = 60;
const T_BLINK = 500;

type Frame = { text: string; ms: number };

function buildFrames(available: string): Frame[] {
  const frames: Frame[] = [];
  const push = (text: string, ms: number) => frames.push({ text, ms });
  const blink = (text: string, ms: number) => {
    for (let t = 0, on = true; t < ms; t += T_BLINK, on = !on) {
      push(on ? text + CARET : text, Math.min(T_BLINK, ms - t));
    }
  };
  const erase = (from: string) => {
    for (let n = from.length - 1; n >= 0; n--) push(from.slice(0, n) + CARET, T_BACKSPACE);
  };
  const type = (to: string) => {
    for (let n = 1; n <= to.length; n++) {
      push(to.slice(0, n) + CARET, T_TYPE + Math.round(Math.random() * T_JITTER));
    }
  };

  push(ROLE, 3500); // repos, sans curseur
  blink(ROLE, 1000);
  erase(ROLE);
  push(CARET, 400);
  type(available);
  blink(available, 3000);
  erase(available);
  push(CARET, 400);
  type(ROLE);
  blink(ROLE, 1000);
  return frames;
}

export function AnimatedTitle({ available }: { available: string }) {
  useEffect(() => {
    const frames = buildFrames(available);
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

    let prefix: string | null = null; // null : le titre n'est pas le nôtre, on n'y touche pas
    let lastWritten: string | null = null;
    let index = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const write = (text: string) => {
      lastWritten = prefix + text;
      if (document.title !== lastWritten) document.title = lastWritten;
    };

    const stop = () => {
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
    };

    const rest = () => {
      stop();
      if (prefix !== null) write(ROLE);
    };

    const tick = () => {
      index = (index + 1) % frames.length;
      write(frames[index].text);
      timer = setTimeout(tick, frames[index].ms);
    };

    const start = () => {
      rest();
      if (prefix === null || document.hidden || motion.matches) return;
      index = 0;
      write(frames[0].text);
      timer = setTimeout(tick, frames[0].ms);
    };

    // Relit le titre courant (rendu serveur, ou posé par Next à la navigation).
    const sync = () => {
      const title = document.title;
      if (title === lastWritten) return;
      stop();
      prefix = title.endsWith(ROLE) ? title.slice(0, -ROLE.length) : null;
      lastWritten = title;
      start();
    };

    const onVisibility = () => (document.hidden ? rest() : start());
    const onMotion = () => start();
    const observer = new MutationObserver(sync);

    sync();
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    document.addEventListener("visibilitychange", onVisibility);
    motion.addEventListener("change", onMotion);

    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      motion.removeEventListener("change", onMotion);
      rest();
    };
  }, [available]);

  return null;
}
