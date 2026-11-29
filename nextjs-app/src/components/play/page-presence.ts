/**
 * Entrée et sortie de la page /play.
 *
 * La scène vit dans le layout (cf. `PlayHost`) : elle ne passe pas par les
 * `<ViewTransition>` des autres pages, elle s'anime elle-même. Une seule grandeur,
 * `presence` (0 = page absente, 1 = page là), avance vers sa cible à chaque frame :
 * - à l'entrée (premier chargement, une fois le loader fini, ou retour sur /play),
 *   les cartes de la mosaïque « poppent » du centre de l'écran vers les bords, avec un
 *   léger dépassement, pendant que la mosaïque se déploie depuis un peu plus près
 *   du centre (un zoom avant) ;
 * - à la sortie, la même chose à l'envers : les cartes des bords « dépoppent » d'abord,
 *   la mosaïque se resserre, puis toute la surface s'efface par-dessus la page qui arrive.
 *
 * Revenir en pleine sortie repart de l'état courant : rien ne saute.
 */

export type PagePresenceParams = {
  /** Durée de l'entrée (ms, 0 = instantané). */
  enterMs: number;
  /** Durée de la sortie (ms, 0 = instantané). */
  exitMs: number;
  /** Part de la fenêtre qu'occupe le pop d'une carte (0.2 = très décalé, 1 = toutes ensemble). */
  cardSpan: number;
  /** Dépassement du pop (0 = aucun rebond, 1.7 = « back » classique). */
  overshoot: number;
  /** Zoom de la mosaïque hors champ : elle part de `1 - zoom` de sa taille (0 = aucun). */
  zoom: number;
  /** Désordre du départ de chaque carte (0 = pur centre → bords). */
  jitter: number;
};

export const PAGE_PRESENCE_DEFAULTS: PagePresenceParams = {
  enterMs: 1100,
  exitMs: 650,
  cardSpan: 0.45,
  overshoot: 1.4,
  zoom: 0.12,
  jitter: 0.18,
};

export type PagePresenceState = {
  /** 0 = page absente, 1 = page là. */
  presence: number;
  /** Ce vers quoi `presence` avance. */
  target: 0 | 1;
};

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Fait avancer `presence` vers sa cible (linéaire : les courbes viennent après). */
export function stepPresence(
  s: PagePresenceState,
  p: PagePresenceParams,
  deltaSec: number,
  reducedMotion: boolean,
) {
  const ms = s.target === 1 ? p.enterMs : p.exitMs;
  if (reducedMotion || ms <= 0) {
    s.presence = s.target;
    return;
  }
  const step = (deltaSec * 1000) / ms;
  s.presence = s.target === 1 ? Math.min(1, s.presence + step) : Math.max(0, s.presence - step);
}

/** easeOutBack : monte, dépasse un peu, revient à 1. Joué à l'envers, il gonfle avant de disparaître. */
function easeOutBack(t: number, c1: number) {
  const c3 = c1 + 1;
  const u = t - 1;
  return 1 + c3 * u * u * u + c1 * u * u;
}

const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;

/**
 * Le pop d'une carte : `dist` est sa distance au centre de l'écran (0 = au centre,
 * 1 = au coin), `seed` un tirage 0..1 propre à la carte. Les cartes proches du centre
 * arrivent les premières et partent les dernières.
 */
export function cardPresence(presence: number, dist: number, seed: number, p: PagePresenceParams) {
  if (presence >= 1) return { scale: 1, alpha: 1 };
  if (presence <= 0) return { scale: 0, alpha: 0 };
  const span = Math.min(1, Math.max(0.05, p.cardSpan));
  const jitter = clamp01(p.jitter);
  const order = clamp01(dist * (1 - jitter) + seed * jitter);
  const delay = (1 - span) * order;
  const local = clamp01((presence - delay) / span);
  return {
    scale: Math.max(0, easeOutBack(local, Math.max(0, p.overshoot))),
    alpha: clamp01(local * 4),
  };
}

/** Facteur d'écartement de la mosaïque autour du centre de l'écran (le « zoom »). */
export function spreadPresence(presence: number, p: PagePresenceParams) {
  const z = Math.min(0.6, Math.max(0, p.zoom));
  return 1 - z + z * easeOutCubic(clamp01(presence));
}

/**
 * Opacité de toute la surface : pleine tant que /play est la page (le loader en a
 * besoin) ; en sortie, elle tient le temps que les cartes partent, puis s'efface.
 */
export function surfaceOpacity(presence: number, active: boolean) {
  if (active) return 1;
  const t = clamp01(presence / 0.45);
  return t * t * (3 - 2 * t);
}
