"use client"

import { useId } from "react"

import { cn } from "@/lib/utils"

/** Un choix parmi quelques options, toutes visibles. Des radios, donc les flèches du clavier marchent. */
function SegmentedControl<T extends string>({
  className,
  label,
  onValueChange,
  options,
  value,
}: {
  className?: string
  /** Lu par les lecteurs d'écran, pas affiché. */
  label: string
  onValueChange: (value: T) => void
  options: readonly { label: string; value: T }[]
  value: T
}) {
  const name = useId()
  const index = options.findIndex((option) => option.value === value)

  return (
    <div
      data-slot="segmented-control"
      role="radiogroup"
      aria-label={label}
      className={cn("relative flex h-10 rounded-xl bg-stone-200/60 p-1", className)}
    >
      <span
        aria-hidden="true"
        className="absolute inset-y-1 left-1 rounded-[calc(var(--radius-xl)-0.25rem)] bg-white shadow-xs transition-transform duration-200 ease-out motion-reduce:transition-none"
        style={{
          width: `calc((100% - 0.5rem) / ${options.length})`,
          transform: `translateX(${index * 100}%)`,
        }}
      />
      {options.map((option) => (
        <label
          key={option.value}
          className="relative flex flex-1 items-center justify-center rounded-[calc(var(--radius-xl)-0.25rem)] text-base text-stone-500 transition-colors select-none hover:text-stone-800 has-checked:text-stone-800 has-focus-visible:ring-3 has-focus-visible:ring-ring/30"
        >
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={option.value === value}
            onChange={() => onValueChange(option.value)}
            className="sr-only"
          />
          {option.label}
        </label>
      ))}
    </div>
  )
}

export { SegmentedControl }
