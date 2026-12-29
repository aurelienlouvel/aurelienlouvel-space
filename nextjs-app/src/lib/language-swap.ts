import {
  LANGUAGE_SWAP_KEY,
  SHINE_MS,
  drawBars,
  type LanguageSwap,
  type SwapBar,
} from "@/lib/language-swap-boot";

/**
 * Changement de langue : les textes à l'écran redeviennent un skeleton, qu'un reflet
 * traverse le temps du chargement, puis reviennent traduits. Chaque langue a son
 * document (voir `RootShell`), donc l'animation est en deux temps : `swapLanguage` couvre
 * et navigue, `revealLanguage` finit de l'autre côté. Entre les deux,
 * `language-swap-boot.ts` tient l'image avant que React ne démarre.
 *
 * `<html data-language-swap>` : `cover` (les textes s'effacent), `wait` puis `ready` (la page
 * traduite se met en place), `reveal` (React est prêt), `show` (les textes reviennent).
 */

/** Temps minimal du skeleton sur la page quittée. */
const COVER_MS = 600;
/** Durées des fondus : à garder en phase avec `globals.css`. */
const FADE_IN_MS = 180;
const SHOW_MS = 280;
/** Le passage des anciennes lignes aux nouvelles, une fois la page arrivée. */
const MORPH_MS = 240;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

/** Où en est le reflet d'une animation commencée à `at`. */
const shineAt = (at: number) => ((Date.now() - at) % SHINE_MS) / SHINE_MS;

/** Un texte à l'écran, qui s'efface et revient en fondu (`globals.css`). */
const TEXT = "data-swap-text";

function forgetTexts() {
  for (const el of document.querySelectorAll(`[${TEXT}]`)) el.removeAttribute(TEXT);
}

/** Les lignes de texte de `root` visibles dans la fenêtre, une barre chacune. Marque ces textes. */
function textBars(root: Element, except?: Element): SwapBar[] {
  const bars: SwapBar[] = [];
  const { innerWidth, innerHeight } = window;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const range = document.createRange();

  while (walker.nextNode()) {
    const node = walker.currentNode;
    const parent = node.parentElement;
    if (!parent || !node.textContent?.trim() || except?.contains(node)) continue;
    // Le menu de langue et les bulles du logo gardent leurs textes.
    if (parent.closest('[data-slot="popover-content"], [data-swap-keep]')) continue;
    if (!parent.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    range.selectNodeContents(node);
    for (const rect of range.getClientRects()) {
      // Les textes réservés aux lecteurs d'écran tiennent dans 1 px.
      if (rect.width < 3 || rect.height < 3) continue;
      if (rect.right <= 0 || rect.left >= innerWidth || rect.bottom <= 0 || rect.top >= innerHeight)
        continue;
      parent.setAttribute(TEXT, "");
      // La boîte d'une ligne dépasse ses lettres.
      const inset = rect.height * 0.18;
      const y = rect.top + inset;
      const height = rect.height - inset * 2;
      // Un passage en gras ou en lien prolonge la barre de sa ligne.
      const line = bars.find(
        ([bx, by, bw, bh]) =>
          Math.abs(by + bh / 2 - y - height / 2) < height / 2 &&
          rect.left < bx + bw + height * 0.5 &&
          rect.right > bx - height * 0.5,
      );
      if (line) {
        const right = Math.max(line[0] + line[2], rect.right);
        const bottom = Math.max(line[1] + line[3], y + height);
        line[0] = Math.min(line[0], rect.left);
        line[1] = Math.min(line[1], y);
        line[2] = right - line[0];
        line[3] = bottom - line[1];
      } else bars.push([rect.left, y, rect.width, height]);
    }
  }
  return bars;
}

/** Les barres de la page, coupées là où la barre d'action passe devant. */
function visibleBars(): SwapBar[] {
  const front = document.querySelector("[data-action-bar]");
  const over = front?.getBoundingClientRect();
  if (!front || !over) return textBars(document.body);
  const page = textBars(document.body, front).flatMap(([x, y, width, height]): SwapBar[] => {
    if (y + height <= over.top || y >= over.bottom) return [[x, y, width, height]];
    const left = Math.min(x + width, over.left) - x;
    const start = Math.max(x, over.right);
    return [[x, y, left, height] as SwapBar, [start, y, x + width - start, height] as SwapBar].filter(
      ([, , w]) => w > 0,
    );
  });
  // Un titre tronqué continue, caché, au-delà de la barre d'action.
  const own = textBars(front).map(([x, y, width, height]): SwapBar => [
    x,
    y,
    Math.min(width, over.right - 16 - x),
    height,
  ]);
  return [...page, ...own];
}

function makeCanvas() {
  const canvas = document.createElement("canvas");
  const scale = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = window.innerWidth * scale;
  canvas.height = window.innerHeight * scale;
  canvas.setAttribute("aria-hidden", "true");
  canvas.className = "language-swap";
  const ctx = canvas.getContext("2d");
  ctx?.scale(scale, scale);
  return { canvas, ctx };
}

/** Rejoue `draw` à chaque image pendant `ms`, `t` allant de 0 à 1. */
function play(ms: number, draw: (t: number) => void) {
  return new Promise<void>((resolve) => {
    const start = performance.now();
    const tick = () => {
      const t = ms > 0 ? Math.min(1, (performance.now() - start) / ms) : 1;
      draw(t);
      if (t < 1) requestAnimationFrame(tick);
      else resolve();
    };
    tick();
  });
}

/**
 * Où en est la lecture : la section dont le début est le plus près de la ligne de lecture.
 * Son ancre est la même dans chaque langue, la hauteur des textes non.
 */
function readingPlace(): Pick<LanguageSwap, "anchor" | "offset" | "y"> {
  const shell = document.querySelector(".page-shell");
  const y = shell ? shell.scrollTop : window.scrollY;
  if (y === 0) return { y };
  const line = window.innerHeight * 0.3;
  const [nearest] = [...document.querySelectorAll('[id^="section-"]')]
    .map((el) => ({ anchor: el.id, offset: el.getBoundingClientRect().top }))
    .filter(({ offset }) => offset < window.innerHeight)
    .sort((a, b) => Math.abs(a.offset - line) - Math.abs(b.offset - line));
  return { y, ...nearest };
}

let swapping = false;

/**
 * Vrai sur la page traduite tant que l'animation n'est pas finie : elle prend la place de
 * la même page, donc ses éléments sont là d'emblée, sans rejouer leur entrée.
 */
export const isLanguageSwapping = () =>
  document.documentElement.dataset.languageSwap !== undefined;

/** Vrai si l'animation peut jouer ; sinon, le lien navigue normalement. */
export function canSwapLanguage(path: string) {
  // /play est une scène 3D, avec son propre loader.
  return (
    !path.startsWith("/play") &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
    "checkVisibility" in Element.prototype &&
    "roundRect" in CanvasRenderingContext2D.prototype
  );
}

/** Passe les textes en skeleton, puis ouvre `href`, la même page dans l'autre langue. */
export async function swapLanguage(href: string) {
  if (swapping) return;
  swapping = true;

  // La page d'arrivée se charge pendant l'animation.
  const prefetch = document.createElement("link");
  prefetch.rel = "prefetch";
  prefetch.href = href;
  document.head.append(prefetch);

  const { canvas, ctx } = makeCanvas();
  const bars = visibleBars();
  const at = Date.now();
  const root = document.documentElement;
  if (ctx) {
    root.append(canvas);
    root.dataset.languageSwap = "cover";
    // Le reflet passe jusqu'à ce que la page traduite prenne la place.
    const tick = () => {
      if (!canvas.isConnected) return;
      const ms = Date.now() - at;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      drawBars(ctx, bars, shineAt(at), Math.min(1, ms / FADE_IN_MS));
      requestAnimationFrame(tick);
    };
    tick();
    await wait(COVER_MS);
  }

  // Retour arrière : le navigateur peut rendre cette page telle qu'on l'a quittée.
  window.addEventListener("pageshow", (event) => {
    if (!event.persisted) return;
    canvas.remove();
    delete root.dataset.languageSwap;
    forgetTexts();
    swapping = false;
  }, { once: true });

  const swap: LanguageSwap = { path: href, at, bars, ...readingPlace() };
  try {
    sessionStorage.setItem(LANGUAGE_SWAP_KEY, JSON.stringify(swap));
  } catch {
    // Sans stockage, la page traduite s'ouvre sans la suite de l'animation.
  }
  window.location.assign(href);
}

/** Sur la page traduite : le skeleton prend la forme des nouveaux textes, puis s'efface. */
export async function revealLanguage() {
  const root = document.documentElement;
  if (root.dataset.languageSwap === undefined) return;
  while (root.dataset.languageSwap === "wait" || root.dataset.languageFade !== undefined)
    await nextFrame();
  const raw = sessionStorage.getItem(LANGUAGE_SWAP_KEY);
  sessionStorage.removeItem(LANGUAGE_SWAP_KEY);
  // Déjà rendue par le délai de secours du premier script.
  if (!raw || root.dataset.languageSwap === undefined) return;

  // Les textes ne sont à leur place qu'une fois leur police chargée.
  await Promise.race([document.fonts.ready, wait(1500)]);
  root.dataset.languageSwap = "reveal";
  await nextFrame();

  const { bars: before, at } = JSON.parse(raw) as LanguageSwap;
  const bars = visibleBars();
  const { canvas, ctx } = makeCanvas();
  const boot = document.querySelector("canvas.language-swap");
  const draw = (paint: (ctx: CanvasRenderingContext2D) => void) => {
    if (!ctx) return;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    paint(ctx);
  };
  root.append(canvas);
  boot?.remove();
  await play(MORPH_MS, (t) =>
    draw((ctx) => {
      drawBars(ctx, before, shineAt(at), 1 - t);
      drawBars(ctx, bars, shineAt(at), t);
    }),
  );
  // Le premier passage du reflet va jusqu'au bout.
  await play(Math.max(0, at + SHINE_MS - SHOW_MS - Date.now()), () =>
    draw((ctx) => drawBars(ctx, bars, shineAt(at), 1)),
  );
  root.dataset.languageSwap = "show";
  await play(SHOW_MS, (t) => draw((ctx) => drawBars(ctx, bars, shineAt(at), 1 - t)));
  delete root.dataset.languageSwap;
  forgetTexts();
  canvas.remove();
}
