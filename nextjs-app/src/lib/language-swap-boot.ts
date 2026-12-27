/**
 * Le relais du changement de langue (voir `language-swap.ts`) : deux scripts en ligne
 * dans `RootShell`, joués pendant la lecture du HTML, avant le premier affichage. Ils
 * redessinent les pixels de la page quittée, masquent les textes et reprennent la
 * lecture au même endroit. `<html data-language-swap>` vaut `wait` jusque-là, puis
 * `ready`. Les fonctions sont envoyées telles quelles au navigateur :
 * elles ne doivent rien utiliser d'extérieur à elles-mêmes.
 */

export const LANGUAGE_SWAP_KEY = "language-swap";

/** Dépassement d'un pixel sur ses voisins (px) : leurs coins ronds ne laissent rien voir. */
export const SWAP_BLEED = 2;

/** Pas de la grille des pixels (px). */
export const SWAP_PITCH = 24;

/** Colonne, rangée et niveau de gris (0..255) d'un pixel. */
export type SwapCell = [col: number, row: number, gray: number];

export type LanguageSwap = {
  /** Page d'arrivée : ailleurs, l'animation est abandonnée. */
  path: string;
  at: number;
  cells: SwapCell[];
  y: number;
  /** Section en cours de lecture, et sa place dans la fenêtre. */
  anchor?: string;
  offset?: number;
};

function cover(key: string, pitch: number, bleed: number, radius: number) {
  try {
    const swap = JSON.parse(sessionStorage.getItem(key) ?? "null") as LanguageSwap | null;
    if (!swap) return;
    if (swap.path !== location.pathname || Date.now() - swap.at > 15000) {
      sessionStorage.removeItem(key);
      return;
    }
    const root = document.documentElement;
    const canvas = document.createElement("canvas");
    const scale = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = window.innerWidth * scale;
    canvas.height = window.innerHeight * scale;
    canvas.setAttribute("aria-hidden", "true");
    canvas.className = "language-swap";
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(scale, scale);
    for (const [col, row, gray] of swap.cells) {
      ctx.fillStyle = `rgb(${gray} ${gray} ${gray})`;
      ctx.beginPath();
      const size = pitch + bleed;
      ctx.roundRect(col * pitch - bleed / 2, row * pitch - bleed / 2, size, size, size * radius);
      ctx.fill();
    }
    root.dataset.languageSwap = "wait";
    root.append(canvas);
    // Le fondu entre les deux documents (`globals.css`), que `revealLanguage` attend.
    window.addEventListener("pagereveal", (event) => {
      const { viewTransition } = event as Event & { viewTransition?: ViewTransition | null };
      if (!viewTransition) return;
      root.dataset.languageFade = "";
      const end = () => delete root.dataset.languageFade;
      viewTransition.finished.then(end, end);
    });
    // Si la page ne démarre pas, les textes reviennent quand même.
    setTimeout(() => {
      delete root.dataset.languageSwap;
      canvas.remove();
    }, 6000);
  } catch {}
}

function restore(key: string) {
  const root = document.documentElement;
  if (root.dataset.languageSwap === undefined) return;
  const start = Date.now();
  const place = () => {
    // Le contenu arrive dans le HTML après son squelette (`loading.tsx`), qu'il remplace.
    if (document.querySelector("[data-loading]") && Date.now() - start < 1500) {
      setTimeout(place, 8);
      return;
    }
    try {
      const swap = JSON.parse(sessionStorage.getItem(key) ?? "null") as LanguageSwap | null;
      const scroller = document.querySelector(".page-shell") ?? document.scrollingElement;
      if (swap && scroller) {
        const section = swap.anchor ? document.getElementById(swap.anchor) : null;
        scroller.scrollTop = section
          ? scroller.scrollTop + section.getBoundingClientRect().top - (swap.offset ?? 0)
          : swap.y;
      }
    } catch {}
    if (root.dataset.languageSwap !== undefined) root.dataset.languageSwap = "ready";
  };
  place();
}

/** `radius` : `DA_RADIUS`. À placer au début de `<body>`. */
export const coverScript = (radius: number) =>
  `(${cover.toString()})(${JSON.stringify(LANGUAGE_SWAP_KEY)},${SWAP_PITCH},${SWAP_BLEED},${radius})`;

/** À placer à la fin de `<body>`. */
export const restoreScript = () =>
  `(${restore.toString()})(${JSON.stringify(LANGUAGE_SWAP_KEY)})`;
