import { cn } from "@/lib/utils";
import { visitorColor } from "./play-room";

/** La bulle d'un commentaire : l'initiale de son auteur, la pointe en bas à gauche sur l'endroit visé. */
export function CommentPin({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-9 items-center justify-center rounded-full rounded-bl-[4px] border-2 border-white text-sm font-semibold text-white uppercase shadow-md",
        visitorColor(name).solid,
        className,
      )}
    >
      {[...name][0]}
    </span>
  );
}
