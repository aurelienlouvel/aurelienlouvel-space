/**
 * Le moteur de /play : un plan infini de PNG posés dans `/play/edit`, sans WebGL.
 *
 * React rend une fois les éléments (un `<button>` par exemplaire) ; ce moteur les
 * place, puis ne fait plus bouger qu'un seul `transform`, celui du plan, à chaque
 * image. Il tient aussi le survol, le clic et le zoom sur un PNG.
 * Aucun état React par image.
 *
 * Repère : comme en CSS (y vers le BAS, rotation en degrés, sens horaire). Une unité
 * du plan = un pixel à zoom 1.
 */

import { isSolid, type AlphaMap } from "./alpha-map";
import { anchorShift, cameraScreenSpeed, dezoomForSpeed, stepDezoom } from "./camera-dezoom";
import { dampTowards } from "./damp";
import { HoverWave } from "./hover-wave";
import { focusFrame } from "./play-frame";
import {
  cardPresence,
  PAGE_PRESENCE_DEFAULTS,
  spreadPresence,
  stepPresence,
  surfaceOpacity,
  type PagePresenceState,
} from "./page-presence";
import type { PlayCompositionDots } from "./play-composition";
import { daHash } from "@/lib/da";

/** Tous les réglages de sensation au même endroit. */
export const PLAY_TUNING = {
  camera: {
    /** Zoom du plan au repos : c'est lui qui donne la taille des PNG à l'écran. */
    zoom: 0.42,
    /** Le même sur téléphone (écran de moins de 768 px) : plus reculé, pour voir plusieurs PNG. */
    zoomPhone: 0.3,
    /** Raideur du suivi (par seconde) : plus haut = le plan colle au geste. */
    follow: 8,
    /** Freinage de l'inertie après un lancer (par seconde). */
    friction: 6,
    /** Dézoom maximal en mouvement rapide, et la vitesse (px/s) qui le donne. */
    dezoom: 0.16,
    dezoomRef: 5000,
    dezoomAttack: 200,
  },
  hover: {
    /** Grossissement au survol, et sa vitesse (par seconde), sans rebond. */
    scale: 0.045,
    speed: 10,
  },
  focus: {
    /** Ressort du zoom à l'ouverture (léger rebond), puis à la fermeture (plus sec). */
    openFrequency: 9.5,
    openDamping: 0.74,
    closeFrequency: 12,
    closeDamping: 0.95,
    /** Avancement du zoom auquel le panneau entre. */
    revealAt: 0.62,
    /** Flottement du PNG ouvert (px) et sa période (s). */
    float: 2,
    floatPeriod: 7,
    /** Élastique quand on tire sur le PNG ouvert : part du geste suivie, puis ressort du retour. */
    pull: 0.55,
    pullFrequency: 15,
    pullDamping: 0.32,
  },
  /** Raideur (par seconde) des curseurs des autres, entre deux positions reçues. */
  cursorFollow: 16,
  /** Déplacement en px avant qu'un clic devienne un glisser. */
  dragThreshold: 6,
} as const;

export type PlayPoint = {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Degrés, sens horaire. */
  rot: number;
  artifactIndex: number;
};

type Spring = { x: number; v: number };

type Sticker = {
  key: string;
  point: PlayPoint;
  /** Place dans la période (copies comprises), avant répétition. */
  baseX: number;
  baseY: number;
  /** Place courante dans le plan : la répétition la plus proche de la caméra. */
  x: number;
  y: number;
  el: HTMLElement;
  videos: HTMLVideoElement[];
  playing: boolean;
  alpha: AlphaMap | null;
  /** Avancement du survol (0..1). */
  hover: number;
  transform: string;
  opacity: string;
};

/** Ce que les visiteurs ajoutent au plan (sticker, commentaire) : se répète avec la tuile, sans survol ni zoom. */
type Mark = { el: HTMLElement; baseX: number; baseY: number; x: number; y: number; transform: string };

/** Le curseur d'un autre visiteur, qui rejoint sa dernière position connue. */
type Cursor = { el: HTMLElement; x: number; y: number; toX: number; toY: number; seen: boolean };

type Focus = {
  sticker: Sticker;
  /** 1 = ouvert, 0 = retour au plan. */
  target: 0 | 1;
  /** Avancement du zoom (peut dépasser 1 un instant : le rebond). */
  p: Spring;
  revealed: boolean;
  pullX: Spring;
  pullY: Spring;
  since: number;
};

export type PlayEngineRefs = {
  surface: HTMLElement;
  world: HTMLElement;
};

export type PlayEngineEvents = {
  onOpen: (artifactIndex: number, key: string) => void;
  /** Le PNG est presque en place : le panneau peut entrer. */
  onReveal: () => void;
  onClose: () => void;
  /** Un outil est choisi : ce clic pose quelque chose ici (unités du plan), au lieu d'ouvrir un PNG. */
  onPlace: (at: { x: number; y: number }) => void;
  /** La sortie de page est jouée : la surface peut disparaître. */
  onHidden: () => void;
};

const TAU = Math.PI * 2;
/** Vitesse d'un lancer mesurée sur les dernières millisecondes du geste. */
const VELOCITY_WINDOW_MS = 80;
const ARROW_STEP = 240;
const DOT_RGB = "0 0 0";
/** Zoom auquel l'écart des points réglé dans l'éditeur vaut à l'écran, quel que soit celui du plan. */
const DOTS_ZOOM = 0.8;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const mod = (v: number, m: number) => ((v % m) + m) % m;

/** Ramène un point du plan dans la tuile qui se répète : la même place pour tous les visiteurs. */
export function wrapToTile(at: { x: number; y: number }, tile: { w: number; h: number }) {
  return { x: mod(at.x, tile.w), y: mod(at.y, tile.h) };
}

/** Un pas de ressort amorti, découpé pour rester stable à toute fréquence d'affichage. */
function springStep(s: Spring, target: number, frequency: number, damping: number, dt: number) {
  for (let left = dt; left > 1e-6; left -= 1 / 240) {
    const h = Math.min(1 / 240, left);
    s.v += (frequency * frequency * (target - s.x) - 2 * damping * frequency * s.v) * h;
    s.x += s.v * h;
  }
}

/** Combien d'exemplaires de la tuile il faut sur un axe pour couvrir l'écran sans trou. */
export function copiesFor(viewport: number, tile: number, largest: number): number {
  const minZoom = PLAY_TUNING.camera.zoomPhone * (1 - PLAY_TUNING.camera.dezoom);
  return Math.max(1, Math.ceil((viewport / minZoom + largest) / tile));
}

export class PlayEngine {
  private refs: PlayEngineRefs;
  private events: PlayEngineEvents;
  private stickers: Sticker[] = [];
  private tileW = 1;
  private tileH = 1;
  private marks: Mark[] = [];
  private cursors = new Map<string, Cursor>();
  /** Un clic pose quelque chose (cf. `onPlace`). */
  private placing = false;
  private nx = 1;
  private ny = 1;
  private dots: PlayCompositionDots;

  private vw = 1;
  private vh = 1;
  /** Zoom de repos pour cette taille d'écran. */
  private zoom: number = PLAY_TUNING.camera.zoom;
  private cam = { x: 0, y: 0 };
  private target = { x: 0, y: 0 };
  private velocity = { x: 0, y: 0 };
  private dezoom = 0;
  /** Zoom du plan au repos (dézoom compris) : celui d'où part et où revient le zoom. */
  private restZoom: number = PLAY_TUNING.camera.zoom;
  /** Vue réellement affichée. */
  private view = { x: 0, y: 0, zoom: PLAY_TUNING.camera.zoom as number };

  private focus: Focus | null = null;
  /** Taille du visuel montré à la place du principal (galerie du panneau), en unités du plan. */
  private slide: { w: number; h: number } | null = null;
  private hovered: Sticker | null = null;
  private pointer = { x: 0, y: 0, inside: false };
  private drag: {
    id: number;
    x0: number;
    y0: number;
    x: number;
    y: number;
    moved: boolean;
    sticker: Sticker | null;
    trail: { x: number; y: number; t: number }[];
  } | null = null;

  private page: PagePresenceState = { presence: 0, target: 0 };
  private active = false;
  private ready = false;
  private running = false;
  private raf = 0;
  private last = 0;
  private reduced: MediaQueryList;
  private cleanup: (() => void)[] = [];
  private written = new WeakMap<Element, Record<string, string>>();
  private moving = false;
  private wave = new HoverWave();

  constructor(
    refs: PlayEngineRefs,
    dots: PlayCompositionDots,
    events: PlayEngineEvents,
    start: { x: number; y: number },
  ) {
    this.refs = refs;
    this.dots = dots;
    this.events = events;
    this.cam = { ...start };
    this.target = { ...start };
    this.reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    this.measure();
    this.restZoom = this.zoom;
    this.pointer = { x: this.vw / 2, y: this.vh / 2, inside: false };
    this.listen();
  }

  // ── Entrées ───────────────────────────────────────────────────────────────

  /** À rappeler quand les éléments rendus changent (nombre de copies). */
  setStickers(
    list: { key: string; el: HTMLElement; point: PlayPoint; copyX: number; copyY: number }[],
    tile: { w: number; h: number; nx: number; ny: number },
  ) {
    const before = new Map(this.stickers.map((s) => [s.key, s]));
    this.tileW = tile.w;
    this.tileH = tile.h;
    this.nx = tile.nx;
    this.ny = tile.ny;
    this.stickers = list.map(({ key, el, point, copyX, copyY }) => {
      const old = before.get(key);
      const sticker: Sticker = old ?? {
        key,
        point,
        baseX: 0,
        baseY: 0,
        x: 0,
        y: 0,
        el,
        videos: [],
        playing: false,
        alpha: null,
        hover: 0,
        transform: "",
        opacity: "",
      };
      if (sticker.el !== el) {
        sticker.el = el;
        sticker.transform = "";
        sticker.opacity = "";
        sticker.playing = false;
      }
      sticker.point = point;
      sticker.videos = [...el.querySelectorAll("video")];
      sticker.baseX = point.x + copyX * tile.w;
      sticker.baseY = point.y + copyY * tile.h;
      return sticker;
    });
    if (this.hovered && !this.stickers.includes(this.hovered)) this.hovered = null;
    if (this.focus && !this.stickers.includes(this.focus.sticker)) this.endFocus();
  }

  setAlpha(byArtifact: (AlphaMap | null)[]) {
    for (const s of this.stickers) s.alpha = byArtifact[s.point.artifactIndex] ?? null;
  }

  setSlide(slide: { w: number; h: number } | null) {
    this.slide = slide;
  }

  setPlacing(placing: boolean) {
    this.placing = placing;
  }

  /** Les stickers et commentaires des visiteurs, un élément par exemplaire de la tuile. */
  setMarks(list: { el: HTMLElement; x: number; y: number; copyX: number; copyY: number }[]) {
    const before = new Map(this.marks.map((m) => [m.el, m]));
    this.marks = list.map(({ el, x, y, copyX, copyY }) => ({
      el,
      baseX: x + copyX * this.tileW,
      baseY: y + copyY * this.tileH,
      x: 0,
      y: 0,
      transform: before.get(el)?.transform ?? "",
    }));
    this.placeMarks();
  }

  setCursors(list: { id: string; el: HTMLElement }[]) {
    const before = this.cursors;
    this.cursors = new Map(
      list.map(({ id, el }) => [id, { ...(before.get(id) ?? { x: 0, y: 0, toX: 0, toY: 0, seen: false }), el }]),
    );
  }

  /** Position reçue d'un autre visiteur, ou `null` s'il a quitté le plan. */
  moveCursor(id: string, at: { x: number; y: number } | null) {
    const c = this.cursors.get(id);
    if (!c) return;
    if (!at) {
      c.seen = false;
      return;
    }
    // La même place existe dans chaque tuile. Un curseur déjà là va au plus court ; un nouveau
    // arrive dans la tuile qu'on regarde.
    const from = c.seen ? c : this.view;
    c.toX = at.x + this.tileW * Math.round((from.x - at.x) / this.tileW);
    c.toY = at.y + this.tileH * Math.round((from.y - at.y) / this.tileH);
    if (!c.seen || this.reduced.matches) {
      c.x = c.toX;
      c.y = c.toY;
      c.seen = true;
    }
  }

  /** La place du pointeur dans la tuile, ou `null` s'il n'est pas sur le plan. */
  pointerOnTile(): { x: number; y: number } | null {
    if (!this.pointer.inside || this.focus) return null;
    return wrapToTile(this.toWorld(this.pointer.x, this.pointer.y), { w: this.tileW, h: this.tileH });
  }

  private toWorld(px: number, py: number) {
    return {
      x: this.view.x + (px - this.vw / 2) / this.view.zoom,
      y: this.view.y + (py - this.vh / 2) / this.view.zoom,
    };
  }

  /** /play est la page affichée, et ses images sont chargées. */
  setPage(active: boolean, ready: boolean) {
    this.active = active;
    this.ready = ready;
    if (active) {
      if (!this.running) {
        this.running = true;
        this.last = performance.now();
        this.raf = requestAnimationFrame(this.frame);
      }
    } else {
      this.drag = null;
      this.pointer.inside = false;
      if (this.focus) this.close();
    }
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.running = false;
    for (const off of this.cleanup) off();
    this.wave.destroy();
  }

  open(sticker: Sticker) {
    if (!this.active || !this.ready || this.focus) return;
    const zero = () => ({ x: 0, v: 0 });
    this.velocity = { x: 0, y: 0 };
    this.target = { ...this.cam };
    this.hovered = null;
    this.focus = {
      sticker,
      target: 1,
      p: zero(),
      revealed: false,
      pullX: zero(),
      pullY: zero(),
      since: performance.now(),
    };
    sticker.el.dataset.focused = "";
    this.refs.surface.dataset.open = "";
    this.sharpen(sticker);
    this.events.onOpen(sticker.point.artifactIndex, sticker.key);
  }

  /** Ouvre l'exemplaire rendu par cet élément (clavier, lecteur d'écran). */
  openElement(el: HTMLElement) {
    const s = this.stickers.find((it) => it.el === el);
    if (s) this.open(s);
  }

  /** Amène un exemplaire au centre (focus au clavier). */
  revealElement(el: HTMLElement) {
    const s = this.stickers.find((it) => it.el === el) ?? this.marks.find((it) => it.el === el);
    if (!s || this.focus) return;
    this.velocity = { x: 0, y: 0 };
    this.target = { x: s.x, y: s.y };
  }

  close() {
    const f = this.focus;
    if (!f || f.target === 0) return;
    f.target = 0;
    delete this.refs.surface.dataset.open;
    this.events.onClose();
  }

  private endFocus() {
    const f = this.focus;
    if (!f) return;
    delete f.sticker.el.dataset.focused;
    delete this.refs.surface.dataset.open;
    const wasOpen = f.target === 1;
    this.focus = null;
    if (wasOpen) this.events.onClose();
  }

  // ── Gestes ────────────────────────────────────────────────────────────────

  private listen() {
    const { surface } = this.refs;
    const on = <T extends Event>(
      target: EventTarget,
      type: string,
      fn: (e: T) => void,
      options?: AddEventListenerOptions,
    ) => {
      target.addEventListener(type, fn as EventListener, options);
      this.cleanup.push(() => target.removeEventListener(type, fn as EventListener, options));
    };

    on(window, "resize", () => this.measure());
    on<PointerEvent>(surface, "pointerdown", this.onDown);
    on<PointerEvent>(window, "pointermove", this.onMove);
    on<PointerEvent>(window, "pointerup", this.onUp);
    on<PointerEvent>(window, "pointercancel", this.onCancel);
    on(document, "pointerleave", () => (this.pointer.inside = false));
    on(window, "blur", () => (this.pointer.inside = false));
    on<WheelEvent>(window, "wheel", this.onWheel, { passive: false });
    on<KeyboardEvent>(window, "keydown", this.onKey);
  }

  private inPanel(e: Event) {
    return e.target instanceof Element && Boolean(e.target.closest("[data-play-panel]"));
  }

  /** Un élément du plan qui gère lui-même ses clics (commentaire, sticker à soi). */
  private inMark(e: Event) {
    return e.target instanceof Element && Boolean(e.target.closest("[data-play-mark]"));
  }

  private onDown = (e: PointerEvent) => {
    if (!this.active || this.drag || this.inPanel(e) || this.inMark(e)) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    this.pointer.x = e.clientX;
    this.pointer.y = e.clientY;
    this.velocity = { x: 0, y: 0 };
    const sticker = this.pick(e.clientX, e.clientY);
    this.drag = {
      id: e.pointerId,
      x0: e.clientX,
      y0: e.clientY,
      x: e.clientX,
      y: e.clientY,
      moved: false,
      sticker,
      trail: [{ x: e.clientX, y: e.clientY, t: performance.now() }],
    };
  };

  private onMove = (e: PointerEvent) => {
    if (!this.active) return;
    if (e.pointerType === "mouse") {
      this.pointer.x = e.clientX;
      this.pointer.y = e.clientY;
      this.pointer.inside =
        e.target instanceof Node && this.refs.surface.contains(e.target) && !this.inPanel(e) && !this.inMark(e);
    }
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    if (!d.moved) {
      if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < PLAY_TUNING.dragThreshold) return;
      d.moved = true;
    }
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    d.x = e.clientX;
    d.y = e.clientY;
    const now = performance.now();
    d.trail.push({ x: d.x, y: d.y, t: now });
    while (d.trail.length > 1 && now - d.trail[0].t > VELOCITY_WINDOW_MS) d.trail.shift();
    if (this.focus) return; // La traction du PNG ouvert se lit dans `stepFocus`.
    this.target.x -= dx / this.view.zoom;
    this.target.y -= dy / this.view.zoom;
  };

  private onUp = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    this.drag = null;
    if (!this.active) return;
    if (!d.moved) {
      // PNG ouvert : un clic à côté (ni sur lui, ni sur le panneau) ramène à la vue d'avant.
      if (this.focus) {
        if (!d.sticker) this.close();
      } else if (this.placing && this.ready) {
        this.events.onPlace(this.toWorld(e.clientX, e.clientY));
      } else if (d.sticker && this.pick(e.clientX, e.clientY) === d.sticker) {
        this.open(d.sticker);
      }
      return;
    }
    if (this.focus) return;
    const first = d.trail[0];
    const lastPoint = d.trail[d.trail.length - 1];
    const span = lastPoint.t - first.t;
    if (span > 5 && performance.now() - lastPoint.t < VELOCITY_WINDOW_MS) {
      this.velocity.x = (-(lastPoint.x - first.x) / span) * 1000;
      this.velocity.y = (-(lastPoint.y - first.y) / span) * 1000;
    }
  };

  private onCancel = (e: PointerEvent) => {
    if (this.drag?.id === e.pointerId) this.drag = null;
  };

  private onWheel = (e: WheelEvent) => {
    if (!this.active) return;
    // Seule la feuille basse (mobile) défile ; le side panel tient toujours en entier.
    if (this.inPanel(e) && !e.ctrlKey && !focusFrame(this.vw, this.vh).wide) return;
    e.preventDefault();
    // Pas de zoom à la main (pincement du trackpad, Cmd + molette), ni de pan sur un PNG ouvert.
    if (e.ctrlKey || e.metaKey || this.focus) return;
    const unit = e.deltaMode === 1 ? 16 : 1;
    this.velocity = { x: 0, y: 0 };
    this.target.x += (e.deltaX * unit) / this.view.zoom;
    this.target.y += (e.deltaY * unit) / this.view.zoom;
  };

  private onKey = (e: KeyboardEvent) => {
    if (!this.active) return;
    // On écrit son pseudo ou un commentaire : les flèches sont au texte.
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.key === "Escape" && this.focus) {
      e.preventDefault();
      this.close();
      return;
    }
    if (this.focus || e.metaKey || e.ctrlKey || e.altKey) return;
    const step: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    const dir = step[e.key];
    if (!dir) return;
    e.preventDefault();
    this.velocity = { x: 0, y: 0 };
    this.target.x += (dir[0] * ARROW_STEP) / this.view.zoom;
    this.target.y += (dir[1] * ARROW_STEP) / this.view.zoom;
  };

  /** Le PNG sous ce point de l'écran, d'après sa découpe : le vide autour du dessin ne compte pas. */
  private pick(px: number, py: number): Sticker | null {
    const f = this.focus;
    const { x: wx, y: wy } = this.toWorld(px, py);
    const list = f ? [f.sticker] : this.stickers;
    for (let i = list.length - 1; i >= 0; i--) {
      const s = list[i];
      const { w, h } = (f && this.slide) || s.point;
      let dx = wx - s.x;
      let dy = wy - s.y;
      let rot = s.point.rot;
      if (f) {
        dx -= f.pullX.x / this.view.zoom;
        dy -= f.pullY.x / this.view.zoom;
        rot *= 1 - f.p.x;
      }
      if (Math.hypot(dx, dy) > Math.hypot(w, h) / 2) continue;
      const a = (-rot * Math.PI) / 180;
      const u = (dx * Math.cos(a) - dy * Math.sin(a)) / w + 0.5;
      const v = (dx * Math.sin(a) + dy * Math.cos(a)) / h + 0.5;
      if (f && this.slide) {
        if (u >= 0 && u <= 1 && v >= 0 && v <= 1) return s;
      } else if (isSolid(s.alpha, u, v)) return s;
    }
    return null;
  }

  // ── Boucle ────────────────────────────────────────────────────────────────

  private measure() {
    this.vw = Math.max(1, window.innerWidth);
    this.vh = Math.max(1, window.innerHeight);
    this.zoom = this.vw < 768 ? PLAY_TUNING.camera.zoomPhone : PLAY_TUNING.camera.zoom;
    // Les commentaires se lisent à leur taille réelle, quel que soit le zoom de repos.
    this.refs.world.style.setProperty("--play-unzoom", String(1 / this.zoom));
  }

  private frame = (now: number) => {
    if (!this.running) return;
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;

    this.page.target = this.active && this.ready ? 1 : 0;
    stepPresence(this.page, PAGE_PRESENCE_DEFAULTS, dt, this.reduced.matches);
    const surfaceAlpha = surfaceOpacity(this.page.presence, this.active);
    this.write(this.refs.surface, "opacity", surfaceAlpha >= 0.999 ? "" : surfaceAlpha.toFixed(3));

    if (this.focus) this.stepFocus(this.focus, dt, now);
    else this.stepPan(dt);

    this.stepHover(dt);
    this.wave.step(dt);
    this.placeStickers();
    this.placeMarks();
    this.placeCursors(dt);
    this.placeWorld();

    if (!this.active && this.page.presence <= 0) {
      this.endFocus();
      this.running = false;
      for (const s of this.stickers) this.playVideo(s, false);
      this.events.onHidden();
      return;
    }
    this.raf = requestAnimationFrame(this.frame);
  };

  /** Repos : inertie, suivi amorti, dézoom en mouvement (cf. `camera-dezoom.ts`). */
  private stepPan(dt: number) {
    const t = PLAY_TUNING.camera;
    if (this.velocity.x !== 0 || this.velocity.y !== 0) {
      this.target.x += (this.velocity.x * dt) / this.zoom;
      this.target.y += (this.velocity.y * dt) / this.zoom;
      const decay = Math.exp(-t.friction * dt);
      this.velocity.x *= decay;
      this.velocity.y *= decay;
      if (Math.hypot(this.velocity.x, this.velocity.y) < 1) this.velocity = { x: 0, y: 0 };
    }
    const lag = Math.hypot(this.target.x - this.cam.x, this.target.y - this.cam.y);
    const speed = cameraScreenSpeed(lag, this.restZoom, t.follow);
    this.dezoom = this.reduced.matches
      ? 0
      : stepDezoom(this.dezoom, dezoomForSpeed(speed, t.dezoom, t.dezoomRef), t.dezoomAttack, dt);
    const zoom = this.zoom * (1 - this.dezoom);
    if (Math.abs(zoom - this.restZoom) > 1e-6) {
      const shift = anchorShift(
        this.pointer.x - this.vw / 2,
        this.pointer.y - this.vh / 2,
        this.restZoom,
        zoom,
      );
      this.cam.x += shift.x;
      this.cam.y += shift.y;
      this.target.x += shift.x;
      this.target.y += shift.y;
      this.restZoom = zoom;
    }
    this.cam.x = dampTowards(this.cam.x, this.target.x, t.follow, dt);
    this.cam.y = dampTowards(this.cam.y, this.target.y, t.follow, dt);
    this.moving = lag * this.restZoom > 0.1;
    this.view = { x: this.cam.x, y: this.cam.y, zoom: this.restZoom };
  }

  /**
   * PNG ouvert : à l'écran il va en ligne droite de sa place dans le plan à sa place
   * à gauche, pendant que le zoom grandit. Tout dépend d'un seul ressort (`p`), donc
   * fermer en pleine ouverture repart de l'état courant, sans saut, et ramène
   * exactement à la vue d'avant.
   */
  private stepFocus(f: Focus, dt: number, now: number) {
    const t = PLAY_TUNING.focus;
    const opening = f.target === 1;
    if (this.reduced.matches) {
      f.p = { x: f.target, v: 0 };
    } else {
      springStep(
        f.p,
        f.target,
        opening ? t.openFrequency : t.closeFrequency,
        opening ? t.openDamping : t.closeDamping,
        dt,
      );
    }
    this.restZoom = dampTowards(this.restZoom, this.zoom, 8, dt);
    this.moving = false;

    if (opening && !f.revealed && f.p.x >= t.revealAt) {
      f.revealed = true;
      this.events.onReveal();
    }
    if (!opening && f.p.x < 0.002 && Math.abs(f.p.v) < 0.05) {
      this.view = { x: this.cam.x, y: this.cam.y, zoom: this.restZoom };
      this.endFocus();
      return;
    }

    const p = f.p.x;
    const s = f.sticker;
    const { w, h } = s.point;
    const box = focusFrame(this.vw, this.vh).media;
    const zoomTo = Math.min(box.w / w, box.h / h);
    const zoom = Math.exp(lerp(Math.log(this.restZoom), Math.log(zoomTo), p));
    const fromX = (s.x - this.cam.x) * this.restZoom + this.vw / 2;
    const fromY = (s.y - this.cam.y) * this.restZoom + this.vh / 2;
    const atX = lerp(fromX, box.x + box.w / 2, p);
    const atY = lerp(fromY, box.y + box.h / 2, p);
    this.view = {
      x: s.x - (atX - this.vw / 2) / zoom,
      y: s.y - (atY - this.vh / 2) / zoom,
      zoom,
    };

    // Le PNG ouvert flotte un peu, et se laisse tirer comme au bout d'un élastique.
    const time = (now - f.since) / 1000;
    const ease = Math.min(1, Math.max(0, p)) * (this.reduced.matches ? 0 : 1);
    const floatY = Math.sin((time / t.floatPeriod) * TAU) * t.float * ease;
    const held = opening && this.drag?.moved && this.drag.sticker === s ? this.drag : null;
    if (held) {
      const reach = 1 / (1 + Math.hypot(held.x - held.x0, held.y - held.y0) / 700);
      springStep(f.pullX, (held.x - held.x0) * t.pull * reach, 34, 0.9, dt);
      springStep(f.pullY, (held.y - held.y0) * t.pull * reach + floatY, 34, 0.9, dt);
    } else {
      springStep(f.pullX, 0, t.pullFrequency, t.pullDamping, dt);
      springStep(f.pullY, floatY, t.pullFrequency, t.pullDamping, dt);
    }
  }

  private stepHover(dt: number) {
    const t = PLAY_TUNING.hover;
    const f = this.focus;
    const dragging = this.drag?.moved ?? false;
    // Visuel ouvert : plus de survol ni de vague (demandé par oré).
    // Le plan peut bouger sous un pointeur immobile : le survol se relit à chaque image.
    let next: Sticker | null = null;
    if (this.ready && this.active && this.pointer.inside && !dragging && !f && !this.placing) {
      next = this.pick(this.pointer.x, this.pointer.y);
    }
    if (next !== this.hovered) {
      if (this.hovered) delete this.hovered.el.dataset.hovered;
      this.hovered = next;
      if (next) {
        next.el.dataset.hovered = "";
        this.shine(next);
      }
    }

    for (const s of this.stickers) {
      const goal = s === next && !f ? 1 : 0;
      if (s.hover === goal) continue;
      s.hover = this.reduced.matches ? goal : dampTowards(s.hover, goal, t.speed, dt);
      if (Math.abs(s.hover - goal) < 0.001) s.hover = goal;
    }
  }

  // ── Écritures dans le DOM ─────────────────────────────────────────────────

  /** N'écrit un style que quand il change. */
  private write(el: HTMLElement | SVGElement, name: string, value: string) {
    let seen = this.written.get(el);
    if (!seen) this.written.set(el, (seen = {}));
    if (seen[name] === value) return;
    seen[name] = value;
    el.style.setProperty(name, value);
  }

  private placeStickers() {
    const periodX = this.nx * this.tileW;
    const periodY = this.ny * this.tileH;
    const f = this.focus;
    const presence = this.page.presence;
    const corner = Math.hypot(this.vw, this.vh) / 2;

    this.stickers.forEach((s, i) => {
      // Répétition infinie : l'exemplaire le plus proche de la vue. Figée pendant un zoom.
      if (!f) {
        s.x = s.baseX + periodX * Math.round((this.cam.x - s.baseX) / periodX);
        s.y = s.baseY + periodY * Math.round((this.cam.y - s.baseY) / periodY);
      }
      let { x, y } = s;
      let scale = 1 + s.hover * PLAY_TUNING.hover.scale;
      let rot = s.point.rot;
      let alpha = 1;
      if (f?.sticker === s) {
        x += f.pullX.x / this.view.zoom;
        y += f.pullY.x / this.view.zoom;
        rot *= 1 - f.p.x;
      }
      if (presence < 1) {
        const dist = (Math.hypot(s.x - this.cam.x, s.y - this.cam.y) * this.view.zoom) / corner;
        const pop = cardPresence(presence, dist, daHash(i * 3.1 + 1), PAGE_PRESENCE_DEFAULTS);
        scale *= pop.scale;
        alpha = pop.alpha;
      }
      const transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${rot.toFixed(3)}deg) scale(${scale.toFixed(4)})`;
      if (transform !== s.transform) s.el.style.transform = s.transform = transform;
      const opacity = alpha >= 1 ? "" : alpha.toFixed(3);
      if (opacity !== s.opacity) s.el.style.opacity = s.opacity = opacity;

      if (s.videos.length > 0) {
        const half = Math.hypot(s.point.w, s.point.h) / 2;
        const seen =
          Math.abs(s.x - this.view.x) < this.vw / 2 / this.view.zoom + half &&
          Math.abs(s.y - this.view.y) < this.vh / 2 / this.view.zoom + half;
        this.playVideo(s, seen && (!f || f.sticker === s));
      }
    });
  }

  private placeMarks() {
    if (this.focus) return;
    const periodX = this.nx * this.tileW;
    const periodY = this.ny * this.tileH;
    for (const m of this.marks) {
      m.x = m.baseX + periodX * Math.round((this.view.x - m.baseX) / periodX);
      m.y = m.baseY + periodY * Math.round((this.view.y - m.baseY) / periodY);
      const transform = `translate(${m.x.toFixed(1)}px, ${m.y.toFixed(1)}px)`;
      if (transform !== m.transform) m.el.style.transform = m.transform = transform;
    }
  }

  /** Les curseurs vivent à l'écran et non dans le plan : même taille à tout zoom. */
  private placeCursors(dt: number) {
    for (const c of this.cursors.values()) {
      const shown = c.seen && !this.focus && this.page.presence > 0.5;
      this.write(c.el, "opacity", shown ? "1" : "0");
      if (!shown) continue;
      c.x = dampTowards(c.x, c.toX, PLAY_TUNING.cursorFollow, dt);
      c.y = dampTowards(c.y, c.toY, PLAY_TUNING.cursorFollow, dt);
      const sx = (c.x - this.view.x) * this.view.zoom + this.vw / 2;
      const sy = (c.y - this.view.y) * this.view.zoom + this.vh / 2;
      this.write(c.el, "transform", `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`);
    }
  }

  private placeWorld() {
    const { world, surface } = this.refs;
    const spread = spreadPresence(this.page.presence, PAGE_PRESENCE_DEFAULTS);
    const z = this.view.zoom * spread;
    const ox = this.vw / 2 - this.view.x * z;
    const oy = this.vh / 2 - this.view.y * z;
    this.write(world, "transform", `translate(${ox.toFixed(2)}px, ${oy.toFixed(2)}px) scale(${z.toFixed(5)})`);
    // Le plan n'est une couche GPU que pendant un déplacement : pendant un zoom et à
    // l'arrêt, le navigateur redessine les PNG à leur taille réelle, donc nets.
    this.write(world, "will-change", this.moving ? "transform" : "auto");

    const d = this.dots;
    if (d.enabled && d.opacity > 0.003) {
      const gap = Math.max(8, (d.spacing * z * DOTS_ZOOM) / this.zoom);
      const r = Math.max(0.3, d.size / 2);
      const ink = `rgb(${DOT_RGB} / ${d.opacity.toFixed(3)})`;
      this.write(
        surface,
        "background-image",
        `radial-gradient(circle at 50% 50%, ${ink} 0, ${ink} ${r}px, rgb(${DOT_RGB} / 0) ${r + 0.8}px)`,
      );
      this.write(surface, "background-size", `${gap.toFixed(2)}px ${gap.toFixed(2)}px`);
      this.write(
        surface,
        "background-position",
        `${(mod(ox, gap) - gap / 2).toFixed(2)}px ${(mod(oy, gap) - gap / 2).toFixed(2)}px`,
      );
    }
  }

  // ── Effets ────────────────────────────────────────────────────────────────

  /** La vague lumineuse traverse le PNG, une fois (cf. `hover-wave.ts`). */
  private shine(s: Sticker) {
    if (!this.reduced.matches) this.wave.start(s.el, this.view.zoom);
  }

  /** Le PNG ouvert est affiché bien plus grand : on lui donne une version plus fine, une fois décodée. */
  private sharpen(s: Sticker) {
    const img = s.el.querySelector("img");
    const large = img?.dataset.large;
    if (!img || !large || img.dataset.sharp) return;
    const hi = new Image();
    hi.src = large;
    hi.decode().then(
      () => {
        img.src = large;
        img.dataset.sharp = "";
      },
      () => {},
    );
  }

  private playVideo(s: Sticker, on: boolean) {
    if (s.videos.length === 0 || s.playing === on) return;
    s.playing = on;
    for (const video of s.videos) {
      if (on) video.play().catch(() => {});
      else video.pause();
    }
  }
}
