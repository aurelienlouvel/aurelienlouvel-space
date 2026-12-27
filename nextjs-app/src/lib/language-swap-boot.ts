/**
 * Le relais du changement de langue (voir `language-swap.ts`) : deux scripts en ligne
 * dans `RootShell`, joués pendant la lecture du HTML, avant le premier affichage. Ils
 * redessinent le skeleton de la page quittée, masquent les textes et reprennent la
 * lecture au même endroit. `<html data-language-swap>` vaut `wait` jusque-là, puis
 * `ready`. Les fonctions sont envoyées telles quelles au navigateur :
 * elles ne doivent rien utiliser d'extérieur à elles-mêmes.
 */

export const LANGUAGE_SWAP_KEY = "language-swap";

/** Une ligne de texte à l'écran, en px : une barre du skeleton. */
export type SwapBar = [x: number, y: number, width: number, height: number];

export type LanguageSwap = {
  /** Page d'arrivée : ailleurs, l'animation est abandonnée. */
  path: string;
  /** Début du chargement : les deux pages en déduisent le même avancement. */
  at: number;
  bars: SwapBar[];
  y: number;
  /** Section en cours de lecture, et sa place dans la fenêtre. */
  anchor?: string;
  offset?: number;
};

/** Avancement (0..1) après `ms` : vif au départ, il ralentit sans jamais finir seul. */
export function loadingProgress(ms: number) {
  return 0.9 * (1 - Math.exp(-Math.max(0, ms) / 650));
}

/** Les barres du skeleton, remplies de gauche à droite jusqu'à `progress`. */
export function drawBars(
  ctx: CanvasRenderingContext2D,
  bars: SwapBar[],
  progress: number,
  opacity: number,
) {
  // Le bleu, le vert et le rose du site, à tour de rôle.
  const fills = ["rgb(0 166 244 / 0.16)", "rgb(0 188 125 / 0.16)", "rgb(246 51 154 / 0.13)"];
  // Translucide : une barre se voit autant sur un tag ou une carte que sur le blanc.
  bars.forEach(([x, y, width, height], i) => {
    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, Math.min(10, height * 0.3));
    ctx.clip();
    ctx.fillStyle = "rgb(28 25 23 / 0.06)";
    ctx.fillRect(x, y, width, height);
    ctx.fillStyle = fills[i % fills.length];
    ctx.fillRect(x, y, width * progress, height);
    ctx.restore();
  });
}

function cover(key: string, draw: typeof drawBars, progress: typeof loadingProgress) {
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
    root.dataset.languageSwap = "wait";
    root.append(canvas);
    // Jusqu'à ce que `revealLanguage` retire ce canvas.
    const tick = () => {
      if (!canvas.isConnected) return;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      draw(ctx, swap.bars, progress(Date.now() - swap.at), 1);
      requestAnimationFrame(tick);
    };
    tick();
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

/** À placer au début de `<body>`. */
export const coverScript = () =>
  `(${cover.toString()})(${JSON.stringify(LANGUAGE_SWAP_KEY)},${drawBars.toString()},${loadingProgress.toString()})`;

/** À placer à la fin de `<body>`. */
export const restoreScript = () =>
  `(${restore.toString()})(${JSON.stringify(LANGUAGE_SWAP_KEY)})`;
