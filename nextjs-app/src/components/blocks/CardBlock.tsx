"use client"; // required for PortableText

import { PortableText } from "@portabletext/react";
import type { BlockCard, CardItem } from "@/sanity/queries";
import { Icon } from "@/components/primitives/Icon";

const descMarks = {
    strong: ({ children }: { children?: React.ReactNode }) => (
      <strong className="font-[640] [--font-wght:640]">{children}</strong>
    ),
    em: ({ children }: { children?: React.ReactNode }) => (
      <em className="font-[480] [--font-wght:480]">{children}</em>
    ),
};

// Chaque bloc Sanity = une ligne (Enter = nouvelle ligne). Plusieurs lignes =
// plusieurs caractéristiques : on les montre en points, espacés.
const descComponents = {
  block: {
    normal: ({ children }: { children?: React.ReactNode }) => (
      <span className="block leading-[1.4] text-pretty">{children}</span>
    ),
  },
  marks: descMarks,
};
const descListComponents = {
  block: {
    normal: ({ children }: { children?: React.ReactNode }) => (
      <span className="flex gap-3 leading-[1.4] text-balance">
        <span
          aria-hidden
          className="mt-[0.6em] size-1.5 shrink-0 rounded-full bg-(--card-dot)"
        />
        <span>{children}</span>
      </span>
    ),
  },
  marks: descMarks,
};

function CardItemComponent({ item }: { item: CardItem }) {
  const c = item.color ?? "zinc";

  return (
    <div
      className={`relative isolate flex h-full w-full flex-col gap-2 overflow-clip rounded-[40px] bg-${c}-50 p-8 break-words ${item.description ? "" : "justify-center"}`}
      style={
        {
          "--card-text": `var(--color-${c}-950)`,
          "--card-strong": `var(--color-${c}-900)`,
          "--card-dot": `var(--color-${c}-300)`,
        } as React.CSSProperties
      }
    >
      {item.icon && (
        // Picto en filigrane en bas à droite (choix d'oré, 30/12)
        <div
          aria-hidden
          className={`pointer-events-none absolute -right-10 -bottom-10 -z-10 text-${c}-100 opacity-50`}
        >
          <Icon name={item.icon} size={200} strokeWidth={1.4} />
        </div>
      )}

      {(item.value || item.unit) && (
        <div className="flex items-baseline gap-2">
          {item.value && (
            <span className={`text-4xl font-[640] tracking-tight text-${c}-800 [--font-wght:640]`}>
              {item.value}
            </span>
          )}
          {item.unit && (
            <span className="text-xl font-[520] text-(--card-text) [--font-wght:520]">{item.unit}</span>
          )}
        </div>
      )}

      {item.title && (
        <div className="flex items-center gap-3">
          <p
            className={
              item.value
                ? "text-xl font-[520] text-balance text-(--card-text) [--font-wght:520]"
                : `text-2xl font-[640] text-balance text-${c}-800 [--font-wght:640]`
            }
          >
            {item.title.split("\n").map((line, i) => (
              <span key={i} className="block">
                {line}
              </span>
            ))}
          </p>
        </div>
      )}

      {item.description && (
        <div className={`mt-1 flex flex-col gap-3 text-xl font-[520] text-(--card-text) [--font-wght:520] [&_strong]:text-(--card-strong)`}>
          <PortableText
            value={
              item.description as Parameters<typeof PortableText>[0]["value"]
            }
            components={
              Array.isArray(item.description) && item.description.length > 1
                ? descListComponents
                : descComponents
            }
          />
        </div>
      )}
    </div>
  );
}

export function CardBlock({ block }: { block: BlockCard }) {
  const items = block.items ?? [];

  if (!items.length) return null;

  return (
    <div className="flex flex-col gap-6">
      {/* Cartes flexibles : elles se partagent la largeur à parts égales et
          passent à la ligne sous 16 rem, sans déborder ; une carte seule sur
          sa ligne garde la largeur d'une colonne. */}
      <div className="grid w-full gap-6 [grid-template-columns:repeat(auto-fit,minmax(min(16rem,100%),1fr))]">
        {items.map((item) => (
          <div
            key={item._key}
            className="relative min-w-0"
          >
            <CardItemComponent item={item} />
          </div>
        ))}
      </div>

      {block.caption && (
        <p className="text-center text-balance font-mono text-[13px] font-[600] uppercase tracking-[0.06em] text-zinc-400 [--font-wght:600]">{block.caption}</p>
      )}
    </div>
  );
}
