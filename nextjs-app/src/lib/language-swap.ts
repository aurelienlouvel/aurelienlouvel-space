import { DA_RADIUS, daHash } from "@/lib/da";
import { LANGUAGE_SWAP_KEY, SWAP_BLEED, SWAP_PITCH, type LanguageSwap, type SwapCell } from "@/lib/language-swap-boot";

/**
 * Changement de langue : les pixels du loader de /play recouvrent les textes à
 * l'écran, puis s'effacent sur la même page traduite. Chaque langue a son document
 * (voir `RootShell`), donc l'animation est en deux temps : `swapLanguage` recouvre et
 * navigue, `revealLanguage` reprend de l'autre côté. Entre les deux,
 * `language-swap-boot.ts` tient l'image avant que React ne démarre.
 */

const COVER_MS = 560;
const GROW_MS = 160;
const REVEAL_MS = 740;
/** Durée d'un pixel, en part de l'animation entière : le reste étale la vague. */
const CELL_SHARE = 0.45;
/** Part de la vague qui vient de la rangée : un front en diagonale, comme le loader. */
const SLANT = 0.3;
/** Part de hasard dans le départ d'un pixel : un front organique, pas une ligne. */
const NOISE = 0.35;
/** Part des cases voisines d'un texte qui s'allument aussi : des bords irréguliers. */
const FRINGE = 0.22;
/** Bornes du gris d'un pixel (noir sur blanc), celles du loader un peu élargies. */
const MIN_ALPHA = 0.045;
const MAX_ALPHA = 0.12;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
const cellKey = ([col, row]: SwapCell) => `${col}:${row}`;

function makeCell(col: number, row: number): SwapCell {
  const alpha = MIN_ALPHA + daHash(row * 17.3 + col * 3.1 + 5) * (MAX_ALPHA - MIN_ALPHA);
  return [col, row, Math.round(255 * (1 - alpha))];
}

/** Les cases de la fenêtre que recouvre un texte visible, et quelques voisines. */
function textCells(): SwapCell[] {
  const cells = new Map<string, SwapCell>();
  const add = (col: number, row: number) => cells.set(`${col}:${row}`, makeCell(col, row));
  const { innerWidth: width, innerHeight: height } = window;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const range = document.createRange();

  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (!node.textContent?.trim()) continue;
    if (!node.parentElement?.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
      continue;
    range.selectNodeContents(node);
    for (const rect of range.getClientRects()) {
      // Les textes réservés aux lecteurs d'écran tiennent dans 1 px.
      if (rect.width < 3 || rect.height < 3) continue;
      // La boîte d'une ligne dépasse ses lettres.
      const inset = rect.height * 0.15;
      const left = Math.max(0, rect.left);
      const right = Math.min(width, rect.right);
      const top = Math.max(0, rect.top + inset);
      const bottom = Math.min(height, rect.bottom - inset);
      if (left >= right || top >= bottom) continue;
      for (let row = Math.floor(top / SWAP_PITCH); row * SWAP_PITCH < bottom; row++)
        for (let col = Math.floor(left / SWAP_PITCH); col * SWAP_PITCH < right; col++)
          add(col, row);
    }
  }

  for (const [col, row] of [...cells.values()])
    for (const [dc, dr] of [[-1, 0], [1, 0], [0, -1], [0, 1]])
      if (
        !cells.has(`${col + dc}:${row + dr}`) &&
        daHash((row + dr) * 131 + (col + dc) * 7.3) < FRINGE
      )
        add(col + dc, row + dr);

  return [...cells.values()];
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
      const t = Math.min(1, (performance.now() - start) / ms);
      draw(t);
      if (t < 1) requestAnimationFrame(tick);
      else resolve();
    };
    tick();
  });
}

/** Avancement (0..1, adouci) d'un pixel quand la vague en est à `t`. */
function wave([col, row]: SwapCell, t: number) {
  const across = (col * SWAP_PITCH) / window.innerWidth;
  const down = (row * SWAP_PITCH) / window.innerHeight;
  const front = across * (1 - SLANT) + down * SLANT;
  const noise = daHash(row * 5.7 + col * 2.3 + 9);
  const start = Math.min(1, Math.max(0, front * (1 - NOISE) + noise * NOISE)) * (1 - CELL_SHARE);
  const p = Math.min(1, Math.max(0, (t - start) / CELL_SHARE));
  return p * p * (3 - 2 * p);
}

function drawCells(
  ctx: CanvasRenderingContext2D,
  cells: SwapCell[],
  amount: (cell: SwapCell) => number,
) {
  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  for (const cell of cells) {
    const p = amount(cell);
    if (p <= 0) continue;
    const [col, row, gray] = cell;
    const size = (SWAP_PITCH + SWAP_BLEED) * (0.5 + 0.5 * p);
    const offset = (SWAP_PITCH - size) / 2;
    ctx.globalAlpha = p;
    ctx.fillStyle = `rgb(${gray} ${gray} ${gray})`;
    ctx.beginPath();
    ctx.roundRect(col * SWAP_PITCH + offset, row * SWAP_PITCH + offset, size, size, size * DA_RADIUS);
    ctx.fill();
  }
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

/** Vrai si l'animation peut jouer ; sinon, le lien navigue normalement. */
export function canSwapLanguage(path: string) {
  // /play est une scène 3D, avec son propre loader ; la grille de /work n'a
  // presque pas de texte et rejoue sa propre entrée à chaque chargement.
  return (
    !path.startsWith("/play") &&
    path !== "/work" &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
    "checkVisibility" in Element.prototype &&
    "roundRect" in CanvasRenderingContext2D.prototype
  );
}

/** Recouvre les textes de pixels, puis ouvre `href`, la même page dans l'autre langue. */
export async function swapLanguage(href: string) {
  if (swapping) return;
  swapping = true;

  // La page d'arrivée se charge pendant l'animation.
  const prefetch = document.createElement("link");
  prefetch.rel = "prefetch";
  prefetch.href = href;
  document.head.append(prefetch);

  const { canvas, ctx } = makeCanvas();
  const cells = textCells();
  const root = document.documentElement;
  if (ctx) {
    root.append(canvas);
    await play(COVER_MS, (t) => drawCells(ctx, cells, (cell) => wave(cell, t)));
    root.dataset.languageSwap = "ready";
  }

  // Retour arrière : le navigateur peut rendre cette page telle qu'on l'a quittée.
  window.addEventListener("pageshow", (event) => {
    if (!event.persisted) return;
    canvas.remove();
    delete root.dataset.languageSwap;
    swapping = false;
  }, { once: true });

  const swap: LanguageSwap = { path: href, at: Date.now(), cells, ...readingPlace() };
  try {
    sessionStorage.setItem(LANGUAGE_SWAP_KEY, JSON.stringify(swap));
  } catch {
    // Sans stockage, la page traduite s'ouvre sans la suite de l'animation.
  }
  window.location.assign(href);
}

/** Sur la page traduite : les pixels suivent les nouveaux textes, puis s'effacent. */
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
  await nextFrame();

  const before = (JSON.parse(raw) as LanguageSwap).cells;
  const covered = new Set(before.map(cellKey));
  const cells = [...before, ...textCells().filter((cell) => !covered.has(cellKey(cell)))];

  const { canvas, ctx } = makeCanvas();
  const boot = document.querySelector("canvas.language-swap");
  if (ctx) {
    drawCells(ctx, before, () => 1);
    root.append(canvas);
    boot?.remove();
    await play(GROW_MS, (t) =>
      drawCells(ctx, cells, (cell) => (covered.has(cellKey(cell)) ? 1 : t)),
    );
  }
  delete root.dataset.languageSwap;
  if (ctx) await play(REVEAL_MS, (t) => drawCells(ctx, cells, (cell) => 1 - wave(cell, t)));
  canvas.remove();
  boot?.remove();
}
