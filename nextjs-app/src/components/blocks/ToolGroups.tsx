import type { CSSProperties } from "react";
import type { ToolGroupItem, ToolItem } from "@/sanity/queries";
import { ToolPill } from "@/components/blocks/ToolPill";
import { TooltipProvider } from "@/components/ui/Tooltip";
import { cn } from "@/lib/utils";
import { MOBILE_TRACKS, packToolGroups } from "@/lib/tool-layout";

// Les logos d'un groupe. Dès `sm`, sur deux rangées : autant de colonnes que
// la moitié des outils. En mobile, `mobileCols` colonnes, choisies par
// `packToolGroups` (4 au plus, pour tenir dans l'écran).
function ToolGrid({
  tools,
  mobileCols = Math.min(MOBILE_TRACKS, Math.ceil(tools.length / 2)),
}: {
  tools: ToolItem[];
  mobileCols?: number;
}) {
  const cols = Math.ceil(tools.length / 2);
  return (
    <div
      style={
        { "--tool-cols": cols, "--tool-cols-m": mobileCols } as CSSProperties
      }
      className={cn(
        "grid w-full place-items-center justify-evenly gap-y-4 sm:w-fit sm:justify-normal sm:gap-x-6 sm:gap-y-5",
        "grid-cols-[repeat(var(--tool-cols-m),auto)]",
        "sm:grid-cols-[repeat(var(--tool-cols),minmax(0,1fr))]",
      )}
    >
      {tools.map((tool) => (
        <ToolPill key={tool._id} tool={tool} />
      ))}
    </div>
  );
}

/**
 * La section Tools : des petits groupes (couleur de fond, nom en petit centré
 * en bas du cadre, en Geist Mono) dans l'ordre du Studio. Les outils rangés
 * dans aucun groupe suivent, sans fond ni nom.
 *
 * Chaque cadre épouse sa grille de logos, avec le même padding tout autour :
 * seuls les logos donnent la largeur. Le nom ne l'élargit jamais (largeur
 * nulle, `min-w-full`) : s'il est plus long que la grille, il déborde de
 * part et d'autre, centré. Les cadres s'enchaînent en `flex-wrap`, et ceux
 * d'une même ligne ont la même hauteur.
 *
 * En mobile, les cadres se rangent sur une grille de 4 colonnes au lieu de
 * s'enchaîner : `packToolGroups` donne à chacun sa largeur (2 à 4 colonnes)
 * et sa grille de logos pour que chaque ligne soit pleine, sans trou à
 * droite (sauf un groupe d'un ou deux outils seul en fin de section). Le cadre s'étire alors sur sa largeur et ses logos s'y répartissent,
 * avec le même espace entre eux qu'aux deux bords.
 */
export function ToolGroups({
  groups,
  tools,
}: {
  groups: ToolGroupItem[];
  tools: ToolItem[];
}) {
  const grouped = new Set(
    groups.flatMap((group) => (group.tools ?? []).map((tool) => tool._id)),
  );
  const loose = tools.filter((tool) => !grouped.has(tool._id));
  const filled = groups.filter((group) => (group.tools ?? []).length > 0);
  const shapes = packToolGroups(
    filled.map((group) => (group.tools ?? []).length),
  );

  return (
    <TooltipProvider>
      <div className="grid grid-cols-4 gap-3 sm:flex sm:flex-wrap sm:gap-4">
        {filled.map((group, i) => {
          const groupTools = group.tools ?? [];
          const shape = shapes[i];
          return (
            <figure
              key={group._id}
              style={{ "--tool-span": shape.span } as CSSProperties}
              className={cn(
                "col-span-(--tool-span) flex flex-col items-center justify-between gap-4 rounded-3xl pt-6 pb-4 sm:px-6",
                group.color ? `bg-${group.color}-50` : "bg-zinc-50",
              )}
            >
              <ToolGrid tools={groupTools} mobileCols={shape.cols} />
              <figcaption
                className={cn(
                  "flex w-0 min-w-full justify-center whitespace-nowrap font-mono text-xs",
                  group.color ? `text-${group.color}-700` : "text-zinc-500",
                )}
              >
                {group.name}
              </figcaption>
            </figure>
          );
        })}
        {loose.length > 0 && (
          <div
            className={cn(
              "col-span-full flex basis-full justify-center sm:justify-start",
              filled.length > 0 && "p-6",
            )}
          >
            <ToolGrid tools={loose} />
          </div>
        )}
      </div>
    </TooltipProvider>
  );
}
