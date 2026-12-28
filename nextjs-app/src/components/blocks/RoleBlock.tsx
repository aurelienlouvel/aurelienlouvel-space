"use client";

import { useRef, useState, useLayoutEffect } from "react";
import { Role } from "@/components/primitives/Role";
import { MetaLabel } from "@/components/blocks/MetaLabel";
import { useMessages } from "@/i18n/LocaleContext";
import { CapIcon } from "@hugeicons/core-free-icons";

const MAX_WIDTH = 320;
const GAP = 4; // gap-1 = 4px

type RoleItem = {
  _id: string;
  name: string;
  icon: string | null;
};

export function RoleBlock({ roles }: { roles: RoleItem[] }) {
  const t = useMessages().project;
  const chipsRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState<number | null>(null);

  useLayoutEffect(() => {
    const el = chipsRef.current;
    if (!el) return;

    function measure() {
      if (!el) return;
      const chips = Array.from(el.children) as HTMLElement[];
      if (!chips.length) return;

      // Group chips by row using their layout position. offset* and not
      // getBoundingClientRect: the /play panel scales in, which would shrink
      // the measure. +1 because offsetWidth rounds down.
      const rows = new Map<number, number>();
      for (const chip of chips) {
        const top = chip.offsetTop;
        // Initialize row at -GAP so first chip gives exactly its width
        rows.set(top, (rows.get(top) ?? -GAP) + GAP + chip.offsetWidth + 1);
      }

      const maxRowWidth = Math.max(...rows.values());
      setWidth(Math.min(Math.ceil(maxRowWidth), MAX_WIDTH));
    }

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div style={width !== null ? { width } : undefined}>
      <MetaLabel icon={CapIcon}>{roles.length > 1 ? t.roles : t.role}</MetaLabel>
      <div
        ref={chipsRef}
        className="flex flex-wrap gap-1"
        style={{ maxWidth: MAX_WIDTH }}
      >
        {roles.map((role, i) => (
          <Role
            key={role._id}
            name={role.name}
            icon={role.icon}
            comma={i < roles.length - 1}
          />
        ))}
      </div>
    </div>
  );
}
