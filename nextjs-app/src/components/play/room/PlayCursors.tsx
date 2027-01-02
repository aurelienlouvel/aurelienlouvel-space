"use client";

import { useEffect, useRef, type Ref } from "react";
import type { Visitor } from "@/lib/play-room/protocol";
import { cn } from "@/lib/utils";
import { PLAY_TUNING } from "../play-engine";
import { CommentPin } from "./CommentPin";
import { PixelSticker } from "./PixelSticker";
import { STICKER_SIZE } from "./PlayMark";
import type { PlayTool } from "./play-room";
import { VISITOR, visitorStyle } from "./visitor-colors";

function NameTag({ name, color, className }: Visitor & { className?: string }) {
  return (
    <span
      className={cn(
        "absolute rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-white",
        VISITOR.solid,
        className,
      )}
      style={visitorStyle(color)}
    >
      {name}
    </span>
  );
}

/** Le curseur d'un autre visiteur, déplacé par `play-engine.ts`. */
export function PeerCursor({ name, color, elRef }: Visitor & { elRef: Ref<HTMLDivElement> }) {
  return (
    <div
      ref={elRef}
      aria-hidden="true"
      className="pointer-events-none absolute top-0 left-0 z-10 transition-opacity duration-200"
      style={{ opacity: 0 }}
    >
      <svg viewBox="0 0 20 20" className={cn("size-5 overflow-visible drop-shadow-sm", VISITOR.ink)} style={visitorStyle(color)}>
        <path
          d="M1 1 L17 7.2 L9.8 9.8 L7.2 17 Z"
          fill="currentColor"
          stroke="#fff"
          strokeWidth="2"
          strokeLinejoin="round"
          paintOrder="stroke"
        />
      </svg>
      <NameTag name={name} color={color} className="top-4 left-4" />
    </div>
  );
}

/**
 * Ce qui suit son propre curseur, sans le remplacer (oré veut celui du système) : son pseudo, ou
 * l'aperçu du sticker ou du commentaire à poser. À la souris seulement.
 */
export function OwnCursor({ name, color, tool, drafting }: Visitor & { tool: PlayTool; drafting: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    const surface = el?.parentElement;
    if (!el || !surface) return;
    const hide = () => (el.style.opacity = "0");
    const onMove = (e: PointerEvent) => {
      const over =
        e.pointerType === "mouse" &&
        e.target instanceof Element &&
        surface.contains(e.target) &&
        !e.target.closest("[data-play-mark], [data-play-panel]");
      el.style.opacity = over ? "1" : "0";
      el.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
    };
    window.addEventListener("pointermove", onMove);
    document.documentElement.addEventListener("pointerleave", hide);
    return () => {
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", hide);
    };
  }, []);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none absolute top-0 left-0 z-10 transition-opacity duration-150"
      style={{ opacity: 0 }}
    >
      {tool.kind === "move" && <NameTag name={name} color={color} className="top-5 left-3" />}
      {tool.kind === "sticker" && (
        <span
          className="absolute -translate-1/2 opacity-80"
          style={{ width: STICKER_SIZE * PLAY_TUNING.camera.zoom, height: STICKER_SIZE * PLAY_TUNING.camera.zoom }}
        >
          <PixelSticker id={tool.sticker} className="size-full" />
        </span>
      )}
      {tool.kind === "comment" && !drafting && (
        <CommentPin name={name} color={color} className="absolute bottom-0 left-0 opacity-80" />
      )}
    </div>
  );
}
