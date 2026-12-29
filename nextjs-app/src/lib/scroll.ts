import type LocomotiveScroll from "locomotive-scroll";

/**
 * Pont vers l'instance LocomotiveScroll/Lenis active.
 *
 * Deux modèles de scroll coexistent :
 * - /work et /work/* scrollent DANS un container fixe (<PageShell>) → `scrollEl`
 *   pointe sur ce container, pour une View Transition propre même scrollé.
 * - /play, /info scrollent sur `window` → `scrollEl` est null.
 *
 * Lenis pilote le scroll : un `scrollTo` natif est écrasé au tick rAF suivant.
 * Pour des sauts FIABLES on agit sur les deux : natif (snapshot VT synchrone) +
 * Lenis (état interne).
 */
let loco: LocomotiveScroll | null = null;
let scrollEl: HTMLElement | null = null; // null = scroll document (window)
/** Toutes les instances vivantes (voir `refreshScrollLimit`). */
const live = new Set<LocomotiveScroll>();

export function registerScroll(
  instance: LocomotiveScroll,
  el: HTMLElement | null,
) {
  loco = instance;
  scrollEl = el;
  live.add(instance);
}

export function unregisterScroll(instance: LocomotiveScroll) {
  live.delete(instance);
  if (loco === instance) {
    loco = null;
    scrollEl = null;
  }
}

function setNativeScroll(y: number) {
  if (scrollEl) scrollEl.scrollTop = y;
  else window.scrollTo(0, y);
}

/** Position de scroll courante du container actif (vérité terrain). */
export function getScrollY(): number {
  return scrollEl ? scrollEl.scrollTop : window.scrollY;
}

/** Saut instantané vers le haut — natif + Lenis. */
export function jumpToTop() {
  setNativeScroll(0);
  loco?.scrollTo(0, { immediate: true, force: true });
}

/** Saut instantané vers `y` — natif + Lenis. */
export function jumpTo(y: number) {
  setNativeScroll(y);
  loco?.scrollTo(y, { immediate: true, force: true });
}

/** Défile en douceur jusqu'à un élément (d'un coup si l'OS réduit les animations). */
export function scrollToElement(el: HTMLElement) {
  const immediate = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  if (loco) loco.scrollTo(el, { immediate, force: true });
  else el.scrollIntoView({ behavior: immediate ? "auto" : "smooth" });
}

/**
 * Recalcule la limite de scroll de Lenis. Il ne la remesure que quand le
 * container ou son contenu change de taille : un élément en position absolue
 * qui dépasse le bas de la page (une entrée dépliée de /info) ne le déclenche
 * pas.
 */
export function refreshScrollLimit() {
  // Toutes les instances : sur /info, celle de `ScrollInit` (window) est
  // enregistrée après celle du `PageShell`, qui est pourtant celle qui scrolle.
  for (const instance of live) instance.lenisInstance?.resize();
}

/** Le premier ancêtre qui défile vraiment, sinon le document. */
function scrollParent(el: HTMLElement): Element {
  for (let node = el.parentElement; node; node = node.parentElement) {
    if (
      node.scrollHeight > node.clientHeight &&
      /auto|scroll/.test(getComputedStyle(node).overflowY)
    )
      return node;
  }
  return document.scrollingElement ?? document.documentElement;
}

/** Le haut de `el` à l'écran, sans l'effet d'un `scale` (centré) au survol. */
function layoutTop(el: HTMLElement) {
  const rect = el.getBoundingClientRect();
  return rect.top - (el.offsetHeight - rect.height) / 2;
}

/**
 * Garde `el` à la même hauteur dans l'écran pendant `ms`, quand du contenu se
 * replie au-dessus (l'ancrage natif est coupé, et absent de certains
 * navigateurs). S'arrête dès que l'utilisateur défile lui-même.
 */
export function holdInPlace(el: HTMLElement, ms: number) {
  const scroller = scrollParent(el);
  const top = layoutTop(el);
  const end = performance.now() + ms;
  const abort = new AbortController();
  for (const type of ["wheel", "touchmove", "keydown"])
    window.addEventListener(type, () => abort.abort(), {
      passive: true,
      signal: abort.signal,
    });
  function tick() {
    if (abort.signal.aborted || !el.isConnected) return;
    const shift = layoutTop(el) - top;
    if (Math.abs(shift) >= 1)
      scroller.scrollBy({ top: shift, behavior: "instant" });
    if (performance.now() < end) requestAnimationFrame(tick);
    else abort.abort();
  }
  requestAnimationFrame(tick);
}

/** Clé sessionStorage de la position de scroll de /work (save au clic card). */
export const WORK_SCROLL_KEY = "work:scrollY";

/**
 * Drapeau « retour vers /work depuis un projet » (posé par le bouton retour).
 * Évite de rejouer l'intro de la grille au retour (sinon snapshot VT vide).
 * Flag module (et non sessionStorage) : toujours `false` au SSR → zéro mismatch.
 */
let workReturn = false;
export function markWorkReturn() {
  workReturn = true;
}
export function peekWorkReturn() {
  return workReturn;
}
export function clearWorkReturn() {
  workReturn = false;
}
