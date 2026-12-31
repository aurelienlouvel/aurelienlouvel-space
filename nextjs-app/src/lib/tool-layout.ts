/**
 * Rangement des groupes d'outils en mobile.
 *
 * En mobile, la section Tools est une grille de 4 colonnes. Chaque groupe
 * prend `span` colonnes (2 à 4) et range ses logos sur `cols` colonnes
 * (au plus `span`, un logo par colonne de grille). Les groupes gardent
 * l'ordre du Studio ; on choisit seulement, pour chacun, sa largeur et sa
 * forme, de façon que chaque ligne de la grille soit pleine (la somme des
 * `span` fait 4) avec le moins de vide possible. Un groupe d'un ou deux
 * outils ne dépasse jamais 2 colonnes (demande d'oré) : seul en fin de
 * section, il laisse vide la place à sa droite.
 *
 * Le coût d'une mise en page, à minimiser par programmation dynamique :
 * - la hauteur totale (en rangées de logos), pour rester compact ;
 * - le vide dû à un cadre moins haut que sa ligne (les cadres d'une ligne
 *   s'étirent à la même hauteur) ;
 * - les trous dans une grille de logos (dernière rangée incomplète) ;
 * - les cadres clairsemés (plus de colonnes de grille que de logos par rangée).
 */

export const MOBILE_TRACKS = 4;
const MIN_SPAN = 2;

export type ToolGroupShape = { span: number; cols: number };

type Shape = ToolGroupShape & { rows: number };

const W_HEIGHT = 4; // une rangée de logos en plus sur toute la largeur
const W_STRETCH = 1; // une case vide sous un cadre étiré
const W_HOLE = 1; // un logo manquant dans la dernière rangée d'un cadre
const W_SPARSE = 1.5; // une colonne de grille sans logo, par rangée

const maxSpan = (count: number) => (count <= MIN_SPAN ? MIN_SPAN : MOBILE_TRACKS);

function shapesFor(count: number): Shape[] {
  const shapes: Shape[] = [];
  for (let span = MIN_SPAN; span <= maxSpan(count); span++) {
    for (let cols = 1; cols <= Math.min(span, count); cols++) {
      shapes.push({ span, cols, rows: Math.ceil(count / cols) });
    }
  }
  return shapes;
}

function rowCost(counts: number[], shapes: Shape[]): number {
  const height = Math.max(...shapes.map((s) => s.rows));
  let cost = W_HEIGHT * height;
  shapes.forEach((s, i) => {
    cost += W_STRETCH * s.span * (height - s.rows);
    cost += W_HOLE * (s.cols * s.rows - counts[i]);
    cost += W_SPARSE * (s.span - s.cols) * s.rows;
  });
  return cost;
}

/** Toutes les façons de remplir une ligne de 4 colonnes à partir du groupe `start`. */
function rowOptions(counts: number[], start: number) {
  const options: { shapes: Shape[]; cost: number }[] = [];
  const walk = (i: number, used: number, shapes: Shape[]) => {
    if (used === MOBILE_TRACKS) {
      options.push({ shapes, cost: rowCost(counts.slice(start, i), shapes) });
      return;
    }
    if (i >= counts.length) {
      // Dernière ligne incomplète : le dernier cadre prend la place qui reste, si
      // sa taille le permet.
      if (shapes.length === 0) return;
      const last = shapes[shapes.length - 1];
      const filled = [
        ...shapes.slice(0, -1),
        {
          ...last,
          span: Math.min(maxSpan(counts[i - 1]), last.span + MOBILE_TRACKS - used),
        },
      ];
      options.push({ shapes: filled, cost: rowCost(counts.slice(start, i), filled) });
      return;
    }
    for (const shape of shapesFor(counts[i])) {
      if (used + shape.span <= MOBILE_TRACKS) {
        walk(i + 1, used + shape.span, [...shapes, shape]);
      }
    }
  };
  walk(start, 0, []);
  return options;
}

/** La forme de chaque groupe en mobile, dans l'ordre reçu. */
export function packToolGroups(counts: number[]): ToolGroupShape[] {
  const n = counts.length;
  const best: { cost: number; shapes: Shape[] }[] = Array(n + 1);
  best[n] = { cost: 0, shapes: [] };
  for (let start = n - 1; start >= 0; start--) {
    let pick = { cost: Infinity, shapes: [] as Shape[] };
    for (const option of rowOptions(counts, start)) {
      const next = best[start + option.shapes.length];
      const cost = option.cost + next.cost;
      if (cost < pick.cost) pick = { cost, shapes: [...option.shapes, ...next.shapes] };
    }
    best[start] = pick;
  }
  return best[0].shapes.map(({ span, cols }) => ({ span, cols }));
}
