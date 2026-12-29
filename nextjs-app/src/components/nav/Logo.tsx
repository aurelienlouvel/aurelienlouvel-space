import { cn } from "@/lib/utils";

/** Le logo, dans la couleur choisie : l'image est la variable `--logo` (`globals.css`). */
export function Logo({ className }: { className?: string }) {
  return (
    <span
      role="img"
      aria-label="oré"
      className={cn("block aspect-[8/3] h-5 bg-(image:--logo) bg-contain bg-no-repeat", className)}
    />
  );
}
