import Image from "next/image";

export function ProjectMediaBlock({
  url,
  isVideo,
  title,
  position = "top",
}: {
  url: string;
  isVideo: boolean;
  title: string;
  /** Cadrage vertical (`object-position`) quand le média dépasse du cadre 16:9 */
  position?: string;
}) {
  // Par défaut, un média plus haut que le cadre est aligné en haut : seul le bas est coupé.
  const style = { objectPosition: `center ${position}` };
  return (
    <div className="px-4 sm:px-0">
      <div className="relative aspect-video w-full overflow-hidden rounded-4xl bg-muted">
      {isVideo ? (
        <video
          src={url}
          className="h-full w-full object-cover"
          style={style}
          playsInline
          muted
          autoPlay
        />
      ) : (
        <Image src={url} alt={title} fill className="object-cover" style={style} priority />
      )}
      </div>
    </div>
  );
}
