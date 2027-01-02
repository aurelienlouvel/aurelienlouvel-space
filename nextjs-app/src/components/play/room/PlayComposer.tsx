"use client";

import { useEffect, useRef, useState, type Ref } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowUp02Icon } from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useMessages } from "@/i18n/LocaleContext";
import { LIMITS, type Visitor } from "@/lib/play-room/protocol";
import { CommentPin } from "./CommentPin";
import { FloatingCard } from "./FloatingCard";

/** Le commentaire qu'on écrit, à l'endroit où on a cliqué. */
export function PlayComposer({
  at,
  name,
  color,
  onSend,
  elRef,
}: Visitor & {
  at: { x: number; y: number };
  onSend: (text: string) => void;
  elRef: Ref<HTMLDivElement>;
}) {
  const t = useMessages().room;
  const [text, setText] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    // La carte reste cachée le temps de trouver sa place : un champ caché ne prend pas le focus.
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => inputRef.current?.focus()));
    return () => cancelAnimationFrame(frame);
  }, [at]);

  return (
    <div ref={elRef} className="play-mark" data-open="">
      <div data-play-mark="" className="play-unzoom">
        <CommentPin name={name} color={color} className="absolute bottom-0 left-0" />
        <FloatingCard at={at}>
          <form
            className="flex items-center gap-1 p-1.5"
            onSubmit={(e) => {
              e.preventDefault();
              if (text.trim()) onSend(text);
            }}
          >
            <Input
              ref={inputRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={LIMITS.comment}
              placeholder={t.commentPlaceholder}
              aria-label={t.comment}
              autoComplete="off"
              className="h-10 border-0 bg-transparent px-2.5 focus-visible:ring-0"
            />
            <Button
              type="submit"
              size="icon-lg"
              disabled={!text.trim()}
              aria-label={t.send}
              className="rounded-[14px] bg-main-50 text-main-500 hover:bg-main-100"
            >
              <HugeiconsIcon icon={ArrowUp02Icon} strokeWidth={2} />
            </Button>
          </form>
        </FloatingCard>
      </div>
    </div>
  );
}
