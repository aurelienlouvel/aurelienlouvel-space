/**
 * Amortissement exponentiel vers une cible, indépendant du framerate.
 *
 * `speed` est un taux de convergence par seconde : plus il est grand, plus
 * `current` rattrape `target` vite.
 */
export function dampTowards(
  current: number,
  target: number,
  speed: number,
  delta: number,
): number {
  return current + (target - current) * (1 - Math.exp(-speed * delta));
}
