"use client"; // required for PortableText

import { PortableText } from "@portabletext/react";
import type { BlockCard, CardItem } from "@/sanity/queries";
import { Icon } from "@/components/primitives/Icon";

// Spreads N cards symmetrically around 0deg, STEP degrees apart — no lookup
// table needed, works for any item count (Sanity allows any N >= 1).
function rotationFor(i: number, n: number): number {
  if (n <= 1) return 0;
  const STEP = 1.5; // degrees
  const mid = (n - 1) / 2;
  return Number(((i - mid) * STEP).toFixed(2));
}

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
          className="mt-[0.6em] size-1.5 shrink-0 rounded-full bg-current"
        />
        <span>{children}</span>
      </span>
    ),
  },
  marks: descMarks,
};

function CardItemComponent({ item }: { item: CardItem }) {
  const c = item.color ?? "stone";

  return (
    <div
      className={`
        w-full h-full break-words
        bg-gradient-to-b from-${c}-50 to-${c}-100
        border border-${c}-200
        rounded-3xl p-8
        flex flex-col gap-2
      `}
      style={{
        boxShadow:
          "inset 0 0 0 4px rgba(255,255,255,0.5), 0 2px 6px rgba(80,70,60,0.07), 0 6px 20px rgba(80,70,60,0.05)",
        isolation: "isolate",
      }}
    >
      {item.icon && (
        <div className={`mb-2 text-${c}-600 mix-blend-multiply opacity-30`}>
          <Icon name={item.icon} size={48} strokeWidth={1.6} />
        </div>
      )}

      {(item.value || item.unit) && (
        <div
          className={`flex items-baseline gap-2 text-${c}-600 mix-blend-multiply`}
        >
          {item.value && (
            <span className="text-4xl font-[640] tracking-tight [--font-wght:640]">
              {item.value}
            </span>
          )}
          {item.unit && (
            <span className="text-md font-[520] opacity-60 [--font-wght:520]">{item.unit}</span>
          )}
        </div>
      )}

      {item.title && (
        <p
          className={`text-2xl font-[640] [--font-wght:640] text-balance text-${c}-600 mix-blend-multiply`}
        >
          {item.title.split("\n").map((line, i) => (
            <span key={i} className="block">
              {line}
            </span>
          ))}
        </p>
      )}

      {item.description && (
        <div
          className={`mt-1 flex flex-col gap-3 text-xl font-[520] [--font-wght:520] text-${c}-700 mix-blend-multiply`}
        >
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
        {items.map((item, i) => (
          <div
            key={item._key}
            style={{
              transform: `rotate(${rotationFor(i, items.length)}deg)`,
              zIndex: i + 1,
            }}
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
