import { daHash } from "@/lib/da";
import { cn } from "@/lib/utils";

/** Côté d'un pixel et écart entre deux (rem). */
const CELL = 0.875;
const GAP = 0.125;
/**
 * Quatre rangées (62 px) dans les 44 px d'une pastille : la grille, centrée, déborde et les
 * pixels du bord sont coupés par le cadre (demande d'oré).
 */
const ROWS = 4;
/** Colonnes d'une copie du champ : 12rem, bien plus large qu'un onglet. */
const COLS = 12;
/** Part des cases qui portent un pixel, et bornes de leur opacité : oré les veut à peine visibles. */
const SHARE = 0.55;
const MIN = 0.015;
const MAX = 0.055;

/** Le tirage d'un onglet (`seed`), le même sur le serveur et dans le navigateur. */
const fieldCells = (seed: number) =>
  Array.from({ length: COLS * ROWS }, (_, i) => ({
    i,
    lit: daHash(i * 7.3 + seed * 31.7) < SHARE,
    opacity: Math.round((MIN + daHash(i * 5.1 + seed * 3.3) * (MAX - MIN)) * 1000) / 1000,
  })).filter((c) => c.lit);

/**
 * Le fond des onglets de la barre d'action : des pixels gris qui défilent de gauche à droite, en
 * continu (demande d'oré), sur l'onglet actif et au survol des autres. Le champ est en double, ses
 * deux copies se raccordent : la boucle n'a pas de couture. Hors survol il est masqué et en pause ;
 * un clic garde donc le défilement là où il en est. Immobile avec prefers-reduced-motion.
 */
export function PillPixels({ visible, seed }: { visible: boolean; seed: number }) {
  const cells = fieldCells(seed);
  return (
    <span
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 overflow-hidden rounded-[14px] transition-opacity duration-300 ease-out",
        visible ? "opacity-100" : "opacity-0",
      )}
    >
      <span
        className="nav-drift absolute inset-y-0 left-0 flex w-max"
        style={{ animationPlayState: visible ? "running" : "paused" }}
      >
        {[0, 1].map((copy) => (
          <span
            key={copy}
            className="grid h-full shrink-0 content-center"
            style={{
              // Écart final compris : c'est ce qui raccorde les deux copies.
              width: `${COLS * (CELL + GAP)}rem`,
              gridTemplateColumns: `repeat(${COLS}, ${CELL}rem)`,
              gridTemplateRows: `repeat(${ROWS}, ${CELL}rem)`,
              gap: `${GAP}rem`,
            }}
          >
            {cells.map(({ i, opacity }) => (
              <span
                key={i}
                className="rounded-[30%] bg-zinc-900"
                style={{
                  gridColumn: (i % COLS) + 1,
                  gridRow: Math.floor(i / COLS) + 1,
                  opacity,
                }}
              />
            ))}
          </span>
        ))}
      </span>
    </span>
  );
}
