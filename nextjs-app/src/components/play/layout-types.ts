/**
 * Types et utilitaires partagés par la mise en page de /play : la composition posée à la
 * main (`play-composition.ts`) et le placement automatique (`gravity-layout.ts`).
 */

export type LayoutPoint = {
  x: number;
  y: number;
  width: number;
  height: number;
  artifactIndex: number;
  /**
   * Rotation au repos posée à la main (radians, sens trigonométrique), cf.
   * `play-composition.ts`. Absente pour le placement automatique : la
   * rotation pseudo-aléatoire de `restRotation` s'applique alors.
   */
  rotation?: number;
};

export type LayoutStats = {
  density: number;
  densityPercent: string;
  occupiedArea: number;
  occupiedAreaFormatted: string;
  boundingBoxArea: number;
  boundingBoxAreaFormatted: string;
  perfectCount: number;
  totalIterations: number;
  computeTimeMs: number;
  computeTimeFormatted: string;
};

export type LayoutTile = {
  points: LayoutPoint[];
  /** Index du point épinglé à l'origine. -1 si `points` est vide. */
  originIndex: number;
  TILE_W: number;
  TILE_H: number;
  stats?: LayoutStats;
};

/**
 * Contient `ratio` (largeur / hauteur) dans une boîte `maxWidth` ×
 * `maxHeight`, en gardant la dimension qui butte la première.
 */
export function containFit(
  ratio: number,
  maxWidth: number,
  maxHeight: number,
): { width: number; height: number } {
  let width = maxWidth;
  let height = width / ratio;
  if (height > maxHeight) {
    height = maxHeight;
    width = height * ratio;
  }
  return { width, height };
}

/**
 * Distance minimale entre deux coordonnées séparées de `d` sur un axe de
 * période `size` : l'image la plus proche parmi toutes les répétitions
 * périodiques (cf. `play-engine.ts`) plutôt que `d` brut.
 */
export function wrappedDelta(d: number, size: number): number {
  return d - size * Math.round(d / size);
}

/**
 * Hash bon marché mais stable par construction : deux appels avec le même
 * `n` rendent toujours la même valeur, d'une visite à l'autre. Repris du tout
 * premier `scatter-layout.ts` (avant suppression, cf. historique git — sans
 * rapport avec le fichier actuel du même nom, qui l'a réintroduit).
 */
function seededRand(n: number): number {
  const x = Math.sin(n + 1) * 10000;
  return x - Math.floor(x);
}

/**
 * Générateur séquentiel déterministe : chaque appel avance d'un cran fixe,
 * donc la séquence entière ne dépend que de `seed` — jamais de l'horloge ni
 * de l'ordre d'exécution du navigateur.
 */
export function createRng(seed: number): () => number {
  let call = 0;
  return () => seededRand(seed * 9973 + call++ * 131);
}
