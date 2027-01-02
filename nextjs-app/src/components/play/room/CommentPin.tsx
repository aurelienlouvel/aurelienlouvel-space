import { cn } from "@/lib/utils";
import type { Visitor } from "@/lib/play-room/protocol";
import { VISITOR, visitorStyle } from "./visitor-colors";

/** La bulle d'un commentaire : l'initiale de son auteur, la pointe en bas à gauche sur l'endroit visé. */
export function CommentPin({ name, color, className }: Visitor & { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-9 items-center justify-center rounded-full rounded-bl-[4px] border-2 border-white text-sm font-semibold text-white uppercase shadow-md",
        VISITOR.solid,
        className,
      )}
      style={visitorStyle(color)}
    >
      {[...name][0]}
    </span>
  );
}
