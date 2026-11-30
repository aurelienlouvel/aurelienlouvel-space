"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from "react";
import dynamic from "next/dynamic";
import { AnimatePresence, motion, type Variants } from "motion/react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Calendar02Icon, UserMultipleIcon } from "@hugeicons/core-free-icons";
import { Canvas, events, useFrame } from "@react-three/fiber";
import { Stats, useTexture } from "@react-three/drei";
import type { OrthographicCamera } from "three";
import { useActionBar } from "@/contexts/ActionBarContext";
import { DA_RADIUS, daIridGain } from "@/lib/da";
import { preloadArtifact } from "@/lib/preload-artifact";
import { buildImageUrl } from "@/lib/sanity-image";
import { fileRefToUrl, playMediaUrl } from "@/lib/sanity-utils";
import type { PlayArtifact, ArtifactDetail, Mate } from "@/sanity/queries";
import { Tag } from "@/components/primitives/Tag";
import { MatesBlock } from "@/components/blocks/MatesBlock";
import { formatMonth } from "@/lib/date-utils";
import { RoleBlock } from "@/components/blocks/RoleBlock";
import { DateAgo } from "@/components/blocks/DateAgo";
import { paletteFromImageUrl, paletteFromVideo, type RGB } from "@/lib/dominant-color";
import { PANEL_FALLBACK, usePanelGradient, type DeckWeight } from "./panel-gradient";
import { getSharedVideoElement } from "./SecondaryGalleryPlanes";
import { ArtifactGrid } from "./ArtifactGrid";
import {
  SecondaryGalleryPlanes,
  type TileCover,
} from "./SecondaryGalleryPlanes";
import { resolveArtifactMedia } from "./artifact-media";
import {
  anchorShift,
  cameraScreenSpeed,
  dezoomForSpeed,
  stepDezoom,
} from "./camera-dezoom";
import { dampTowards } from "./damp";
import { FisheyeEffect } from "./FisheyeEffect";
import {
  buildGravityTile,
  GRAVITY_DEFAULTS,
  type GravityParams,
} from "./gravity-layout";
import { containFit, type LayoutTile, type NeighborEntry } from "./layout-types";
import {
  buildCompositionTile,
  maxScaleByArtifact,
  type PlayComposition,
} from "./play-composition";
import { PlayLoader } from "./PlayLoader";
import {
  PAGE_PRESENCE_DEFAULTS,
  stepPresence,
  surfaceOpacity,
  type PagePresenceParams,
  type PagePresenceState,
} from "./page-presence";
import { CursorTrail } from "./CursorTrail";
import { PlayCursor } from "./PlayCursor";
import { HoverCountDriver, HoverCountPill } from "./PlayHoverCount";
import { SHADOW_DEFAULTS, type ShadowParams } from "./CardShadow";
import {
  AMBIENT_RENDER_ORDER,
  ShardField,
  SHARD_DEFAULTS,
  type ShardParams,
  type ShardSource,
} from "./ShardField";
import { CORNER_SMOOTHING } from "./rounded-frame";
import { PanelPixels, PANEL_PIXEL_DENSITY } from "./PanelPixels";
import { SelectProgressOverlay } from "./SelectProgressOverlay";
import {
  type TransitionConfig,
  DEFAULT_TRANSITION_CONFIG,
  cloneTransitionConfig,
  timelineEnd,
  holdTime,
  evaluateEasing,
} from "./transition-presets";
import {
  createTransitionFrame,
  sampleTransition,
  type TransitionFrame,
  type TransitionPhase,
} from "./transition-timeline";

/**
 * État réglable depuis le debug pane (dev only) : tweakpane écrit dedans, les
 * `useFrame` le lisent et l'appliquent à la scène. Rien ne passe par
 * `useState`, donc aucun re-render React par frame.
 *
 * Il voyage dans une `RefObject` plutôt qu'en valeur nue : c'est ce qui permet
 * aux enfants de ne le lire qu'en dehors du rendu, là où muter est légitime.
 */
export type PhysicsParams = {
  enabled: boolean;
  strength: number;
  radius: number;
  spring: number;
  damping: number;
  restitution: number;
  friction: number;
  lockRotation: boolean;
  mass: number;
};

export const PHYSICS_DEFAULTS: PhysicsParams = {
  enabled: true,
  strength: 2400,
  radius: 2600,
  spring: 0.7,
  damping: 12,
  restitution: 0.6,
  friction: 0.15,
  lockRotation: true,
  mass: 1,
};

export type FisheyeParams = {
  enabled: boolean;
  strength: number;
};

export const FISHEYE_DEFAULTS: FisheyeParams = {
  enabled: false,
  strength: 0.032,
};

export type WaveDirection =
  | "bottom-to-top"
  | "top-to-bottom"
  | "left-to-right"
  | "right-to-left"
  | "bl-to-tr"
  | "tl-to-br";

export type SelectOverlayParams = {
  direction: WaveDirection;
  crestSoftness: number;
  waveAmplitude: number;
  waveFrequency: number;
  waveSpeed: number;
  iridescence: number;
  baseOpacity: number;
  glowIntensity: number;
  /** Longueur du zoom blur radial sous la crête (0 = aucun, 1 = jusqu'au centre). */
  zoomBlur: number;
  /** Grossissement du média au passage de la crête (0 = aucun). */
  zoomPunch: number;
  /** Bombement type fisheye du média sous la crête. */
  bulge: number;
  /** Largeur de la lentille autour de la crête (fraction de la tuile). */
  lensWidth: number;
  /** Part de la déformation qui traîne derrière la crête (0..1). */
  lensTrail: number;
};

export const OVERLAY_DEFAULTS: SelectOverlayParams = {
  direction: "bl-to-tr",
  crestSoftness: 0.24,
  waveAmplitude: 0.15,
  waveFrequency: 6,
  waveSpeed: 2.6,
  iridescence: 1,
  baseOpacity: 0.64,
  glowIntensity: 1,
  zoomBlur: 1.2,
  zoomPunch: 0.8,
  bulge: 0.4,
  lensWidth: 0.4,
  lensTrail: 0,
};

export type AnimationStudioParams = {
  speed: number;
  loopLock: boolean;
  scrubMode: boolean;
  scrubProgress: number;
};

export const STUDIO_DEFAULTS: AnimationStudioParams = {
  speed: 1.0,
  loopLock: false,
  scrubMode: false,
  scrubProgress: 0,
};

export type CameraDebugParams = {
  zoom: number;
  motionBlur: boolean;
  motionBlurStrength: number;
  motionBlurMax: number;
  /** Dézoom maximal (0..1) quand on se déplace très vite : 0.2 = jusqu'à -20 % de zoom. */
  speedDezoom: number;
  /** Vitesse d'écran (px/s) à partir de laquelle le dézoom est complet. */
  speedDezoomRef: number;
  /**
   * Attaque du dézoom (par seconde) : la vitesse à laquelle il se creuse quand le
   * mouvement s'accélère d'un coup (cran de molette). Le retour, lui, est lié au
   * retard de la caméra : il n'a ni délai ni réglage.
   */
  speedDezoomAttack: number;
  /** Le zoom pivote autour du pointeur : le point qu'on tient reste sous le doigt. */
  dezoomAnchor: boolean;
  /** Intensité (0..1) de la traînée de pixels derrière le curseur — 0 = coupée. */
  cursorTrail: number;
  /** Durée de vie d'un pixel de la traînée (ms) — plus court = traînée plus courte. */
  cursorTrailLife: number;
  /** Raideur du suivi du pan (par seconde) : plus haut = la caméra colle au geste. */
  followSpeed: number;
  /** Vitesse de recentrage de la caméra (flèches, sélection). */
  settleSpeed: number;
  /** Multiplicateur de la molette en pan. */
  wheelSpeed: number;
};

/** Le curseur de /play est dessiné (CursorTrail/PlayCursor) : taille, rotation, échelle. */
export type CursorParams = {
  /** Curseur personnalisé actif (sinon le curseur natif du navigateur). */
  enabled: boolean;
  /** Taille de la flèche (px). */
  size: number;
  /** Inclinaison maximale selon la direction du mouvement (degrés). */
  rotate: number;
  /** Vitesse (px/s) à laquelle l'inclinaison atteint ~76 % du maximum (la réponse sature). */
  tiltSpeedRef: number;
  /** Part de la vitesse verticale dans l'inclinaison (négatif : descendre incline vers la gauche). */
  tiltVertical: number;
  /** Fréquence propre du ressort d'inclinaison (rad/s) : plus haut, plus nerveux. */
  tiltFrequency: number;
  /** Amortissement du ressort : 1 = sans rebond, en dessous = léger rebond. */
  tiltDamping: number;
  /** Échelle au survol d'un artifact. */
  hoverScale: number;
  /** Échelle pendant le clic. */
  pressScale: number;
  /** Vitesse des changements d'échelle (par seconde). */
  scaleSpeed: number;
};

export const CURSOR_DEFAULTS: CursorParams = {
  enabled: true,
  size: 56,
  rotate: 23,
  tiltSpeedRef: 200,
  tiltVertical: -1,
  tiltFrequency: 60,
  tiltDamping: 1.4,
  hoverScale: 1.35,
  pressScale: 0.78,
  scaleSpeed: 16,
};

/** Fond du canvas : de petits points qui donnent l'impression d'un plan de travail. */
export type BackgroundParams = {
  dots: boolean;
  /** Diamètre d'un point (px). */
  dotSize: number;
  /** Écart entre deux points (unités monde). */
  dotSpacing: number;
  /** Opacité des points (0..1). */
  dotOpacity: number;
  /** Couleur des points. */
  dotColor: string;
  /** Suivi de la caméra : 1 = collés au plan, < 1 = plus profonds (parallaxe). */
  parallax: number;
};

export const BACKGROUND_DEFAULTS: BackgroundParams = {
  dots: true,
  dotSize: 3.2,
  dotSpacing: 64,
  dotOpacity: 0.04,
  dotColor: "#000000",
  parallax: 1,
};

/** Animation de survol d'une carte de la mosaïque. */
export type HoverParams = {
  /** Grossissement ajouté au survol (0.04 = +4 %). */
  scale: number;
  /** Rotation maximale au survol (degrés). */
  rotate: number;
  /** Vitesse de transition (par seconde). */
  speed: number;
  /** Intensité de la bande blanche de la vague, qui éclaircit la carte (0 = coupée). */
  waveAmp: number;
  /** Largeur de la bande de la vague (fraction de la carte). */
  waveWidth: number;
  /** Durée de la traversée (s). */
  waveDuration: number;
  /** Éclat lumineux au cœur de la bande (0 = juste un voile blanc). */
  waveGlow: number;
  /** Irisation de la bande (0 = blanc pur, 1 = reflets pastel bien marqués, qui glissent avec elle). */
  waveIrid: number;
  /** Opacité de la pastille du nombre de médias, en haut à droite de la carte survolée (0 = pas de pastille). */
  countOpacity: number;
  /** Nombre de médias à partir duquel la pastille s'affiche (1 = toujours, 2 = seulement les artifacts à plusieurs médias). */
  countMin: number;
  /** Retrait de la pastille depuis le coin haut droit de la carte (px écran). */
  countInset: number;
  /** Taille de la pastille (1 = texte de 13 px). */
  countScale: number;
  /** Vitesse d'apparition et de disparition de la pastille (par seconde). */
  countSpeed: number;
};

export const HOVER_DEFAULTS: HoverParams = {
  scale: 0.045,
  rotate: 0,
  speed: 10,
  waveAmp: 0.75,
  waveWidth: 0.6,
  waveDuration: 0.6,
  waveGlow: 1.2,
  waveIrid: 0.5,
  countOpacity: 1,
  countMin: 1,
  countInset: 10,
  countScale: 1,
  countSpeed: 14,
};

/**
 * Réglages de la DA « Pixels » (cf. lib/da.ts). Les carrés de l'interface (nav, side
 * panel, loader) les reçoivent en variables CSS sur `:root` ; le curseur et les éclats
 * du canvas lisent le rayon ici.
 */
export type DaParams = {
  /** Rayon des coins de tous les pixels, en fraction de leur côté (0 = carré net, 0.5 = rond). */
  pixelRadius: number;
  /** Force de la vague de survol de la pastille « play » (× ; 0 = coupée). */
  navWave: number;
  /** Côté d'un pixel de la pastille « play » (rem). */
  navPixelSize: number;
  /** Force des pixels qui font le fond de la pastille « play » au repos (× ; 0 = coupés). */
  navRest: number;
  /**
   * Irisation de la pastille « play » : 0 = le gris neutre d'avant, 1 = les reflets de la
   * vague de survol des cartes (la force, `navRest` et `navWave`, y reçoit en plus le gain
   * `daIridGain`, pour que les deux se valent).
   */
  navIrid: number;
  /** Irisation du loader (0 = le gris neutre d'avant, 1 = les reflets de la vague de survol des cartes). */
  loaderIrid: number;
  /** Force de la vague du loader (× ; 0 = coupée), avec le même gain des reflets que la pastille. */
  loaderStrength: number;
  /** Durée d'un passage du champ de pixels de la pastille « play » active (s) : plus grand = plus chill. */
  navDriftPeriod: number;
  /** Durée de la vague de survol de la pastille « play » (s). */
  navHoverDuration: number;
  /** Étalement de la vague de survol de gauche à droite (s). */
  navHoverSpread: number;
  /** Côté d'une case de la forme tramée du coin bas droit du side panel (rem) : le pixel en occupe 80 %. */
  panelPixelSize: number;
  /** Nombre de pixels de cette forme (0..1 ; la forme pleine en compte 36). */
  panelPixelDensity: number;
  /** Amplitude de leur respiration (0 = fixes, 1 = ils s'effacent presque). */
  panelPixelPulse: number;
  /** Durée d'une respiration (s) : plus grand = plus calme. */
  panelPixelPeriod: number;
  /** Variation du nombre de pixels : la densité monte et descend de ± cette part (0 = nombre fixe). */
  panelPixelFlux: number;
  /** Durée d'un cycle du nombre de pixels (s). */
  panelPixelFluxPeriod: number;
  /** Retard du coin au large dans ce cycle, en part de cycle (0 = tous ensemble, 1 = une onde entière). */
  panelPixelRipple: number;
  /** Dérive des couleurs des pixels le long de la palette de la page (0 = fixes, 1 = d'une couleur à la suivante). */
  panelPixelShift: number;
  /** Durée d'un cycle des couleurs (s). */
  panelPixelShiftPeriod: number;
  /** Étendue du dégradé du side panel (×). */
  panelGradientSpread: number;
  /** Irisation du dégradé du side panel (0 = les seules couleurs de la page ouverte, 1 = arc-en-ciel). */
  panelGradientIrid: number;
};

export const DA_DEFAULTS: DaParams = {
  pixelRadius: DA_RADIUS,
  navWave: 1,
  navPixelSize: 0.5,
  navRest: 1,
  navIrid: 1,
  loaderIrid: 0,
  loaderStrength: 1,
  navDriftPeriod: 14,
  navHoverDuration: 1.1,
  navHoverSpread: 0.55,
  panelPixelSize: 1,
  panelPixelDensity: PANEL_PIXEL_DENSITY,
  panelPixelPulse: 0.5,
  panelPixelPeriod: 5,
  panelPixelFlux: 0.22,
  panelPixelFluxPeriod: 7,
  panelPixelRipple: 0.7,
  panelPixelShift: 1.2,
  panelPixelShiftPeriod: 6,
  panelGradientSpread: 1.8,
  panelGradientIrid: 0,
};

export type PlayDebugState = {
  plane: {
    radius: number;
    cornerSmoothing: number;
    /** Rotation aléatoire maximale (±degrés) de chaque artifact au repos. */
    rotationRange: number;
  };
  indicator: { fadeSpeed: number; moveSpeed: number };
  hover: HoverParams;
  shards: ShardParams;
  da: DaParams;
  cursor: CursorParams;
  background: BackgroundParams;
  /** Contour (ex-ombre portée) de toutes les cartes, mosaïque et deck (cf. CardShadow.tsx). */
  shadow: ShadowParams;
  /** Style visuel actif (une DA complète : « prism » pour l'instant). */
  style: { name: string };
  camera: CameraDebugParams;
  gravity: GravityParams;
  /** Utilise la composition posée dans /play/edit quand elle existe (sinon : placement automatique). */
  useComposition: boolean;
  pan: { dragThreshold: number; velocityWindowMs: number; friction: number };
  physics: PhysicsParams;
  transition: TransitionConfig;
  fisheye: FisheyeParams;
  overlay: SelectOverlayParams;
  studio: AnimationStudioParams;
  /** Entrée et sortie de la page /play (cf. `page-presence.ts`). */
  page: PagePresenceParams;
};

export type PlayDebugRef = RefObject<PlayDebugState>;

/**
 * État runtime : sélection / survol / caméra / indicateur / transition 2 temps —
 * écrit par les interactions (clic, survol, pan, flèches, entrée), lu par les `useFrame`.
 */
export type PlayRuntimeState = {
  selected: number;
  /**
   * Position monde absolue de `selected`, mise à jour uniquement par un
   * changement de sélection (clic, flèche) — jamais par le pan ni le survol.
   */
  selectedPos: { x: number; y: number };
  hovered: number | null;
  hoveredPos: { x: number; y: number; width: number; height: number } | null;
  camera: {
    targetX: number;
    targetY: number;
    mode: "follow" | "settle";
    /**
     * Reliquats absorbant les sauts de courbe lors d'un changement de phase
     * (hold non convergé, échappée en plein vol). Ajoutés à la courbe puis
     * résorbés, ils la laissent intacte tout en gardant l'image continue.
     */
    settleX: number;
    settleY: number;
    /** Reliquat de zoom, multiplicatif : tend vers 1. */
    settleZoom: number;
    /** Phase de la frame précédente, pour détecter les sauts. */
    lastPhase: TransitionPhase;
    /** Dézoom actuellement appliqué au repos (0..speedDezoom) : 0 = zoom de base. */
    dezoom: number;
  };
  /** Dernière position connue du pointeur (px écran) ; `seen` : un événement l'a déjà renseignée. */
  pointer: { x: number; y: number; seen: boolean };
  /** Vitesse de la caméra à l'écran (px/s), lissée — sert à relancer le survol quand la caméra bouge. */
  cameraSpeed: number;
  /** Zoom réellement appliqué à la caméra (dézoom compris) : sert à convertir les gestes en monde. */
  liveZoom: number;
  /** Entrée / sortie de la page : 0 = absente, 1 = là (cf. `page-presence.ts`). */
  page: PagePresenceState;
  /** Survol le plus avancé de la frame (0..1) et progression de sa vague — pour l'inspecteur du debug. */
  hoverInfo: { hov: number; wave: number };
  /** Debug : survol forcé de la carte sélectionnée jusqu'à cet instant (ms, performance.now). */
  debugHoverUntil: number;
  /** Vecteur de flou de mouvement induit par la caméra (unités proportionnelles écran). */
  cameraBlur: { x: number; y: number };
  indicatorTarget: { x: number; y: number; width: number; height: number };
  repulsor: {
    active: boolean;
    pointIndex: number;
    x: number;
    y: number;
  };
  /**
   * La transition se résume à une horloge et une phase logique : tout le
   * mouvement est dérivé de `t` par `sampleTransition`, qui remplit `frame`.
   * Cf. `transition-timeline.ts`.
   */
  transition: {
    phase: TransitionPhase;
    /** Horloge de la timeline, en secondes depuis son début. */
    t: number;
    /** 0..1 — avancement du hold, réversible tant que la timeline n'a pas démarré. */
    /** 0..1 — avancement de la vague de charge (miroir de `frame.waveProgress`). */
    selectProgress: number;
    targetIndex: number;
    /** Mémorise que le panneau a été notifié, pour n'appeler le callback qu'une fois. */
    textRevealed: boolean;
    navbarRevealed: boolean;
    columnScrollY: number;
    targetColumnScrollY: number;
    isSnapping: boolean;
    /** Les données du « pack » sont téléchargées : la timeline peut passer au boom. */
    ready: boolean;
    /** Temps réel depuis le clic (tortillement). */
    wall: number;
    /** Cycles de la vague qui boucle pendant l'attente. */
    loop: number;
    /** La timeline attend le téléchargement. */
    holding: boolean;
    /** Annulation en cours d'entrée : `t` recule jusqu'à 0 (vrai rewind). */
    rewinding: boolean;
    /** La vague a traversé l'artifact (ou le pack était déjà prêt). */
    passed: boolean;
    /** Cycle de boucle auquel on libère l'attente une fois prêt. */
    releaseAt: number | null;
    /**
     * Secondes passées dans l'attente depuis que le pack est prêt (la vague finit son cycle avant de
     * traverser l'artifact) : le recul d'arrivée de la caméra démarre au téléchargement, pas au cycle suivant.
     */
    arrivalWait: number;
    /** Ce que cette attente durera au total, connu dès que le pack arrive : le reste du cycle de la vague (s). */
    arrivalSpan: number;
    /** Traction du deck : cumul brut signé (|1| = seuil de changement de carte). */
    deckPullRaw: number;
    /** Traction affichée (courbe de résistance appliquée, lissée), signée. */
    deckPullShown: number;
    /** Instant (ms) du dernier geste de défilement. */
    deckInputAt: number;
    /** Gestes ignorés jusqu'à cet instant (ms) : verrou après un changement de carte. */
    deckLockUntil: number;
    /** Direction (monde, unitaire) dans laquelle la carte du dessus part : curseur / geste + tout droit. */
    deckAim: { x: number; y: number };
    /** `deckAim` figé au moment du changement de carte : la carte qui part garde ce cap. */
    deckAimCommit: { x: number; y: number };
    /** Vecteur de drag cumulé depuis le début du geste (px écran). */
    deckDrag: { x: number; y: number };
    /** Un doigt (ou la souris) tient la carte : elle suit le geste 1:1 et ne retombe pas. */
    deckDragging: boolean;
    /** Traction affichée au moment du changement de carte : la carte qui part repart de là, sans saut. */
    deckPullCommit: number;
    /** Rewind : avancement 0..1 (avant courbe), état d'où il part (t de la timeline, position du deck). */
    rewindU: number;
    rewindFromT: number;
    /** Position (entière) du deck au départ : la carte du dessus est la seule qui rentre dans la mosaïque. */
    rewindFromDeck: number;
    /**
     * La carte gardée n'est pas le média de la tuile : elle se fond dans la tuile en
     * fin de retour au lieu de la remplacer d'un coup (écrit par `SecondaryGalleryPlanes`).
     */
    keepOther: boolean;
    /** Debug : traction du deck maintenue à cette valeur (null = libre). */
    deckFreeze: number | null;
    /** Carte du deck qui se décompose en éclats à cet instant (une seule à la fois). */
    deckFx: {
      intensity: number;
      spread?: number;
      cx: number;
      cy: number;
      w: number;
      h: number;
      url: string;
      kind: "image" | "video";
    };
    /** Carte la plus proche du dessus de la pile à cet instant, hors traction : l'origine des pixels de fond. */
    deckTop: {
      cx: number;
      cy: number;
      w: number;
      h: number;
      url: string;
      kind: "image" | "video";
    };
    /** Frame figé au moment d'une annulation en cours d'entrée. */
    returnFrom: TransitionFrame | null;
    /** Échantillon de la frame courante, partagé par tous les `useFrame`. */
    frame: TransitionFrame;
  };
};
export type PlayRuntimeRef = RefObject<PlayRuntimeState>;

/** Remet l'horloge et le hold à zéro, sans toucher à la phase. */
function rewindTransition(rc: PlayRuntimeState) {
  rc.transition.t = 0;
  rc.transition.selectProgress = 0;
  rc.transition.textRevealed = false;
  rc.transition.navbarRevealed = false;
}

/**
 * Démarre la timeline sur `pointIndex` : le clic lance directement la vague,
 * puis le boom. Il n'y a plus de hold. `startDeck` est le média sur lequel le deck démarre : 0, le
 * premier média du projet, ou la carte qu'une tuile garde en couverture (`TileCover.mediaIndex`).
 */
export function startPlayback(rc: PlayRuntimeState, pointIndex: number, startDeck = 0) {
  if (rc.transition.phase !== "idle") return;
  rc.transition.targetIndex = pointIndex;
  rc.transition.phase = "playing";
  rc.transition.t = 0;
  rc.transition.selectProgress = 0;
  rc.transition.textRevealed = false;
  rc.transition.navbarRevealed = false;
  rc.transition.columnScrollY = startDeck;
  rc.transition.targetColumnScrollY = startDeck;
  rc.transition.isSnapping = false;
  rc.transition.ready = false;
  rc.transition.wall = 0;
  rc.transition.loop = 0;
  rc.transition.holding = false;
  rc.transition.rewinding = false;
  rc.transition.rewindU = 0;
  rc.transition.deckPullRaw = 0;
  rc.transition.deckPullShown = 0;
  rc.transition.deckDragging = false;
  rc.transition.deckLockUntil = 0;
  rc.transition.passed = false;
  rc.transition.releaseAt = null;
  rc.transition.arrivalWait = 0;
  rc.transition.arrivalSpan = 0;
  rc.transition.returnFrom = null;
  rc.camera.mode = "settle";
  rc.repulsor.active = true;
  rc.repulsor.pointIndex = pointIndex;
  rc.repulsor.x = rc.selectedPos.x;
  rc.repulsor.y = rc.selectedPos.y;
}

export function applyResetTransition(rc: PlayRuntimeState) {
  rc.transition.isSnapping = false;
  rc.hovered = null;
  rc.hoveredPos = null;

  // Depuis la vue détail ou n'importe où dans la timeline d'entrée : un vrai
  // rewind. Le temps recule en courbe cinématique (lent, rapide, lent) et
  // l'ouverture se rejoue à l'envers. Les cartes passées ne sont pas défaites :
  // seule la carte du dessus (celle que le deck vise, même en plein changement)
  // est gardée, les autres s'effacent, et c'est elle qui rentre dans la mosaïque.
  if (rc.transition.phase === "playing" || rc.transition.phase === "isolated") {
    const tr = rc.transition;
    tr.holding = false;
    tr.releaseAt = null;
    tr.rewindU = 0;
    tr.rewindFromT = tr.t;
    // Le retour « clean » glisse de l'état exact d'où l'on part vers le repos, un second Échap
    // en plein retour compris : on en garde un instantané (cf. `sampleRewind`).
    tr.returnFrom = { ...tr.frame };
    // Un second Échap en plein retour garde la même carte : le deck n'est plus « isolated ». Pendant
    // l'ouverture le deck n'a pas bougé : sa cible est la carte de départ (0, ou la couverture de la tuile).
    if (!tr.rewinding) {
      tr.rewindFromDeck = Math.round(tr.targetColumnScrollY);
    }
    tr.targetColumnScrollY = tr.rewindFromDeck;
    // La traction en cours ne retombe pas d'un coup : seule sa cible tombe, la carte garde l'écart
    // où on l'a laissée et se recompose pendant le retour (`releaseDeckPull`, dans `advanceRewind`).
    tr.deckPullRaw = 0;
    tr.deckDragging = false;
    tr.deckFreeze = null;
    tr.rewinding = true;
    tr.phase = "playing";
    rc.camera.mode = "settle";
    return;
  }

  rc.transition.rewinding = false;
  rc.transition.targetColumnScrollY = 0;
  rc.transition.phase = "idle";
  rc.transition.targetIndex = -1;
  rc.transition.columnScrollY = 0;
  rc.repulsor.active = false;
  rc.repulsor.pointIndex = -1;
  rc.camera.mode = "settle";
  rewindTransition(rc);
}

function applyKeyDownEnter(
  rc: PlayRuntimeState,
  points: readonly { x: number; y: number }[],
  startDeck: number,
) {
  if (rc.transition.phase === "isolated" || rc.transition.phase === "returning") {
    applyResetTransition(rc);
    return;
  }
  if (rc.transition.phase !== "idle") return;
  const selPt = points[rc.selected];
  if (!selPt) return;
  startPlayback(rc, rc.selected, startDeck);
}

function applyPanWheel(
  rc: PlayRuntimeState,
  deltaX: number,
  deltaY: number,
  zoom: number,
) {
  if (rc.transition.phase !== "idle") return;
  rc.camera.mode = "follow";
  rc.camera.targetX += deltaX / zoom;
  rc.camera.targetY -= deltaY / zoom;
}

function applyPanPointerMove(
  rc: PlayRuntimeState,
  dx: number,
  dy: number,
  zoom: number,
) {
  rc.camera.mode = "follow";
  rc.camera.targetX -= dx / zoom;
  rc.camera.targetY += dy / zoom;
}

function applyArrowNavigation(
  rc: PlayRuntimeState,
  match: { dx: number; dy: number; index: number },
  point: { width: number; height: number },
) {
  const worldX = rc.selectedPos.x + match.dx;
  const worldY = rc.selectedPos.y + match.dy;
  rc.selected = match.index;
  rc.selectedPos = { x: worldX, y: worldY };
  rc.hovered = null;
  rc.hoveredPos = null;
  rc.camera.targetX = worldX;
  rc.camera.targetY = worldY;
  rc.camera.mode = "settle";
  rc.indicatorTarget = { x: worldX, y: worldY, width: point.width, height: point.height };
}

// ── Ouverture — image ────────────────────────────────────────────────────
const PLANE_RADIUS = 24;
/** Lissage des coins façon Apple (0..1) : 16 % par défaut. */
const CORNER_SMOOTHING_DEFAULT = 0.16;

// ── Ouverture — indicateur (vitesses d'amortissement, par seconde) ──────
const INDICATOR_FADE_SPEED = 26;
const INDICATOR_MOVE_SPEED = 6;

// ── Ouverture — caméra ────────────────────────────────────────────────────
const CAMERA_ZOOM = 0.8;
const CAMERA_MOTION_BLUR_ENABLED = false;
const CAMERA_MOTION_BLUR_STRENGTH = 4.0;
const CAMERA_MOTION_BLUR_MAX = 0.25;
const CAMERA_FOLLOW_SPEED = 8;
const CAMERA_SETTLE_SPEED = 1;
/** Vitesse d'extinction des reliquats de courbe : assez rapide pour disparaître
 *  sous la seconde, assez lente pour ne jamais se voir comme un saut. */
const SETTLE_DECAY_SPEED = 12;
/** Le glissement de la caméra vers la tuile cliquée, plus doux que le zoom. */
const SETTLE_POS_DECAY_SPEED = 4.5;
const DEFAULT_NEIGHBOR_K = 6;

// ── Ouverture — pan ───────────────────────────────────────────────────────
const DRAG_THRESHOLD = 6;
/** Fenêtre (ms) sur laquelle on mesure la vitesse d'un lancer de carte. */
const DECK_FLICK_WINDOW_MS = 90;
/** Pause (ms) entre deux événements de molette au-delà de laquelle c'est un nouveau geste. */
const WHEEL_GESTURE_GAP_MS = 140;
const VELOCITY_WINDOW_MS = 80;
const INERTIA_FRICTION = -6;
const VELOCITY_EPSILON = 0.0001;
/** Lissage (par seconde) de `cameraSpeed` : monte vite, retombe plus doucement. */
const CAMERA_SPEED_RISE = 25;
const CAMERA_SPEED_FALL = 11;

/** Texture tirée au double de la largeur affichée, pour les écrans retina. */
const RETINA_MULTIPLIER = 2;

/** Directions flèches en espace monde (+Y vers le haut, three.js). */
const ARROW_DIRECTIONS: Record<string, readonly [number, number]> = {
  ArrowRight: [1, 0],
  ArrowLeft: [-1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
};
/** Cône de ±60° autour de la direction pressée. */
const DIRECTION_CONE_COS = Math.cos((60 * Math.PI) / 180);

/**
 * Animation fluide d'apparition du contenu texte depuis le bas lors du focus.
 */
const DETAIL_PANEL_VARIANTS: Variants = {
  hidden: (desktop: boolean) =>
    desktop ? { opacity: 0, x: 48 } : { opacity: 0, y: 48 },
  visible: {
    opacity: 1,
    x: 0,
    y: 0,
    transition: {
      duration: 0.4,
      ease: [0.16, 1, 0.3, 1],
      staggerChildren: 0.04,
      delayChildren: 0.05,
    },
  },
  exit: (desktop: boolean) => ({
    opacity: 0,
    ...(desktop ? { x: 32 } : { y: 32 }),
    transition: { duration: 0.22, ease: [0.16, 1, 0.3, 1] },
  }),
};

const DETAIL_ITEM_VARIANTS: Variants = {
  hidden: { opacity: 0, y: 16 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.4, ease: [0.16, 1, 0.3, 1] },
  },
};

/**
 * Tweakpane reste hors du SSR et chargé uniquement à la demande si #debug est présent.
 */
const PlayDebug = dynamic(() => import("./PlayDebug").then((m) => m.PlayDebug), {
  ssr: false,
});

/**
 * Décalage horizontal de la caméra pour amener la colonne à `detailColumnRatio`.
 *
 * La largeur visible est évaluée au **zoom final**, pas au zoom courant : sinon
 * la cible se déplacerait pendant la rampe de zoom et la caméra poursuivrait un
 * point mobile — un des mouvements parasites de l'ancienne version.
 */
function framingOffsetX(
  config: TransitionConfig,
  baseZoom: number,
  framing: number,
  screenSize?: { width: number; height: number },
): number {
  const width = screenSize?.width ?? 1920;
  const height = screenSize?.height ?? 1080;
  const isDesktop = width >= 1024 && width >= height;
  if (!isDesktop || framing <= 0) return 0;
  const visibleW = width / Math.max(0.1, baseZoom * config.detailZoom);
  return (0.5 - config.detailColumnRatio * 0.5) * visibleW * framing;
}

/**
 * Décalage vertical de la caméra en portrait pour cadrer le média dans la moitié supérieure,
 * libérant la moitié inférieure pour le panneau d'informations.
 */
function framingOffsetY(
  config: TransitionConfig,
  baseZoom: number,
  framing: number,
  screenSize?: { width: number; height: number },
): number {
  const width = screenSize?.width ?? 1920;
  const height = screenSize?.height ?? 1080;
  const isDesktop = width >= 1024 && width >= height;
  if (isDesktop || framing <= 0) return 0;
  const visibleH = height / Math.max(0.1, baseZoom * config.detailZoom);
  return -0.2 * visibleH * framing;
}

/**
 * Avance l'horloge et gère les seuls changements de phase qui subsistent.
 * Aucun mouvement ici : le mouvement est entièrement décrit par la timeline.
 */
/**
 * Un pas de rewind. Une seule courbe (`rewindEasing`, par défaut easeInOutQuint :
 * départ lent, milieu rapide, arrivée lente) conduit tout le retour : la timeline
 * d'ouverture recule jusqu'à 0. Le deck ne se défait pas : il se résorbe sur la
 * carte du dessus (`rewindFromDeck`), seule gardée pour rentrer dans la mosaïque.
 */
function advanceRewind(
  tr: PlayRuntimeState["transition"],
  config: TransitionConfig,
  dt: number,
) {
  tr.wall += dt;
  tr.rewindU = Math.min(1, tr.rewindU + dt / Math.max(0.2, config.rewindDuration));
  const eased = evaluateEasing(config.rewindEasing, tr.rewindU);
  tr.columnScrollY = dampTowards(tr.columnScrollY, tr.rewindFromDeck, config.detailScrollDamping, dt);
  tr.targetColumnScrollY = tr.rewindFromDeck;
  tr.t = tr.rewindFromT * (1 - eased);
  releaseDeckPull(tr, config.rewindPullRelease ?? REWIND_PULL_RELEASE, dt);
}

/** Vitesse (par seconde) à laquelle la traction du deck se relâche au retour : ≈ 0.3 s pour s'éteindre. */
const REWIND_PULL_RELEASE = 8;

/**
 * Au retour, la traction que la carte avait au moment d'Échap (tirée vers le haut, désagrégée, penchée)
 * se relâche au lieu de retomber d'un coup : la carte garde l'écart où on l'a laissée puis se recompose
 * pendant qu'elle rejoint sa tuile. `rate` à 0 : d'un coup, comme avant.
 */
function releaseDeckPull(tr: PlayRuntimeState["transition"], rate: number, dt: number) {
  const shown = rate > 0 ? dampTowards(tr.deckPullShown, 0, rate, dt) : 0;
  tr.deckPullShown = Math.abs(shown) < 0.0005 ? 0 : shown;
}

function advanceClock(
  rc: PlayRuntimeState,
  config: TransitionConfig,
  effDelta: number,
  studio?: AnimationStudioParams,
) {
  const tr = rc.transition;

  if (tr.rewinding && tr.phase === "playing") {
    advanceRewind(tr, config, effDelta);
    return;
  }

  if (tr.phase === "playing") {
    const end = timelineEnd(config);
    if (studio?.scrubMode) {
      tr.t = Math.max(0, Math.min(1, studio.scrubProgress)) * end;
      return;
    }
    tr.wall += effDelta;
    const hold = holdTime(config);

    if (tr.holding) {
      // Le pack n'est pas encore téléchargé : la vague boucle, l'artifact se tortille.
      const loopSpeed = config.loadWaveSpeed ?? 0.9;
      tr.loop += effDelta * loopSpeed;
      if (tr.ready && tr.releaseAt === null) {
        tr.releaseAt = Math.ceil(tr.loop);
        // La vague finit son cycle avant de traverser, mais la caméra, elle, recule déjà (cf. `arrivalDip`).
        tr.arrivalSpan = (tr.releaseAt - tr.loop) / Math.max(0.05, loopSpeed);
      }
      if (tr.ready && tr.releaseAt !== null && tr.loop >= tr.releaseAt) {
        tr.holding = false;
        tr.passed = true;
      } else if (tr.ready) {
        tr.arrivalWait += effDelta;
      }
      return;
    }

    tr.t += effDelta;
    if (!tr.passed && tr.t >= hold) {
      if (tr.ready) {
        tr.passed = true;
      } else {
        tr.t = hold;
        tr.holding = true;
        tr.loop = 0;
        tr.releaseAt = null;
        tr.arrivalWait = 0;
        tr.arrivalSpan = 0;
        return;
      }
    }
    if (tr.t >= end) {
      if (studio?.loopLock) {
        tr.t = 0;
        tr.wall = 0;
        tr.passed = false;
        tr.arrivalWait = 0;
        tr.arrivalSpan = 0;
        tr.textRevealed = false;
        tr.navbarRevealed = false;
        return;
      }
      tr.t = end;
      tr.phase = "isolated";
    }
    return;
  }

  if (tr.phase === "returning") {
    tr.t += effDelta;
  }
}

/** Courbe de résistance : monte vite au début, de plus en plus lentement vers le seuil. */
function resistCurve(x: number, power: number): number {
  const t = Math.min(1, Math.max(0, x));
  return 1 - Math.pow(1 - t, Math.max(1, power));
}

/**
 * Traction du deck. Le geste s'accumule dans `deckPullRaw` (|1| = une carte).
 * - Au drag, la carte suit le doigt sans courbe ni retard ; au-delà du seuil elle
 *   part et le reste du geste tire déjà la suivante (on peut enchaîner d'un trait).
 *   La relâche décide (cf. `onPointerUp`) : assez tirée ou lancée, elle part.
 * - À la molette, une résistance légère, et la carte retombe dès que le geste s'arrête.
 * Retourne le sens du changement (-1, 0, 1).
 */
function stepDeckPull(tr: PlayRuntimeState["transition"], config: TransitionConfig, dt: number): number {
  const now = performance.now();
  let committed = 0;
  if (tr.deckFreeze !== null) tr.deckPullRaw = tr.deckFreeze;
  if (Math.abs(tr.deckPullRaw) >= 1) {
    committed = Math.sign(tr.deckPullRaw);
    tr.deckAimCommit.x = tr.deckAim.x;
    tr.deckAimCommit.y = tr.deckAim.y;
    tr.deckPullCommit = Math.min(1, Math.abs(tr.deckPullShown));
    tr.targetColumnScrollY = Math.round(tr.targetColumnScrollY) + committed;
    // Au drag, le surplus du geste reste : la carte suivante est déjà en main.
    tr.deckPullRaw = tr.deckDragging ? tr.deckPullRaw - committed : 0;
  } else if (
    tr.deckFreeze === null &&
    !tr.deckDragging &&
    Math.abs(tr.deckPullRaw) > 0.0005 &&
    now - tr.deckInputAt > config.deckHold * 1000
  ) {
    // Geste relâché avant le seuil : la carte redescend.
    tr.deckPullRaw = dampTowards(tr.deckPullRaw, 0, config.deckRelease, dt);
  }
  const raw = Math.abs(tr.deckPullRaw);
  const target = Math.sign(tr.deckPullRaw) * (tr.deckDragging ? raw : resistCurve(raw, config.deckResist));
  // Au doigt, pas de lissage perceptible : la carte colle au geste.
  tr.deckPullShown = dampTowards(tr.deckPullShown, target, tr.deckDragging ? 60 : 26, dt);
  if (Math.abs(tr.deckPullShown) < 0.0005) tr.deckPullShown = 0;
  return committed;
}

function stepCamera(
  camera: OrthographicCamera,
  rc: PlayRuntimeState,
  velocity: { x: number; y: number },
  friction: number,
  baseZoom: number,
  config: TransitionConfig,
  delta: number,
  studio?: AnimationStudioParams,
  screenSize?: { width: number; height: number; left?: number; top?: number },
  onTextReveal?: () => void,
  onReturnComplete?: () => void,
  onNavbarReveal?: () => void,
  camCfg?: CameraDebugParams,
) {
  const effDelta = delta * (studio?.speed ?? 1);
  const tr = rc.transition;

  advanceClock(rc, config, effDelta, studio);
  sampleTransition(config, tr, tr.frame);
  const frame = tr.frame;
  tr.selectProgress = frame.waveProgress;

  // Le panneau de détail est notifié une seule fois, sur le front montant.
  if (frame.textRevealed !== tr.textRevealed) {
    tr.textRevealed = frame.textRevealed;
    if (frame.textRevealed) onTextReveal?.();
  }
  if (frame.navbarRevealed !== tr.navbarRevealed) {
    tr.navbarRevealed = frame.navbarRevealed;
    if (frame.navbarRevealed) onNavbarReveal?.();
  }

  // ── Défilement libre de la colonne (vue détail) ─────────────────────────
  if (tr.phase === "isolated" && !tr.rewinding) {
    stepDeckPull(tr, config, effDelta);
    tr.columnScrollY = dampTowards(
      tr.columnScrollY,
      tr.targetColumnScrollY,
      config.detailScrollDamping,
      effDelta,
    );
  } else if (tr.phase === "returning") {
    // Ne pas modifier targetColumnScrollY ni columnScrollY pendant le retour :
    // l'itération la plus proche de M0 est directement ramenée à sa tuile sur la mosaïque, sans faire tourner la colonne.
  }

  // La courbe : ce que la caméra devrait valoir à cet instant, sans mémoire.
  const curveZoom = baseZoom * frame.zoom;
  const curveX = rc.selectedPos.x + framingOffsetX(config, baseZoom, frame.framing, screenSize);
  const curveY = rc.selectedPos.y + framingOffsetY(config, baseZoom, frame.framing, screenSize);

  // Un changement de phase peut déplacer la courbe d'un coup — hold qui se
  // valide avant que le recentrage ait convergé, échappée en plein vol. On
  // convertit l'écart en reliquat qui s'éteint : la courbe reste intacte (donc
  // jamais déformée par un amortissement) et l'image reste continue.
  if (tr.phase !== rc.camera.lastPhase) {
    rc.camera.lastPhase = tr.phase;
    if (tr.phase === "playing" || tr.phase === "isolated" || tr.phase === "returning") {
      rc.camera.settleX = camera.position.x - curveX;
      rc.camera.settleY = camera.position.y - curveY;
      rc.camera.settleZoom = camera.zoom / Math.max(0.0001, curveZoom);
    } else {
      rc.camera.settleX = 0;
      rc.camera.settleY = 0;
      rc.camera.settleZoom = 1;
    }
  }

  // ── Repos : zoom de base et pan inertiel ────────────────────────────────
  if (tr.phase === "idle") {
    const following = rc.camera.mode === "follow";
    // Lissage léger du suivi : les deltas discrets de la molette ne sautent plus
    // d'une frame à l'autre. Le recentrage (flèches, sélection) est plus doux.
    const rate = following
      ? (camCfg?.followSpeed ?? CAMERA_FOLLOW_SPEED)
      : (camCfg?.settleSpeed ?? CAMERA_SETTLE_SPEED);

    // Inertie du geste : la cible avance avant que le retard soit mesuré. Sa
    // vitesse monde est celle du geste réglée au zoom de base, quel que soit le
    // dézoom du moment : relâcher en plein dézoom ne freine donc pas le canvas.
    if (following && (velocity.x !== 0 || velocity.y !== 0)) {
      const k = (delta * 1000 * baseZoom) / Math.max(0.05, camera.zoom);
      rc.camera.targetX += velocity.x * k;
      rc.camera.targetY += velocity.y * k;
      const decay = Math.exp(friction * delta);
      velocity.x *= decay;
      velocity.y *= decay;
      if (Math.abs(velocity.x) < VELOCITY_EPSILON && Math.abs(velocity.y) < VELOCITY_EPSILON) {
        velocity.x = 0;
        velocity.y = 0;
      }
    }

    // Dézoom en mouvement rapide, lié au retard de la caméra sur sa cible : à
    // l'arrêt le retard est nul et le zoom est exactement celui de base, sans
    // animation de fin (cf. camera-dezoom.ts).
    const lag = Math.hypot(
      rc.camera.targetX - camera.position.x,
      rc.camera.targetY - camera.position.y,
    );
    const speed = cameraScreenSpeed(lag, camera.zoom, rate * (studio?.speed ?? 1));
    const targetDezoom = dezoomForSpeed(
      speed,
      camCfg?.speedDezoom ?? 0,
      Math.max(200, camCfg?.speedDezoomRef ?? 1800),
    );
    rc.camera.dezoom = stepDezoom(
      rc.camera.dezoom,
      targetDezoom,
      Math.max(1, camCfg?.speedDezoomAttack ?? 30),
      effDelta,
    );
    const zoomBefore = camera.zoom;
    const zoomAfter = baseZoom * (1 - rc.camera.dezoom);
    if (Math.abs(zoomAfter - zoomBefore) > 1e-6) {
      // Le zoom pivote autour du pointeur : le point qu'on tient reste sous le doigt
      // au lieu de glisser vers le centre. Caméra et cible bougent ensemble, le
      // retard (donc le dézoom) n'en est pas modifié. Le recentrage vise une
      // tuile précise : il ne se décale pas.
      if (following && rc.pointer.seen && (camCfg?.dezoomAnchor ?? true) && screenSize) {
        const shift = anchorShift(
          rc.pointer.x - ((screenSize.left ?? 0) + screenSize.width / 2),
          -(rc.pointer.y - ((screenSize.top ?? 0) + screenSize.height / 2)),
          zoomBefore,
          zoomAfter,
        );
        camera.position.x += shift.x;
        camera.position.y += shift.y;
        rc.camera.targetX += shift.x;
        rc.camera.targetY += shift.y;
      }
      camera.zoom = zoomAfter;
      camera.updateProjectionMatrix();
    }
    rc.liveZoom = camera.zoom;

    camera.position.x = dampTowards(camera.position.x, rc.camera.targetX, rate, effDelta);
    camera.position.y = dampTowards(camera.position.y, rc.camera.targetY, rate, effDelta);
    return;
  }

  // Hors repos le zoom suit la courbe : le dézoom en mouvement repart de zéro.
  rc.camera.dezoom = 0;

  // ── Transition : la courbe s'applique telle quelle ──────────────────────
  rc.camera.settleZoom = dampTowards(rc.camera.settleZoom, 1, SETTLE_DECAY_SPEED, effDelta);
  const appliedZoom = curveZoom * rc.camera.settleZoom;
  if (Math.abs(camera.zoom - appliedZoom) > 0.00001) {
    camera.zoom = appliedZoom;
    camera.updateProjectionMatrix();
  }

  rc.camera.settleX = dampTowards(rc.camera.settleX, 0, SETTLE_POS_DECAY_SPEED, effDelta);
  rc.camera.settleY = dampTowards(rc.camera.settleY, 0, SETTLE_POS_DECAY_SPEED, effDelta);
  camera.position.x = curveX + rc.camera.settleX;
  camera.position.y = curveY + rc.camera.settleY;

  const exitEnd = config.exit.start + config.exit.duration + config.cameraReturnDelay;
  const returned =
    (tr.phase === "returning" && tr.t >= exitEnd) ||
    (tr.phase === "playing" && tr.rewinding && tr.rewindU >= 1);
  if (returned) {
    tr.rewinding = false;
    tr.rewindU = 0;
    tr.returnFrom = null;
    // La courbe a déjà ramené la caméra au repos : on se contente de recaler
    // la cible du pan sur ce que la courbe vient de produire.
    camera.zoom = baseZoom;
    camera.updateProjectionMatrix();
    camera.position.x = curveX;
    camera.position.y = curveY;
    rc.camera.targetX = curveX;
    rc.camera.targetY = curveY;
    tr.phase = "idle";
    tr.t = 0;
    tr.targetIndex = -1;
    tr.columnScrollY = 0;
    tr.targetColumnScrollY = 0;
    rc.camera.settleX = 0;
    rc.camera.settleY = 0;
    rc.camera.settleZoom = 1;
    rc.camera.lastPhase = "idle";
    rc.repulsor.active = false;
    rc.repulsor.pointIndex = -1;
    sampleTransition(config, tr, frame);
    onReturnComplete?.();
  }
}

const positiveMod = (n: number, m: number) => ((n % m) + m) % m;

/** `#rrggbb` → [r, g, b] (repli : encre bleutée). */
function hexToRgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return [27, 42, 74];
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * Fond de points : une trame CSS ancrée dans le monde, qui suit la caméra
 * (position et zoom), comme un plan de travail sur lequel les artifacts sont
 * posés. Elle s'estompe avec la mosaïque quand un artifact s'ouvre.
 */
function updateBackgroundDots(
  surface: HTMLElement | null,
  bg: BackgroundParams,
  camera: OrthographicCamera,
  size: { width: number; height: number },
  fade: number,
  cache: { current: { image: string; size: string; position: string } },
) {
  if (!surface) return;
  const opacity = bg.dotOpacity * fade;
  if (!bg.dots || opacity < 0.003) {
    if (cache.current.image !== "none") {
      surface.style.backgroundImage = "none";
      cache.current.image = "none";
    }
    return;
  }
  const spacing = Math.max(8, bg.dotSpacing * camera.zoom);
  const ox = positiveMod(size.width / 2 - camera.position.x * camera.zoom * bg.parallax, spacing) - spacing / 2;
  const oy = positiveMod(size.height / 2 + camera.position.y * camera.zoom * bg.parallax, spacing) - spacing / 2;
  const [r, g, b] = hexToRgb(bg.dotColor);
  const radius = Math.max(0.3, bg.dotSize / 2);
  const solid = `rgb(${r} ${g} ${b} / ${opacity.toFixed(3)})`;
  const image = `radial-gradient(circle at 50% 50%, ${solid} 0, ${solid} ${radius}px, rgb(${r} ${g} ${b} / 0) ${radius + 0.8}px)`;
  const sizeCss = `${spacing.toFixed(2)}px ${spacing.toFixed(2)}px`;
  const positionCss = `${ox.toFixed(2)}px ${oy.toFixed(2)}px`;
  if (cache.current.image !== image) {
    surface.style.backgroundImage = image;
    cache.current.image = image;
  }
  if (cache.current.size !== sizeCss) {
    surface.style.backgroundSize = sizeCss;
    cache.current.size = sizeCss;
  }
  if (cache.current.position !== positionCss) {
    surface.style.backgroundPosition = positionCss;
    cache.current.position = positionCss;
  }
}

function CameraRig({
  debug,
  runtime,
  velocity,
  onTextReveal,
  onNavbarReveal,
  onReturnComplete,
}: {
  debug: PlayDebugRef;
  runtime: PlayRuntimeRef;
  velocity: RefObject<{ x: number; y: number }>;
  onTextReveal?: () => void;
  onNavbarReveal?: () => void;
  onReturnComplete?: () => void;
}) {
  const prevCamPosRef = useRef({ x: 0, y: 0, initialized: false });
  const blurSmoothedRef = useRef({ x: 0, y: 0 });
  const bgCacheRef = useRef({ image: "", size: "", position: "" });

  // Priorité -1 : l'échantillonnage de la timeline doit précéder tous les autres
  // `useFrame`, qui lisent le frame qu'il vient de remplir. Une priorité négative
  // ordonne sans basculer r3f en rendu manuel (seul un `> 0` le ferait).
  useFrame((state, delta) => {
    // Lissage des coins : un seul uniform partagé par tous les shaders, plus la
    // variable CSS qui règle l'exposant des coins DOM (corner-shape).
    const cornerSmoothing = debug.current.plane.cornerSmoothing;
    if (CORNER_SMOOTHING.value !== cornerSmoothing) {
      CORNER_SMOOTHING.value = cornerSmoothing;
      document.documentElement.style.setProperty(
        "--da-corner-k",
        (1 + Math.min(1, cornerSmoothing / 0.6)).toFixed(3),
      );
    }

    // DA : rayon des pixels, pixels de la nav et du panel (variables CSS, écrites seulement quand elles changent).
    const da = debug.current.da;
    const rootStyle = document.documentElement.style;
    // Les reflets irisés pèsent moins que le gris à opacité égale : leur force reçoit un gain.
    const navGain = daIridGain(da.navIrid);
    const daVars: [string, string][] = [
      ["--da-radius", `${Math.round(da.pixelRadius * 1000) / 10}%`],
      ["--da-nav-irid", String(da.navIrid)],
      ["--da-nav-wave", String(Math.round(da.navWave * navGain * 1000) / 1000)],
      ["--da-cell", `${da.navPixelSize}rem`],
      ["--da-nav-rest", String(Math.round(da.navRest * navGain * 1000) / 1000)],
      ["--ld-irid", String(da.loaderIrid)],
      ["--ld-strength", String(Math.round(da.loaderStrength * daIridGain(da.loaderIrid) * 1000) / 1000)],
      ["--pg-size", `${da.panelPixelSize}rem`],
      ["--da-period", `${da.navDriftPeriod}s`],
      ["--da-hover-dur", `${da.navHoverDuration}s`],
      ["--da-hover-spread", `${da.navHoverSpread}s`],
    ];
    for (const [name, value] of daVars) {
      if (rootStyle.getPropertyValue(name) !== value) rootStyle.setProperty(name, value);
    }

    const cam = state.camera as OrthographicCamera;
    stepCamera(
      cam,
      runtime.current,
      velocity.current,
      debug.current.pan.friction,
      debug.current.camera.zoom,
      debug.current.transition,
      delta,
      debug.current.studio,
      state.size,
      onTextReveal,
      onReturnComplete,
      onNavbarReveal,
      debug.current.camera,
    );

    updateBackgroundDots(
      document.getElementById("play-surface"),
      debug.current.background,
      cam,
      state.size,
      runtime.current.transition.frame.mosaicOpacity,
      bgCacheRef,
    );

    // Vélocité instantanée de la caméra pour le flou de mouvement global
    if (!prevCamPosRef.current.initialized) {
      prevCamPosRef.current = { x: cam.position.x, y: cam.position.y, initialized: true };
    }

    const camVx = delta > 0 ? (cam.position.x - prevCamPosRef.current.x) / delta : 0;
    const camVy = delta > 0 ? (cam.position.y - prevCamPosRef.current.y) / delta : 0;
    prevCamPosRef.current.x = cam.position.x;
    prevCamPosRef.current.y = cam.position.y;

    // Vitesse à l'écran (px/s), lissée : elle ne règle pas le zoom (qui lit le
    // retard de la caméra) mais dit à la grille que la caméra bouge, pour qu'elle
    // relance le survol. Hors repos (transition en cours) elle reste nulle.
    const rcur = runtime.current;
    const screenSpeed =
      rcur.transition.phase === "idle" ? Math.hypot(camVx, camVy) * cam.zoom : 0;
    const speedK =
      1 - Math.exp(-delta * (screenSpeed > rcur.cameraSpeed ? CAMERA_SPEED_RISE : CAMERA_SPEED_FALL));
    rcur.cameraSpeed += (screenSpeed - rcur.cameraSpeed) * speedK;

    const camCfg = debug.current.camera;
    let targetBlurX = 0;
    let targetBlurY = 0;

    if (camCfg.motionBlur) {
      const speed = Math.hypot(camVx, camVy);
      const strength = camCfg.motionBlurStrength ?? 1.0;
      const maxBlur = camCfg.motionBlurMax ?? 0.08;
      // Normaliser par rapport à la taille d'une tuile standard (~400px)
      const normSpeed = speed / 400;
      const blurMag = Math.min(maxBlur, normSpeed * 0.0035 * strength);
      if (speed > 1e-4) {
        // Le flou s'étire dans le sens inverse du déplacement de la caméra (traînée apparente)
        targetBlurX = (-camVx / speed) * blurMag;
        targetBlurY = (-camVy / speed) * blurMag;
      }
    }

    const smoothing = 20;
    blurSmoothedRef.current.x +=
      (targetBlurX - blurSmoothedRef.current.x) * Math.min(1, delta * smoothing);
    blurSmoothedRef.current.y +=
      (targetBlurY - blurSmoothedRef.current.y) * Math.min(1, delta * smoothing);

    if (Math.abs(blurSmoothedRef.current.x) < 0.0004) blurSmoothedRef.current.x = 0;
    if (Math.abs(blurSmoothedRef.current.y) < 0.0004) blurSmoothedRef.current.y = 0;

    if (!runtime.current.cameraBlur) {
      runtime.current.cameraBlur = { x: 0, y: 0 };
    }
    runtime.current.cameraBlur.x = blurSmoothedRef.current.x;
    runtime.current.cameraBlur.y = blurSmoothedRef.current.y;
  }, -1);

  return null;
}

/** Une frame de l'entrée / sortie (top-level, cf. `react-hooks/immutability`). */
function tickPagePresence(
  page: PagePresenceState,
  params: PagePresenceParams,
  target: 0 | 1,
  delta: number,
  reduced: boolean,
  el: HTMLDivElement | null,
  active: boolean,
) {
  page.target = target;
  // Un onglet en arrière-plan rend des frames très espacées : on borne le pas.
  stepPresence(page, params, Math.min(delta, 0.05), reduced);
  if (el) {
    const o = surfaceOpacity(page.presence, active);
    const next = o >= 0.999 ? "" : o.toFixed(3);
    if (el.style.opacity !== next) el.style.opacity = next;
  }
  return page.presence;
}

/**
 * Fait vivre l'entrée et la sortie de la page (cf. `page-presence.ts`) : avance
 * `runtime.page.presence` vers sa cible, écrit l'opacité de la surface à chaque frame
 * (sans re-render) et prévient quand la sortie est jouée, pour couper le rendu.
 */
/** Ce que le driver lit à chaque frame, écrit par PlayCanvas dans un effet de layout. */
type PagePresenceInput = { active: boolean; target: 0 | 1 };

function PagePresenceDriver({
  debug,
  runtime,
  input,
  surfaceRef,
  onHidden,
}: {
  debug: PlayDebugRef;
  runtime: PlayRuntimeRef;
  /**
   * Une ref, pas des props : le Canvas rend ses enfants dans son propre reconciler,
   * un rendu plus tard. Avec des props, les premières frames après un changement de
   * route lisaient encore l'ancienne page (sortie qui démarrait en retard, ou surface
   * masquée juste après être revenu sur /play).
   */
  input: RefObject<PagePresenceInput>;
  surfaceRef: RefObject<HTMLDivElement | null>;
  onHidden: () => void;
}) {
  const reduced = useRef(false);
  useEffect(() => {
    reduced.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);
  useFrame((_, delta) => {
    const { active, target } = input.current;
    const presence = tickPagePresence(
      runtime.current.page,
      debug.current.page,
      target,
      delta,
      reduced.current,
      surfaceRef.current,
      active,
    );
    if (!active && presence <= 0) onHidden();
  });
  return null;
}

export function PlayCanvas({
  artifacts,
  composition = null,
  active = true,
}: {
  artifacts: PlayArtifact[];
  /** Composition posée dans /play/edit ; sans elle, placement automatique. */
  composition?: PlayComposition | null;
  /**
   * /play est la page affichée. En quittant la page, la scène joue sa sortie (les
   * cartes « dépoppent », la surface s'efface par-dessus la page qui arrive), puis le
   * canvas reste monté (la scène 3D n'est jamais recréée) mais invisible, sans rendu
   * et sans écouteurs. Au retour, les cartes « repoppent » sur la scène gardée.
   */
  active?: boolean;
}) {
  const activeRef = useRef(active);
  const surfaceRef = useRef<HTMLDivElement>(null);
  // `shown` suit `active` à l'ouverture et retombe une fois la sortie jouée : pendant
  // la sortie, la surface reste visible et la scène rendue.
  const [shown, setShown] = useState(active);
  const [seenActive, setSeenActive] = useState(active);
  if (active !== seenActive) {
    setSeenActive(active);
    if (active) setShown(true);
  }
  const presenceInput = useRef<PagePresenceInput>({ active, target: 0 });
  // Masquer seulement si /play n'est toujours pas la page à cet instant.
  const handleHidden = useCallback(() => {
    if (!presenceInput.current.active) setShown(false);
  }, []);
  const debug = useRef<PlayDebugState>({
    plane: {
      radius: PLANE_RADIUS,
      cornerSmoothing: CORNER_SMOOTHING_DEFAULT,
      rotationRange: 1.5,
    },
    indicator: { fadeSpeed: INDICATOR_FADE_SPEED, moveSpeed: INDICATOR_MOVE_SPEED },
    camera: {
      zoom: CAMERA_ZOOM,
      motionBlur: CAMERA_MOTION_BLUR_ENABLED,
      motionBlurStrength: CAMERA_MOTION_BLUR_STRENGTH,
      motionBlurMax: CAMERA_MOTION_BLUR_MAX,
      speedDezoom: 0.16,
      speedDezoomRef: 5000,
      speedDezoomAttack: 200,
      dezoomAnchor: true,
      cursorTrail: 0.2,
      cursorTrailLife: 160,
      followSpeed: CAMERA_FOLLOW_SPEED,
      settleSpeed: CAMERA_SETTLE_SPEED,
      wheelSpeed: 1,
    },
    cursor: { ...CURSOR_DEFAULTS },
    background: composition
      ? {
          ...BACKGROUND_DEFAULTS,
          dots: composition.dots.enabled,
          dotSize: composition.dots.size,
          dotSpacing: composition.dots.spacing,
          dotOpacity: composition.dots.opacity,
        }
      : { ...BACKGROUND_DEFAULTS },
    shadow: { ...SHADOW_DEFAULTS },
    style: { name: "prism" },
    hover: { ...HOVER_DEFAULTS },
    shards: { ...SHARD_DEFAULTS },
    da: { ...DA_DEFAULTS },
    gravity: { ...GRAVITY_DEFAULTS },
    useComposition: true,
    pan: {
      dragThreshold: DRAG_THRESHOLD,
      velocityWindowMs: VELOCITY_WINDOW_MS,
      friction: INERTIA_FRICTION,
    },
    physics: { ...PHYSICS_DEFAULTS },
    transition: cloneTransitionConfig(DEFAULT_TRANSITION_CONFIG),
    fisheye: { ...FISHEYE_DEFAULTS },
    overlay: { ...OVERLAY_DEFAULTS },
    studio: { ...STUDIO_DEFAULTS },
    page: { ...PAGE_PRESENCE_DEFAULTS },
  });

  const runtime = useRef<PlayRuntimeState>({
    selected: 0,
    selectedPos: { x: 0, y: 0 },
    hovered: null,
    hoveredPos: null,
    camera: { targetX: 0, targetY: 0, mode: "follow", settleX: 0, settleY: 0, settleZoom: 1, lastPhase: "idle", dezoom: 0 },
    pointer: { x: 0, y: 0, seen: false },
    cameraSpeed: 0,
    liveZoom: CAMERA_ZOOM,
    page: { presence: 0, target: 0 },
    hoverInfo: { hov: 0, wave: 0 },
    debugHoverUntil: 0,
    cameraBlur: { x: 0, y: 0 },
    indicatorTarget: {
      x: 0,
      y: 0,
      width: GRAVITY_DEFAULTS.maxWidth,
      height: GRAVITY_DEFAULTS.maxHeight,
    },
    repulsor: {
      active: false,
      pointIndex: -1,
      x: 0,
      y: 0,
    },
    transition: {
      phase: "idle",
      t: 0,
      selectProgress: 0,
      targetIndex: -1,
      textRevealed: false,
      navbarRevealed: false,
      columnScrollY: 0,
      targetColumnScrollY: 0,
      isSnapping: false,
      ready: false,
      wall: 0,
      loop: 0,
      holding: false,
      rewinding: false,
      deckPullRaw: 0,
      deckPullShown: 0,
      deckInputAt: 0,
      deckLockUntil: 0,
      deckAim: { x: 0, y: 1 },
      deckAimCommit: { x: 0, y: 1 },
      deckDrag: { x: 0, y: 0 },
      deckDragging: false,
      deckPullCommit: 1,
      rewindU: 0,
      rewindFromT: 0,
      rewindFromDeck: 0,
      keepOther: false,
      deckFreeze: null,
      deckFx: { intensity: 0, cx: 0, cy: 0, w: 0, h: 0, url: "", kind: "image" },
      deckTop: { cx: 0, cy: 0, w: 0, h: 0, url: "", kind: "image" },
      passed: false,
      releaseAt: null,
      arrivalWait: 0,
      arrivalSpan: 0,
      returnFrom: null,
      frame: createTransitionFrame(),
    },
  });
  const velocity = useRef({ x: 0, y: 0 });
  const dragMoved = useRef(false);
  const initializedTileRef = useRef<boolean | null>(null);

  const [gravityParams, setGravityParams] = useState<GravityParams>(() => ({
    ...GRAVITY_DEFAULTS,
  }));
  const handleLayoutChange = useCallback(() => {
    setGravityParams({ ...debug.current.gravity });
  }, []);

  const handleResetTransition = useCallback(() => {
    applyResetTransition(runtime.current);
  }, []);

  const [textLayoutRev, setTextLayoutRev] = useState(0);
  const handleTextLayoutChange = useCallback(() => setTextLayoutRev((r) => r + 1), []);

  const [viewport, setViewport] = useState(() => {
    if (typeof window !== "undefined") {
      return { width: window.innerWidth, height: window.innerHeight };
    }
    return { width: 1920, height: 1080 };
  });
  const isDesktop = viewport.width >= 1024 && viewport.width >= viewport.height;
  useEffect(() => {
    function measure() {
      setViewport({ width: window.innerWidth, height: window.innerHeight });
    }
    measure();
    let timer: ReturnType<typeof setTimeout> | undefined;
    function onResize() {
      clearTimeout(timer);
      timer = setTimeout(measure, 150);
    }
    window.addEventListener("resize", onResize);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  const [showDebug, setShowDebug] = useState(false);
  useEffect(() => {
    function checkHash() {
      setShowDebug(window.location.hash === "#debug");
    }
    checkHash();
    window.addEventListener("hashchange", checkHash);
    return () => window.removeEventListener("hashchange", checkHash);
  }, []);

  // Avec #debug, expose l'état à la console (window.__play) pour inspecter ou piloter la scène.
  useEffect(() => {
    if (!showDebug) return;
    Object.assign(window, { __play: { runtime: runtime.current, debug: debug.current } });
    return () => {
      Reflect.deleteProperty(window, "__play");
    };
  }, [showDebug]);

  const [dynamicRatios, setDynamicRatios] = useState<Record<string, number>>({});

  const media = useMemo(() => artifacts.map(resolveArtifactMedia), [artifacts]);
  const artifactIds = useMemo(() => artifacts.map((a) => a._id), [artifacts]);
  const compositionScales = useMemo(
    () => maxScaleByArtifact(composition, artifactIds),
    [composition, artifactIds],
  );

  // Nombre de médias de chaque artifact, récupéré avec la liste au chargement de /play :
  // la pastille du survol n'a donc rien à attendre ni à demander.
  const mediaCounts = useMemo(() => artifacts.map((a) => a.mediaCount), [artifacts]);
  const hoverCountPillRef = useRef<HTMLDivElement>(null);
  const hoverCountLabelRef = useRef<HTMLSpanElement>(null);

  // Détection dynamique du ratio réel des vidéos pour rattraper immédiatement
  // tout nouvel asset vidéo dont le ratio différerait ou ne serait pas encore en cache.
  useEffect(() => {
    media.forEach((m) => {
      if (m.kind === "video" && m.url) {
        const v = document.createElement("video");
        v.preload = "metadata";
        v.src = m.url;
        v.onloadedmetadata = () => {
          if (v.videoWidth && v.videoHeight) {
            const actualRatio = v.videoWidth / v.videoHeight;
            if (Math.abs(m.ratio - actualRatio) > 0.02) {
              setDynamicRatios((prev) => {
                if (prev[m.url] && Math.abs(prev[m.url] - actualRatio) < 0.01) return prev;
                return { ...prev, [m.url]: actualRatio };
              });
            }
          }
        };
      }
    });
  }, [media]);

  const ratios = useMemo(
    () =>
      media.map((m) => {
        if (m.kind === "video" && dynamicRatios[m.url]) {
          return dynamicRatios[m.url];
        }
        return m.ratio;
      }),
    [media, dynamicRatios],
  );
  const mediaKinds = useMemo(() => media.map((m) => m.kind), [media]);

  const [tile, setTile] = useState<LayoutTile | null>(null);
  const [isCalculated, setIsCalculated] = useState(false);
  const [selectedArtifactIndex, setSelectedArtifactIndex] = useState<number | null>(null);
  const [selectedArtifactDetail, setSelectedArtifactDetail] = useState<ArtifactDetail | null>(null);
  const [principalPoint, setPrincipalPoint] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const [isDetailVisible, setIsDetailVisible] = useState(false);
  const [isNavbarVisible, setIsNavbarVisible] = useState(false);
  const [apiStatus, setApiStatus] = useState<"idle" | "fetching" | "ready" | "error">("idle");
  // Carte qu'une tuile garde après qu'on a quitté son projet, par index d'artifact : la tuile la montre à la
  // place de son premier média et rouvrir le projet démarre le deck dessus. `SecondaryGalleryPlanes` la
  // signale au début du retour ; elle reste jusqu'au rechargement de la page.
  const [covers, setCovers] = useState<Record<number, TileCover | undefined>>({});
  const coversRef = useRef(covers);
  useEffect(() => {
    coversRef.current = covers;
  }, [covers]);
  /** Média sur lequel le deck démarre à l'ouverture d'un artifact : sa couverture, sinon son premier média. */
  const startDeckOf = useCallback(
    (artifactIndex: number | undefined) =>
      artifactIndex === undefined ? 0 : (coversRef.current[artifactIndex]?.mediaIndex ?? 0),
    [],
  );


  useEffect(() => {
    const idle = selectedArtifactIndex === null;
    const slug = selectedArtifactIndex !== null ? artifacts[selectedArtifactIndex]?.slug : null;
    runtime.current.transition.ready = idle ? false : !slug || apiStatus === "ready" || apiStatus === "error";
  }, [apiStatus, selectedArtifactIndex, artifacts]);

  const selectionToken = useRef(0);

  const handleStartSelect = useCallback(
    (artifactIndex: number, point?: { x: number; y: number; width: number; height: number }) => {
      if (point) setPrincipalPoint(point);
      setSelectedArtifactIndex(artifactIndex);
      const artifact = artifacts[artifactIndex];
      const token = ++selectionToken.current;
      if (artifact?.slug) {
        setApiStatus("fetching");
        const startedAt = performance.now();
        preloadArtifact(artifact.slug)
          .then(async (data) => {
            // Debug : rallonge artificiellement le chargement pour observer l'attente.
            const extra =
              debug.current.transition.simulatedLoadMs - (performance.now() - startedAt);
            if (extra > 0) await new Promise((resolve) => setTimeout(resolve, extra));
            if (token !== selectionToken.current) return;
            if (data) {
              setSelectedArtifactDetail(data);
              setApiStatus("ready");
            } else {
              setApiStatus("error");
            }
          })
          .catch(() => {
            if (token !== selectionToken.current) return;
            setApiStatus("error");
          });
      }
    },
    [artifacts],
  );

  /**
   * Début du retour : la carte du dessus devient la couverture de la tuile du projet ouvert (`null` : aucune,
   * la tuile retrouve son premier média). Le premier média n'est pas une couverture, c'est la tuile d'origine.
   */
  const handleKeepCover = useCallback(
    (cover: TileCover | null) => {
      if (selectedArtifactIndex === null) return;
      setCovers((prev) => {
        const current = prev[selectedArtifactIndex];
        if (!cover || cover.mediaIndex === 0) {
          if (!current) return prev;
          const next = { ...prev };
          delete next[selectedArtifactIndex];
          return next;
        }
        if (current && current.mediaIndex === cover.mediaIndex && current.url === cover.url) return prev;
        return { ...prev, [selectedArtifactIndex]: cover };
      });
    },
    [selectedArtifactIndex],
  );

  /** Front montant de la piste de texte : le panneau de détail apparaît. */
  const handleTextReveal = useCallback(() => {
    setIsDetailVisible(true);
  }, []);

  /** Front montant de la navbar : elle change un peu avant la fin du rouleau. */
  const handleNavbarReveal = useCallback(() => {
    setIsNavbarVisible(true);
  }, []);

  const { setProject, clearProject } = useActionBar();

  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  // Sortie jouée, surface masquée : on referme tout sans animation (le rendu est en
  // pause, une animation de retour ne pourrait pas se jouer) pour retrouver /play au
  // repos. Pendant la sortie, la scène reste telle quelle : c'est elle qui s'en va.
  useEffect(() => {
    if (shown) return;
    selectionToken.current++;
    const rc = runtime.current;
    rc.transition.phase = "idle";
    rc.transition.t = 0;
    rc.transition.rewinding = false;
    rc.transition.holding = false;
    rc.transition.targetIndex = -1;
    rc.transition.columnScrollY = 0;
    rc.transition.targetColumnScrollY = 0;
    rc.transition.deckPullRaw = 0;
    rc.transition.deckPullShown = 0;
    rc.transition.deckDragging = false;
    rc.repulsor.active = false;
    rc.repulsor.pointIndex = -1;
    rc.hovered = null;
    rc.hoveredPos = null;
    rc.camera.lastPhase = "idle";
    rc.camera.settleX = 0;
    rc.camera.settleY = 0;
    rc.camera.settleZoom = 1;
    rc.cameraSpeed = 0;
    setIsDetailVisible(false);
    setIsNavbarVisible(false);
    setSelectedArtifactDetail(null);
    setPrincipalPoint(null);
    setSelectedArtifactIndex(null);
    setApiStatus("idle");
    clearProject();
  }, [shown, clearProject]);

  const handleCloseDetail = useCallback(() => {
    selectionToken.current++;
    setIsDetailVisible(false);
    setIsNavbarVisible(false);
    clearProject();
    applyResetTransition(runtime.current);
  }, [clearProject]);

  const handleReturnComplete = useCallback(() => {
    setIsNavbarVisible(false);
    setSelectedArtifactDetail(null);
    setPrincipalPoint(null);
    setSelectedArtifactIndex(null);
    setApiStatus("idle");
    runtime.current.transition.columnScrollY = 0;
    runtime.current.transition.targetColumnScrollY = 0;
  }, []);

  // Le bouton retour (avec le nom de l'artifact) est là dès le clic : il annule
  // l'entrée en cours, ou ferme la vue détail.
  const selectedTitle =
    selectedArtifactIndex !== null
      ? selectedArtifactDetail?.title || artifacts[selectedArtifactIndex]?.title || "Artifact"
      : null;
  const selectedLink = selectedArtifactDetail?.link ?? null;

  useEffect(() => {
    if (active && selectedTitle && runtime.current.transition.phase !== "returning") {
      setProject({ title: selectedTitle, redirectUrl: selectedLink, onBack: handleCloseDetail });
    } else {
      clearProject();
    }
    return () => {
      clearProject();
    };
  }, [active, selectedTitle, selectedLink, setProject, clearProject, handleCloseDetail]);

  const handleSimulateSelect = useCallback(() => {
    const rc = runtime.current;
    if (rc.transition.phase !== "idle") return;
    const selIndex = rc.selected >= 0 ? rc.selected : 0;
    startPlayback(rc, selIndex, startDeckOf(tile?.points[selIndex]?.artifactIndex));
    if (tile?.points[selIndex]) {
      handleStartSelect(tile.points[selIndex].artifactIndex, {
        ...tile.points[selIndex],
        x: rc.selectedPos.x,
        y: rc.selectedPos.y,
      });
    }
  }, [handleStartSelect, startDeckOf, tile]);

  const viewportAspect =
    gravityParams.targetAspect && gravityParams.targetAspect > 0
      ? gravityParams.targetAspect
      : (viewport.height > 0 ? viewport.width / viewport.height : 1.6);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      if (cancelled) return;
      // La composition posée à la main passe en premier ; l'algorithme reste le fallback.
      const computedTile =
        (debug.current.useComposition
          ? buildCompositionTile(composition, artifactIds, ratios)
          : null) ?? buildGravityTile(ratios, gravityParams, viewportAspect);
      setTile(computedTile);
      setIsCalculated(true);
    }, 16);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [ratios, gravityParams, viewportAspect, composition, artifactIds]);

  const textureUrls = useMemo(
    () =>
      media.map((m, i) => {
        if (m.kind === "video") return playMediaUrl(m.url);
        const { width } = containFit(ratios[i], gravityParams.maxWidth, gravityParams.maxHeight);
        // Une carte agrandie dans la composition demande une texture plus large.
        const scale = Math.min(4, compositionScales[i] ?? 1);
        return playMediaUrl(
          buildImageUrl(m.ref, null, null, null, {
            width: Math.round(width * scale * RETINA_MULTIPLIER),
          }),
        );
      }),
    [media, ratios, gravityParams, compositionScales],
  );

  const primaryMedia = useMemo(() => {
    if (selectedArtifactIndex === null) return null;
    return {
      url: textureUrls[selectedArtifactIndex] ?? "",
      kind: mediaKinds[selectedArtifactIndex] ?? "image",
      ratio: ratios[selectedArtifactIndex] ?? 1.5,
    };
  }, [selectedArtifactIndex, textureUrls, mediaKinds, ratios]);

  // Palettes (3 teintes) des médias de la pile ; le dégradé du side panel les
  // mélange en continu selon le poids de chaque carte visible.
  const deckWeightsRef = useRef<DeckWeight[]>([]);
  const palettesRef = useRef<Map<string, RGB[]>>(new Map());
  // Palette du média ouvert, relue chaque frame par les effets de l'ouverture.
  const primaryPaletteRef = useRef<RGB[] | null>(null);
  const primaryUrlRef = useRef<string | null>(null);
  const primaryKindRef = useRef<"image" | "video">("image");
  // Ratio du média ouvert quand la tuile ne le montre que rogné (sa couverture) : les éclats d'ouverture le suivent.
  const primaryCropRef = useRef<number | undefined>(undefined);

  // Éclats du deck : la carte qui part (ou qu'on tire) se décompose en morceaux.
  const deckShardSource = useCallback((): ShardSource | null => {
    const tr = runtime.current.transition;
    if (tr.phase !== "isolated" || tr.deckFx.intensity < 0.01) return null;
    return tr.deckFx;
  }, []);

  // Pixels de fond du pack ouvert : quelques éclats de la carte du dessus, très discrets, qui
  // dérivent derrière la pile pour donner une ambiance. La couche naît en fondu quand la pile
  // est en place, s'éteint au retour, et quand le média du dessus change elle s'éteint, prend
  // les couleurs du nouveau puis revient : les pixels ne sautent jamais d'une image à l'autre.
  const ambientRef = useRef({
    level: 0,
    at: 0,
    src: { intensity: 0, spread: 1, cx: 0, cy: 0, w: 0, h: 0, url: "", kind: "image" } as ShardSource,
  });
  const ambientParamsRef = useRef<ShardParams>({ ...SHARD_DEFAULTS });
  const ambientParams = useCallback((): ShardParams => {
    const cfg = debug.current.transition;
    const p = Object.assign(ambientParamsRef.current, debug.current.shards);
    p.count = Math.max(0, Math.round(cfg.ambientPixels ?? 0));
    p.maxSize = Math.max(1, cfg.ambientSize ?? 30);
    p.minSize = p.maxSize * 0.35;
    p.travel = cfg.ambientTravel ?? 140;
    p.speed = cfg.ambientSpeed ?? 0.12;
    p.opacity = cfg.ambientOpacity ?? 0.28;
    return p;
  }, [debug]);
  const ambientShardSource = useCallback((): ShardSource | null => {
    const tr = runtime.current.transition;
    const cfg = debug.current.transition;
    const a = ambientRef.current;
    const now = performance.now();
    const dt = a.at > 0 ? Math.min(0.1, (now - a.at) / 1000) : 0;
    a.at = now;
    const top = tr.deckTop;
    // La pile est en place : fin de l'ouverture (la carte a pris sa taille) ou vue détail, jamais en plein retour.
    const settled = tr.phase === "isolated" || (tr.phase === "playing" && tr.frame.reveal > 0.999);
    const open = settled && !tr.rewinding && top.url !== "" && (cfg.ambientPixels ?? 0) > 0;
    const swapping = open && a.src.url !== "" && top.url !== a.src.url && a.level > 0.01;
    const step = dt / Math.max(0.05, cfg.ambientFade ?? 1.2);
    a.level = open && !swapping ? Math.min(1, a.level + step) : Math.max(0, a.level - step * 2);
    if (open && !swapping) {
      a.src.cx = top.cx;
      a.src.cy = top.cy;
      a.src.w = top.w;
      a.src.h = top.h;
      a.src.url = top.url;
      a.src.kind = top.kind;
    }
    if (a.level < 0.01) return null;
    a.src.intensity = a.level * a.level * (3 - 2 * a.level);
    return a.src;
  }, [debug]);

  // Éclats de l'ouverture : la tuile ouverte se sépare en morceaux, du clic à la fin de la vague.
  const openShardSource = useCallback((): ShardSource | null => {
    const rc = runtime.current;
    const tr = rc.transition;
    const url = primaryUrlRef.current;
    if (tr.phase !== "playing" || !url || !tile) return null;
    const point = tile.points[tr.targetIndex >= 0 ? tr.targetIndex : rc.selected];
    if (!point) return null;
    return {
      intensity: tr.frame.fx,
      cx: rc.indicatorTarget.x,
      cy: rc.indicatorTarget.y,
      w: point.width * tr.frame.tileScale,
      h: point.height * tr.frame.tileScale,
      url,
      kind: primaryKindRef.current,
      mapRatio: primaryCropRef.current,
    };
  }, [tile]);
  const [panelEl, setPanelEl] = useState<HTMLElement | null>(null);
  // Les trois couleurs de la page ouverte : le hook les tient à jour, les pixels du coin bas droit les lisent.
  const panelPaletteRef = useRef<RGB[]>(PANEL_FALLBACK);
  usePanelGradient(panelEl, panelPaletteRef, deckWeightsRef, palettesRef, debug);

  const loadPalette = useCallback((media: { url: string; kind: "image" | "video" }) => {
    if (palettesRef.current.has(media.url)) return;
    if (media.kind === "image") {
      paletteFromImageUrl(media.url).then((p) => {
        if (p) {
          palettesRef.current.set(media.url, p);
          if (media.url === primaryUrlRef.current) primaryPaletteRef.current = p;
        }
      });
      return;
    }
    let attempts = 0;
    const sample = () => {
      const video = getSharedVideoElement(media.url);
      const p = video ? paletteFromVideo(video) : null;
      if (p) palettesRef.current.set(media.url, p);
      else if (attempts++ < 10) setTimeout(sample, 300);
    };
    sample();
  }, []);

  useEffect(() => {
    palettesRef.current = new Map();
    // Le média ouvert est la couverture de la tuile quand elle en a une (cf. `covers`) : c'est elle que les
    // éclats d'ouverture découpent et dont le panneau prend les couleurs. Le deck, lui, garde le premier média
    // du projet (`primaryMedia`) comme média 0 de son anneau.
    const cover = selectedArtifactIndex !== null ? coversRef.current[selectedArtifactIndex] : undefined;
    const opened = cover ?? primaryMedia;
    primaryUrlRef.current = opened?.url ?? null;
    primaryKindRef.current = opened?.kind ?? "image";
    primaryCropRef.current = cover?.ratio;
    primaryPaletteRef.current = null;
    if (opened) loadPalette({ url: opened.url, kind: opened.kind });
  }, [primaryMedia, selectedArtifactIndex, loadPalette]);

  useEffect(() => {
    if (!tile || tile.points.length === 0) return;
    const rc = runtime.current;
    if (!initializedTileRef.current || rc.selected < 0 || rc.selected >= tile.points.length) {
      initializedTileRef.current = true;
      const origin = tile.points[tile.originIndex];
      rc.selected = tile.originIndex;
      rc.hovered = null;
      rc.hoveredPos = null;
      const ox = origin ? origin.x : 0;
      const oy = origin ? origin.y : 0;
      rc.selectedPos = { x: ox, y: oy };
      rc.camera = { targetX: ox, targetY: oy, mode: "follow", settleX: 0, settleY: 0, settleZoom: 1, lastPhase: "idle", dezoom: 0 };
      if (origin) {
        rc.indicatorTarget = { x: ox, y: oy, width: origin.width, height: origin.height };
      }
    }
  }, [tile]);

  // ── Préchargement DOM & Drei des textures (mosaïque et galeries de détail) ─
  const [loaded, setLoaded] = useState(0);

  // Rassemble les médias visibles de la mosaïque principale pour le loader initial
  const allMediaToPreload = useMemo(() => {
    const list: { url: string; kind: "image" | "video" }[] = [];
    const seen = new Set<string>();

    textureUrls.forEach((url, i) => {
      if (url && !seen.has(url)) {
        seen.add(url);
        list.push({ url, kind: mediaKinds[i] ?? "image" });
      }
    });

    return list;
  }, [textureUrls, mediaKinds]);

  const total = allMediaToPreload.length;

  useEffect(() => {
    if (total === 0) return;
    let cancelled = false;
    let count = 0;
    const elements: (HTMLImageElement | HTMLVideoElement)[] = [];

    function bump() {
      if (cancelled) return;
      count += 1;
      setLoaded(count);
    }

    allMediaToPreload.forEach((m) => {
      if (m.kind === "video") {
        const video = document.createElement("video");
        video.crossOrigin = "anonymous";
        video.preload = "auto";
        video.muted = true;
        video.playsInline = true;
        video.src = m.url;
        let fired = false;
        const onDone = () => {
          if (fired) return;
          fired = true;
          bump();
        };
        video.onloadeddata = onDone;
        video.onerror = onDone;
        setTimeout(onDone, 1800);
        elements.push(video);
        return;
      }
      try {
        useTexture.preload(m.url);
      } catch {}
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = img.onerror = bump;
      img.src = m.url;
      elements.push(img);
    });

    return () => {
      cancelled = true;
      for (const el of elements) {
        if (el instanceof HTMLImageElement) {
          el.onload = null;
          el.onerror = null;
        } else if (el instanceof HTMLVideoElement) {
          el.onloadeddata = null;
          el.onerror = null;
        }
      }
    };
  }, [allMediaToPreload, total]);

  const isReady =
    isCalculated &&
    tile !== null &&
    tile.points.length > 0 &&
    total > 0 &&
    loaded >= total;

  // Route et scène prêtes, lues par le driver à la frame suivante (avant elle : effet
  // de layout). En arrivant sur /play, la surface est pleine tout de suite : la frame
  // suivante peut tarder (rendu repris, textures), les cartes poppent dès qu'elle vient.
  useLayoutEffect(() => {
    presenceInput.current.active = active;
    presenceInput.current.target = active && isReady ? 1 : 0;
    if (active && surfaceRef.current) surfaceRef.current.style.opacity = "";
  }, [active, isReady]);

  // Quitter /play avant que le canvas existe : il n'y a pas de sortie à jouer.
  const canvasMounted = isCalculated && tile !== null && tile.points.length > 0;
  if (!active && !canvasMounted && shown) setShown(false);

  // ── Pan : molette + drag, avec inertie à la relâche ──────────────────────
  useEffect(() => {
    // Geste de molette en cours (cf. `onWheel`, vue détail).
    const wheel = { lastAt: 0, lastMag: 0, lastSign: 0, spent: false };
    let dragging = false;
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let lastY = 0;
    const recent: { x: number; y: number; t: number }[] = [];

    // Position du pointeur, pour viser la carte et l'incliner (même hors drag).
    function trackPointer(e: PointerEvent) {
      if (!activeRef.current) return;
      runtime.current.pointer.x = e.clientX;
      runtime.current.pointer.y = e.clientY;
      runtime.current.pointer.seen = true;
    }

    function onWheel(e: WheelEvent) {
      // Hors /play, la molette appartient aux autres pages.
      if (!activeRef.current) return;
      e.preventDefault();

      // Le contrôle du zoom est interdit à l'utilisateur (pinch trackpad Mac ou Cmd+scroll)
      if (e.ctrlKey || e.metaKey) {
        return;
      }

      if (runtime.current.transition.phase === "isolated") {
        const isDesktopLayout = window.innerWidth >= 1024 && window.innerWidth >= window.innerHeight;
        const deltaVal = isDesktopLayout
          ? e.deltaY
          : (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY);
        const now = performance.now();
        const tr = runtime.current.transition;
        // Pendant un rewind (ou une carte tenue au doigt), la molette ne conduit rien.
        if (tr.rewinding || tr.deckDragging || deltaVal === 0) return;
        const mag = Math.abs(deltaVal);
        const sign = Math.sign(deltaVal);
        // Un nouveau geste : une pause, un changement de sens, ou une relance (le
        // delta remonte alors que l'inertie du trackpad, elle, ne fait que décroître).
        const fresh =
          now - wheel.lastAt > WHEEL_GESTURE_GAP_MS ||
          sign !== wheel.lastSign ||
          mag > wheel.lastMag * 1.6 + 4;
        wheel.lastAt = now;
        wheel.lastMag = mag;
        wheel.lastSign = sign;
        if (fresh) wheel.spent = false;
        // La queue d'inertie du geste qui vient de tourner une carte ne tourne pas la suivante,
        // mais un nouveau geste passe tout de suite : plus de verrou à attendre.
        if (wheel.spent) return;
        tr.deckDrag.x = 0;
        tr.deckDrag.y = 0;
        if (e.deltaMode !== 0 || (mag >= 100 && Number.isInteger(deltaVal) && e.deltaX === 0)) {
          // Molette à crans : un cran = une carte, avec un court délai pour la molette qu'on fait rouler.
          if (now < tr.deckLockUntil) return;
          tr.deckPullRaw = sign;
          tr.deckInputAt = now;
          return;
        }
        // Trackpad : la carte monte avec le geste, le seuil s'atteint en cumulant `deckPullDistance` px.
        tr.deckPullRaw += deltaVal / Math.max(80, debug.current.transition.deckPullDistance);
        tr.deckInputAt = now;
        if (Math.abs(tr.deckPullRaw) >= 1) wheel.spent = true;
        return;
      }

      // ── Pan : défilement standard au trackpad / molette ─────────────────────
      velocity.current.x = 0;
      velocity.current.y = 0;
      applyPanWheel(
        runtime.current,
        e.deltaX * debug.current.camera.wheelSpeed,
        e.deltaY * debug.current.camera.wheelSpeed,
        runtime.current.liveZoom,
      );
    }

    function onPointerDown(e: PointerEvent) {
      if (!activeRef.current) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      const curPhase = runtime.current.transition.phase;
      if (
        curPhase === "isolated" ||
        curPhase === "playing" ||
        curPhase === "returning"
      ) {
        // Un clic dans le vide ne fait pas retourner dans le canvas !
        dragging = true;
        dragMoved.current = false;
        startX = lastX = e.clientX;
        startY = lastY = e.clientY;
        recent.length = 0;
        recent.push({ x: e.clientX, y: e.clientY, t: performance.now() });
        runtime.current.transition.deckDrag.x = 0;
        runtime.current.transition.deckDrag.y = 0;
        return;
      }
      dragging = true;
      dragMoved.current = false;
      startX = lastX = e.clientX;
      startY = lastY = e.clientY;
      recent.length = 0;
      recent.push({ x: e.clientX, y: e.clientY, t: performance.now() });
      velocity.current.x = 0;
      velocity.current.y = 0;
    }

    function onPointerMove(e: PointerEvent) {
      if (!activeRef.current) return;
      const curPhase = runtime.current.transition.phase;
      if (
        curPhase === "playing" ||
        curPhase === "returning"
      ) return;
      if (!dragging) return;

      if (curPhase === "isolated") {
        const trd = runtime.current.transition;
        const now = performance.now();
        recent.push({ x: e.clientX, y: e.clientY, t: now });
        while (recent.length > 1 && now - recent[0].t > DECK_FLICK_WINDOW_MS) recent.shift();
        if (!dragMoved.current) {
          const threshold = debug.current.pan.dragThreshold;
          if (Math.abs(e.clientX - startX) < threshold && Math.abs(e.clientY - startY) < threshold) return;
          dragMoved.current = true;
          // La carte est prise en main : on repart du point de départ, sans perdre le seuil.
          lastX = startX;
          lastY = startY;
          if (!trd.rewinding) trd.deckDragging = true;
        }
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        if (!trd.deckDragging) return;
        const isDesktopLayout = window.innerWidth >= 1024 && window.innerWidth >= window.innerHeight;
        const moveDelta = isDesktopLayout ? dy : dx;
        const pxPerCard = Math.max(60, debug.current.transition.dragPxPerCard ?? 260);
        // Glisser vers le haut = carte suivante. La carte suit le doigt, sans résistance.
        trd.deckPullRaw -= moveDelta / pxPerCard;
        trd.deckInputAt = now;
        // Le geste donne aussi sa direction à la carte (elle suit le doigt).
        trd.deckDrag.x += dx;
        trd.deckDrag.y += dy;
        return;
      }

      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      const now = performance.now();
      recent.push({ x: e.clientX, y: e.clientY, t: now });
      const windowMs = debug.current.pan.velocityWindowMs;
      while (recent.length > 1 && now - recent[0].t > windowMs) recent.shift();

      if (!dragMoved.current) {
        const threshold = debug.current.pan.dragThreshold;
        if (Math.abs(e.clientX - startX) < threshold && Math.abs(e.clientY - startY) < threshold) {
          return;
        }
        dragMoved.current = true;
        if (runtime.current.hovered !== null) {
          runtime.current.hovered = null;
          runtime.current.hoveredPos = null;
        }
      }

      // Zoom réel (dézoom compris) : le contenu suit le doigt 1:1 même en mouvement rapide.
      applyPanPointerMove(runtime.current, dx, dy, runtime.current.liveZoom);
    }

    function onPointerLeaveDocument(e: PointerEvent) {
      if (!e.relatedTarget && runtime.current.hovered !== null) {
        runtime.current.hovered = null;
        runtime.current.hoveredPos = null;
      }
    }

    function onWindowBlur() {
      if (runtime.current.hovered !== null) {
        runtime.current.hovered = null;
        runtime.current.hoveredPos = null;
      }
    }

    function onPointerUp() {
      if (!activeRef.current) return;
      const curPhase = runtime.current.transition.phase;
      if (
        curPhase === "isolated" ||
        curPhase === "playing" ||
        curPhase === "returning"
      ) {
        const trd = runtime.current.transition;
        if (trd.deckDragging) {
          trd.deckDragging = false;
          if (!trd.rewinding) {
            // La relâche décide : une carte lancée part, une carte assez tirée aussi,
            // sinon elle revient tout de suite en place.
            const isDesktopLayout = window.innerWidth >= 1024 && window.innerWidth >= window.innerHeight;
            let fling = 0;
            if (recent.length >= 2) {
              const first = recent[0];
              const last = recent[recent.length - 1];
              const dt = last.t - first.t;
              const fresh = performance.now() - last.t < DECK_FLICK_WINDOW_MS;
              if (dt > 5 && fresh) fling = -((isDesktopLayout ? last.y - first.y : last.x - first.x) / dt);
            }
            const flick = debug.current.transition.deckFlickVelocity ?? 0.35;
            const commitAt = debug.current.transition.deckReleaseCommit ?? 0.28;
            if (Math.abs(fling) >= flick) trd.deckPullRaw = Math.sign(fling);
            else if (Math.abs(trd.deckPullRaw) >= commitAt) trd.deckPullRaw = Math.sign(trd.deckPullRaw);
            else trd.deckInputAt = 0;
          }
        }
        dragging = false;
        dragMoved.current = false;
        recent.length = 0;
        return;
      }
      if (dragging && dragMoved.current && recent.length >= 2) {
        const first = recent[0];
        const last = recent[recent.length - 1];
        const dt = last.t - first.t;
        if (dt > 5) {
          velocity.current.x = -(last.x - first.x) / dt;
          velocity.current.y = (last.y - first.y) / dt;
        }
      }
      dragging = false;
      dragMoved.current = false;
    }

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", trackPointer);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    document.addEventListener("pointerleave", onPointerLeaveDocument);
    window.addEventListener("blur", onWindowBlur);
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", trackPointer);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      document.removeEventListener("pointerleave", onPointerLeaveDocument);
      window.removeEventListener("blur", onWindowBlur);
    };
  }, []);

  // ── Flèches, Entrée & Escape : navigation spatiale et transition 2 temps ───
  useEffect(() => {
    if (!tile || tile.points.length === 0) return;
    const { points, neighbors } = tile;

    function bestInCone(pool: NeighborEntry[], dir: readonly [number, number]) {
      for (const n of pool) {
        const len = Math.hypot(n.dx, n.dy) || 1;
        const cos = (n.dx * dir[0] + n.dy * dir[1]) / len;
        if (cos >= DIRECTION_CONE_COS) return n;
      }
      return null;
    }

    function onKeyDown(e: KeyboardEvent) {
      if (!activeRef.current) return;
      if (
        e.target instanceof HTMLElement &&
        (e.target.tagName === "INPUT" ||
          e.target.tagName === "TEXTAREA" ||
          e.target.isContentEditable ||
          Boolean(e.target.closest("#leva__root")))
      ) {
        return;
      }

      // Raccourcis Studio Animation :
      if (e.key === "r" || e.key === "R") {
        e.preventDefault();
        const rc = runtime.current;
        const selIndex = rc.selected >= 0 ? rc.selected : 0;
        startPlayback(rc, selIndex, startDeckOf(tile?.points[selIndex]?.artifactIndex));
        if (tile?.points[selIndex]) {
          handleStartSelect(tile.points[selIndex].artifactIndex, {
            ...tile.points[selIndex],
            x: rc.selectedPos.x,
            y: rc.selectedPos.y,
          });
        }
        return;
      }

      if (e.key === "l" || e.key === "L") {
        e.preventDefault();
        debug.current.studio.loopLock = !debug.current.studio.loopLock;
        return;
      }

      // Touche Escape : ferme la vue détail ou annule la transition
      if (e.key === "Escape") {
        if (isDetailVisible || runtime.current.transition.phase !== "idle") {
          e.preventDefault();
          handleCloseDetail();
          return;
        }
      }

      // Maintien de la touche Entrée : lance la transition 2 temps (Hold -> Burst)
      if (e.key === "Enter") {
        if (e.repeat) return;
        e.preventDefault();
        applyKeyDownEnter(
          runtime.current,
          points,
          startDeckOf(points[runtime.current.selected]?.artifactIndex),
        );
        const selIndex = runtime.current.selected;
        const pt = points[selIndex];
        if (pt) {
          handleStartSelect(pt.artifactIndex, {
            ...pt,
            x: runtime.current.selectedPos.x,
            y: runtime.current.selectedPos.y,
          });
        }
        return;
      }

      const dir = ARROW_DIRECTIONS[e.key];
      if (!dir) return;
      e.preventDefault();

      const rc = runtime.current;
      if (rc.transition.phase === "isolated") {
        const tr = rc.transition;
        // Pendant un rewind, les gestes ne conduisent plus rien (comme la molette).
        if (tr.rewinding) return;
        const next = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : -1;
        // Au clavier, pas de curseur ni de drag pour viser : la carte part tout
        // droit, vers le haut en avançant (comme un cran de molette vers le bas),
        // vers le bas en reculant. Sans ça elle repartait avec le cap périmé du
        // dernier geste. Le cap n'est posé qu'à l'arrêt : une carte déjà en vol
        // garde le sien, sinon elle sauterait de l'autre côté.
        if (Math.abs(tr.columnScrollY - tr.targetColumnScrollY) < 0.05) {
          tr.deckAimCommit.x = 0;
          tr.deckAimCommit.y = next;
          // La carte part de sa place (pas de traction au clavier) : sans saut.
          tr.deckPullCommit = Math.min(1, Math.abs(tr.deckPullShown));
        }
        tr.targetColumnScrollY = Math.round(tr.targetColumnScrollY) + next;
        return;
      }
      if (rc.transition.phase !== "idle") return;
      const candidates = neighbors[rc.selected];
      if (!candidates || candidates.length === 0) return;

      const k = DEFAULT_NEIGHBOR_K;
      const match = bestInCone(candidates.slice(0, k), dir) ?? bestInCone(candidates, dir);
      if (!match) return;

      const point = points[match.index];
      applyArrowNavigation(rc, match, point);
    }

    function onKeyUp(e: KeyboardEvent) {
      if (e.key === "Enter") {
      }
    }

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [tile, isDetailVisible, handleCloseDetail, handleStartSelect, startDeckOf]);

  return (
    <div
      ref={surfaceRef}
      id="play-surface"
      data-lenis-prevent
      aria-hidden={!active}
      className={`fixed inset-0 bg-white ${shown ? "" : "invisible"} ${active ? "" : "pointer-events-none"}`}
    >
      <PlayLoader isReady={isReady} />

      <div
        className={`h-full w-full transition-opacity duration-700 ease-out ${isReady ? "opacity-100" : "pointer-events-none opacity-0"
          }`}
      >
        {isCalculated && tile && tile.points.length > 0 && (
          <Canvas
            flat
            // Hors /play : plus aucune frame, mais la scène (contexte WebGL,
            // textures, layout) reste intacte pour le retour.
            frameloop={shown ? "always" : "never"}
            orthographic
            dpr={[1, 1.5]}
            camera={{ position: [0, 0, 100], zoom: CAMERA_ZOOM, near: 0.1, far: 1000 }}
            events={(store) => {
              const base = events(store);
              return {
                ...base,
                compute(event, state) {
                  const px = (event.offsetX / state.size.width) * 2 - 1;
                  const py = -(event.offsetY / state.size.height) * 2 + 1;
                  const fish = debug.current.fisheye;
                  if (fish?.enabled && fish.strength > 0.001) {
                    const aspect = state.size.width / Math.max(state.size.height, 1);
                    const cx = px * aspect;
                    const cy = py;
                    const r2 = cx * cx + cy * cy;
                    const rCorner2 = aspect * aspect + 1.0;
                    const normR2 = r2 / rCorner2;
                    const factor = (1.0 + fish.strength * normR2) / (1.0 + fish.strength);
                    state.pointer.set((cx * factor) / aspect, cy * factor);
                  } else {
                    state.pointer.set(px, py);
                  }
                  state.raycaster.setFromCamera(state.pointer, state.camera);
                },
              };
            }}
          >
            {showDebug && active && <Stats className="!top-4 !left-4" />}
            <PagePresenceDriver
              debug={debug}
              runtime={runtime}
              input={presenceInput}
              surfaceRef={surfaceRef}
              onHidden={handleHidden}
            />
            <CameraRig
              debug={debug}
              runtime={runtime}
              velocity={velocity}
              onTextReveal={handleTextReveal}
              onNavbarReveal={handleNavbarReveal}
              onReturnComplete={handleReturnComplete}
            />
            <ArtifactGrid
              textureUrls={textureUrls}
              mediaKinds={mediaKinds}
              tile={tile}
              debug={debug}
              runtime={runtime}
              dragMoved={dragMoved}
              covers={covers}
              onStartSelect={handleStartSelect}
            />
            <HoverCountDriver
              runtime={runtime}
              debug={debug}
              points={tile.points}
              counts={mediaCounts}
              pillRef={hoverCountPillRef}
              labelRef={hoverCountLabelRef}
            />
            {selectedArtifactIndex !== null && principalPoint && primaryMedia && (
              <SecondaryGalleryPlanes
                gallery={artifacts[selectedArtifactIndex]?.gallery ?? selectedArtifactDetail?.gallery ?? []}
                principalPoint={principalPoint}
                primaryMedia={primaryMedia}
                runtime={runtime}
                debug={debug}
                gap={32}
                onFocusMedia={loadPalette}
                onKeepCover={handleKeepCover}
                weightsRef={deckWeightsRef}
              />
            )}
            <SelectProgressOverlay debug={debug} runtime={runtime} tile={tile} />
            <ShardField debug={debug} source={openShardSource} paletteRef={primaryPaletteRef} />
            <ShardField debug={debug} source={deckShardSource} paletteRef={primaryPaletteRef} seedOffset={7} />
            <ShardField
              debug={debug}
              source={ambientShardSource}
              params={ambientParams}
              paletteRef={primaryPaletteRef}
              seedOffset={13}
              renderOrder={AMBIENT_RENDER_ORDER}
              groupOrder={0}
            />
            <FisheyeEffect debug={debug} />
          </Canvas>
        )}
      </div>

      {/* Pastille du nombre de médias au survol d'une carte : placée par HoverCountDriver
          (dans le Canvas), sous le curseur et le side panel. */}
      <HoverCountPill pillRef={hoverCountPillRef} labelRef={hoverCountLabelRef} />

      {/* Side panel : posé à droite, décollé du haut, bord léger, sans ombre,
          grand arrondi en haut à gauche. Fond dégradé teinté par le média au
          centre de la wheel ; les textes en mix-blend-mode multiply en
          héritent. Sur mobile il devient une feuille basse. */}
      {active && <PlayCursor debug={debug} runtime={runtime} />}
      {active && <CursorTrail debug={debug} />}

      {selectedArtifactDetail && isDetailVisible && (
        <PanelPixels debug={debug} paletteRef={panelPaletteRef} />
      )}

      <AnimatePresence mode="wait">
        {selectedArtifactDetail && isDetailVisible && (
          <motion.aside
            key={selectedArtifactDetail._id}
            ref={setPanelEl}
            custom={isDesktop}
            initial="hidden"
            animate="visible"
            exit="exit"
            variants={DETAIL_PANEL_VARIANTS}
            onWheel={(e) => e.stopPropagation()}
            className="fixed z-10 select-none overflow-y-auto overscroll-contain border border-zinc-200/80 inset-x-0 bottom-0 top-[52%] rounded-t-[1.75rem] border-b-0 lg:inset-x-auto lg:right-0 lg:rounded-tr-none lg:rounded-tl-[2.5rem] lg:border-r-0"
            style={
              {
                isolation: "isolate",
                backgroundColor: "#fff",
                ...(isDesktop
                  ? {
                      top: `calc(6rem + ${debug.current.transition.landscapeTextTopOffset ?? 0}px)`,
                      right: `${debug.current.transition.landscapeTextRightOffset ?? 0}px`,
                      width: `min(${(debug.current.transition.landscapeTextWidthRatio ?? 0.42) * 100}vw, ${(debug.current.transition.landscapeTextMaxWidth ?? 576) + 96}px)`,
                    }
                  : {}),
              } as CSSProperties
            }
          >
            <div className="flex flex-col gap-6 px-6 py-8 sm:px-10 lg:px-12 lg:py-12">
              <motion.h1
                variants={DETAIL_ITEM_VARIANTS}
                className="text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-zinc-900 text-balance mix-blend-multiply"
              >
                {selectedArtifactDetail.title}
              </motion.h1>

              {selectedArtifactDetail.tags && selectedArtifactDetail.tags.length > 0 && (
                <motion.div variants={DETAIL_ITEM_VARIANTS} className="flex flex-wrap gap-2">
                  {selectedArtifactDetail.tags.map((tag) => (
                    <Tag
                      key={tag._id}
                      name={tag.name}
                      color={tag.color}
                      icon={tag.icon}
                    />
                  ))}
                </motion.div>
              )}

              {/* Rôle(s) et timeline côte à côte, puis la description, puis les mates :
                  en dernier, pour que leur carte de survol ne cache rien. */}
              <div className="flex flex-col gap-7 border-t border-zinc-900/10 pt-7">
                {/* Rôle(s) puis timeline, sur une même ligne (retour à la ligne si
                    la place manque). */}
                {(selectedArtifactDetail.startDate ||
                  (selectedArtifactDetail.roles && selectedArtifactDetail.roles.length > 0)) && (
                  <div className="flex flex-wrap items-start gap-x-10 gap-y-7">
                    {selectedArtifactDetail.roles && selectedArtifactDetail.roles.length > 0 && (
                      <motion.div variants={DETAIL_ITEM_VARIANTS} className="mix-blend-multiply">
                        <RoleBlock roles={selectedArtifactDetail.roles} />
                      </motion.div>
                    )}

                    {selectedArtifactDetail.startDate && (
                      <motion.div variants={DETAIL_ITEM_VARIANTS} className="mix-blend-multiply">
                        <div className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-stone-500">
                          <HugeiconsIcon icon={Calendar02Icon} size={12} strokeWidth={2} />
                          timeline
                        </div>
                        <DateAgo
                          date={selectedArtifactDetail.endDate ?? selectedArtifactDetail.startDate}
                          ongoing={!selectedArtifactDetail.endDate}
                        >
                          <p className="whitespace-nowrap text-lg font-semibold text-stone-700">
                            {(() => {
                              const start = formatMonth(selectedArtifactDetail.startDate);
                              const end = selectedArtifactDetail.endDate
                                ? formatMonth(selectedArtifactDetail.endDate)
                                : "Present";
                              if (start === end) return start;
                              return (
                                <>
                                  {start}
                                  <span className="px-2 font-semibold text-stone-500">→</span>
                                  {end}
                                </>
                              );
                            })()}
                          </p>
                        </DateAgo>
                      </motion.div>
                    )}
                  </div>
                )}

                {selectedArtifactDetail.description && (
                  <motion.div
                    variants={DETAIL_ITEM_VARIANTS}
                    className="text-base sm:text-lg text-zinc-700 leading-relaxed whitespace-pre-line mix-blend-multiply"
                  >
                    {selectedArtifactDetail.description}
                  </motion.div>
                )}

                {selectedArtifactDetail.contributors &&
                  selectedArtifactDetail.contributors.length > 0 && (
                    <motion.div variants={DETAIL_ITEM_VARIANTS} className="relative z-10">
                      <div className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-stone-500 mix-blend-multiply">
                        <HugeiconsIcon icon={UserMultipleIcon} size={12} strokeWidth={2} />
                        mates
                      </div>
                      <MatesBlock
                        mates={selectedArtifactDetail.contributors as unknown as Mate[]}
                      />
                    </motion.div>
                  )}
              </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {showDebug && active && (
        <PlayDebug
          state={debug}
          stats={tile?.stats}
          hasComposition={!!composition && composition.items.length > 0}
          onLayoutChange={handleLayoutChange}
          onSimulateSelect={handleSimulateSelect}
          onResetTransition={handleResetTransition}
          runtime={runtime}
          onTextLayoutChange={handleTextLayoutChange}
        />
      )}
    </div>
  );
}
