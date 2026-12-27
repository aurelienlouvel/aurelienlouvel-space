import type { ComponentProps } from "react";
import { Icon } from "@/components/primitives/Icon";

// Icon beside a story card's title. One size and weight for every card, tuned
// to sit with the 12px medium uppercase label without outweighing it.
export function StoryIcon(
  props: Pick<ComponentProps<typeof Icon>, "name" | "fallback">,
) {
  return <Icon {...props} size={16} strokeWidth={1.75} />;
}
