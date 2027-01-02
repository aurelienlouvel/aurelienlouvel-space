"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  ArrowTurnBackwardIcon,
  ArrowTurnForwardIcon,
  Copy01Icon,
  Delete02Icon,
  Download04Icon,
  FullscreenIcon,
  Upload04Icon,
} from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/Button";
import { Slider } from "@/components/ui/Slider";
import { cn } from "@/lib/utils";
import type { PlayArtifact } from "@/sanity/queries";
import {
  COMPOSITION_DEFAULT_SIZE,
  COMPOSITION_DOT_COLOR,
  COMPOSITION_DOTS_DEFAULTS,
  normalizeComposition,
  type PlayComposition,
  type PlayCompositionItem,
} from "../play-composition";
import { CARD_RADIUS, screenStyle, Stack } from "../PlaySticker";
import {
  compositionFromAutoLayout,
  duplicateItem,
  editorMedia,
  fitView,
  itemSize,
  newKey,
  normalizeAngle,
  removeItem,
  reorderItem,
  updateItem,
  type EditorMedia,
  type EditorView,
} from "./editor-model";

const DRAFT_KEY = "play-editor-draft-v1";
const PASSWORD_KEY = "play-editor-password";
const HISTORY_LIMIT = 100;

const EMPTY: PlayComposition = {
  size: COMPOSITION_DEFAULT_SIZE,
  items: [],
  dots: { ...COMPOSITION_DOTS_DEFAULTS },
};

type Drag =
  | { type: "pan"; sx: number; sy: number; view: EditorView }
  | { type: "move"; key: string; sx: number; sy: number; x: number; y: number }
  | { type: "scale"; key: string; cx: number; cy: number; dist: number; scale: number }
  | { type: "rotate"; key: string; cx: number; cy: number; angle: number; rotation: number };

function safeStorage<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

function same(a: PlayComposition, b: PlayComposition): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * Éditeur de la composition de /play : un grand carré où chaque artifact est
 * posé à la main (position, échelle, rotation), puis répété en tuiles sur
 * /play. Gestes : glisser une carte pour la déplacer (Alt pour la dupliquer,
 * Maj pour rester sur un axe), poignées d'angle pour l'échelle, poignée du
 * haut pour la rotation (Maj : par pas de 15°), glisser le fond pour se
 * déplacer, molette pour défiler, Ctrl/Cmd + molette pour zoomer.
 */
export function PlayEditor({
  artifacts,
  saved,
}: {
  artifacts: PlayArtifact[];
  saved: PlayComposition | null;
}) {
  const media = useMemo(() => editorMedia(artifacts), [artifacts]);
  const mediaById = useMemo(() => new Map(media.map((m) => [m.id, m])), [media]);

  // Les éléments dont l'artifact n'existe plus (supprimé de Sanity) sont écartés.
  const initial = useMemo(() => {
    const base = saved ?? EMPTY;
    return { ...base, items: base.items.filter((it) => mediaById.has(it.artifactId)) };
  }, [saved, mediaById]);

  const [composition, setComposition] = useState<PlayComposition>(initial);
  const [lastSaved, setLastSaved] = useState<PlayComposition>(initial);
  const [selected, setSelected] = useState<string | null>(null);
  // Historique dans des refs : annuler touche aux deux piles et à la composition d'un coup.
  const pastRef = useRef<PlayComposition[]>([]);
  const futureRef = useRef<PlayComposition[]>([]);
  const [historyCounts, setHistoryCounts] = useState({ past: 0, future: 0 });
  const syncHistory = useCallback(
    () => setHistoryCounts({ past: pastRef.current.length, future: futureRef.current.length }),
    [],
  );
  const [view, setView] = useState<EditorView>({ x: 0, y: 0, zoom: 0.2 });
  const [showRepeat, setShowRepeat] = useState(true);
  const [ghostOpacity, setGhostOpacity] = useState(0.35);
  const [draftRestored, setDraftRestored] = useState(false);
  const [saveConfigured, setSaveConfigured] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<{ tone: "ok" | "error" | "info"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  // Miroirs pour les gestionnaires d'événements (fenêtre, molette), qui vivent hors du rendu.
  const compositionRef = useRef(composition);
  const viewRef = useRef(view);
  useEffect(() => {
    compositionRef.current = composition;
    viewRef.current = view;
  }, [composition, view]);
  const viewportRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<Drag | null>(null);
  /** État avant le geste ou la saisie en cours : poussé dans l'historique à la fin. */
  const editStartRef = useRef<PlayComposition | null>(null);
  const spaceRef = useRef(false);

  const selectedItem = composition.items.find((it) => it._key === selected) ?? null;
  const dirty = !same(composition, lastSaved);

  // ── Historique ──────────────────────────────────────────────────────────
  const pushHistory = useCallback((before: PlayComposition) => {
    pastRef.current = [...pastRef.current.slice(-HISTORY_LIMIT + 1), before];
    futureRef.current = [];
    syncHistory();
  }, [syncHistory]);

  /** Changement en une fois (bouton, raccourci) : il entre dans l'historique. */
  const commit = useCallback(
    (next: PlayComposition) => {
      const before = compositionRef.current;
      if (same(before, next)) return;
      pushHistory(before);
      setComposition(next);
    },
    [pushHistory],
  );

  /** Début / fin d'un changement continu (glisser, saisie, curseur). */
  const beginEdit = useCallback(() => {
    if (!editStartRef.current) editStartRef.current = compositionRef.current;
  }, []);
  const endEdit = useCallback(() => {
    const before = editStartRef.current;
    editStartRef.current = null;
    if (before && !same(before, compositionRef.current)) pushHistory(before);
  }, [pushHistory]);

  const undo = useCallback(() => {
    const prev = pastRef.current.at(-1);
    if (!prev) return;
    pastRef.current = pastRef.current.slice(0, -1);
    futureRef.current = [compositionRef.current, ...futureRef.current];
    setComposition(prev);
    syncHistory();
  }, [syncHistory]);
  const redo = useCallback(() => {
    const next = futureRef.current[0];
    if (!next) return;
    futureRef.current = futureRef.current.slice(1);
    pastRef.current = [...pastRef.current, compositionRef.current];
    setComposition(next);
    syncHistory();
  }, [syncHistory]);

  // ── Brouillon local, mot de passe, état de la sauvegarde ────────────────
  useEffect(() => {
    const raw = safeStorage(() => localStorage.getItem(DRAFT_KEY), null);
    if (raw) {
      const draft = safeStorage(() => normalizeComposition(JSON.parse(raw)), null);
      if (draft && !same(draft, initial)) {
        draft.items = draft.items.filter((it) => mediaById.has(it.artifactId));
        // Lecture du stockage local au montage : impossible pendant le rendu serveur.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setComposition(draft);
        setDraftRestored(true);
      }
    }
    setPassword(safeStorage(() => localStorage.getItem(PASSWORD_KEY) ?? "", ""));
    fetch("/api/play-composition")
      .then((r) => r.json())
      .then((d: { configured?: boolean }) => setSaveConfigured(Boolean(d.configured)))
      .catch(() => setSaveConfigured(false));
    // Une seule fois, au montage.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    safeStorage(() => {
      if (same(composition, lastSaved)) localStorage.removeItem(DRAFT_KEY);
      else localStorage.setItem(DRAFT_KEY, JSON.stringify(composition));
    }, undefined);
  }, [composition, lastSaved]);

  // ── Vue ─────────────────────────────────────────────────────────────────
  const fit = useCallback(() => {
    const el = viewportRef.current;
    if (!el) return;
    setView(fitView(compositionRef.current.size, el.clientWidth, el.clientHeight));
  }, []);
  useEffect(() => {
    fit();
  }, [fit]);

  const viewCenterWorld = useCallback(() => {
    const el = viewportRef.current;
    const v = viewRef.current;
    if (!el) return { x: 0, y: 0 };
    return { x: (el.clientWidth / 2 - v.x) / v.zoom, y: -(el.clientHeight / 2 - v.y) / v.zoom };
  }, []);

  // Molette : défilement ; Ctrl/Cmd (ou pincement du trackpad) : zoom autour du pointeur.
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    function onWheel(e: WheelEvent) {
      e.preventDefault();
      const v = viewRef.current;
      if (e.ctrlKey || e.metaKey) {
        const rect = el!.getBoundingClientRect();
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        const zoom = Math.min(4, Math.max(0.02, v.zoom * Math.exp(-e.deltaY * 0.01)));
        const k = zoom / v.zoom;
        setView({ x: px - (px - v.x) * k, y: py - (py - v.y) * k, zoom });
      } else {
        setView({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY });
      }
    }
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  // ── Actions ─────────────────────────────────────────────────────────────
  const addArtifact = useCallback(
    (id: string) => {
      const c = viewCenterWorld();
      const item: PlayCompositionItem = {
        _key: newKey(),
        artifactId: id,
        x: Math.round(c.x),
        y: Math.round(c.y),
        scale: 1,
        rotation: 0,
      };
      commit({ ...compositionRef.current, items: [...compositionRef.current.items, item] });
      setSelected(item._key);
    },
    [commit, viewCenterWorld],
  );

  const duplicateSelected = useCallback(() => {
    if (!selected) return;
    const r = duplicateItem(compositionRef.current, selected);
    commit(r.composition);
    if (r.key) setSelected(r.key);
  }, [commit, selected]);

  const deleteSelected = useCallback(() => {
    if (!selected) return;
    commit(removeItem(compositionRef.current, selected));
    setSelected(null);
  }, [commit, selected]);

  const patchSelected = useCallback(
    (patch: Partial<PlayCompositionItem>) => {
      if (!selected) return;
      setComposition((c) => updateItem(c, selected, patch));
    },
    [selected],
  );

  // ── Clavier ─────────────────────────────────────────────────────────────
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (target && (target.closest("input, textarea, select") || target.isContentEditable)) return;
      const mod = e.metaKey || e.ctrlKey;
      if (e.code === "Space") {
        spaceRef.current = true;
        e.preventDefault();
        return;
      }
      if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo();
        return;
      }
      if (mod && e.key.toLowerCase() === "d") {
        e.preventDefault();
        duplicateSelected();
        return;
      }
      if (e.key === "Escape") {
        setSelected(null);
        return;
      }
      if (!selected) return;
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        deleteSelected();
        return;
      }
      if (e.key === "]" || e.key === "[") {
        commit(reorderItem(compositionRef.current, selected, e.key === "]"));
        return;
      }
      const step = e.shiftKey ? 50 : 5;
      const nudge: Record<string, [number, number]> = {
        ArrowLeft: [-step, 0],
        ArrowRight: [step, 0],
        ArrowUp: [0, step],
        ArrowDown: [0, -step],
      };
      const d = nudge[e.key];
      if (d) {
        e.preventDefault();
        const item = compositionRef.current.items.find((it) => it._key === selected);
        if (item) {
          commit(updateItem(compositionRef.current, selected, { x: item.x + d[0], y: item.y + d[1] }));
        }
      }
    }
    function onKeyUp(e: KeyboardEvent) {
      if (e.code === "Space") spaceRef.current = false;
    }
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [commit, deleteSelected, duplicateSelected, redo, undo, selected]);

  // ── Gestes ──────────────────────────────────────────────────────────────
  const localPoint = useCallback((e: { clientX: number; clientY: number }) => {
    const rect = viewportRef.current?.getBoundingClientRect();
    return { x: e.clientX - (rect?.left ?? 0), y: e.clientY - (rect?.top ?? 0) };
  }, []);

  const screenCenterOf = useCallback((item: PlayCompositionItem) => {
    const v = viewRef.current;
    return { x: v.x + item.x * v.zoom, y: v.y - item.y * v.zoom };
  }, []);

  useEffect(() => {
    function onMove(e: PointerEvent) {
      const drag = dragRef.current;
      if (!drag) return;
      const p = localPoint(e);
      if (drag.type === "pan") {
        setView({ ...drag.view, x: drag.view.x + p.x - drag.sx, y: drag.view.y + p.y - drag.sy });
        return;
      }
      const zoom = viewRef.current.zoom;
      if (drag.type === "move") {
        let dx = (p.x - drag.sx) / zoom;
        let dy = -(p.y - drag.sy) / zoom;
        if (e.shiftKey) {
          if (Math.abs(dx) > Math.abs(dy)) dy = 0;
          else dx = 0;
        }
        setComposition((c) =>
          updateItem(c, drag.key, { x: Math.round(drag.x + dx), y: Math.round(drag.y + dy) }),
        );
      } else if (drag.type === "scale") {
        const dist = Math.hypot(p.x - drag.cx, p.y - drag.cy);
        const scale = Math.min(10, Math.max(0.05, (drag.scale * dist) / Math.max(1, drag.dist)));
        setComposition((c) => updateItem(c, drag.key, { scale: Math.round(scale * 1000) / 1000 }));
      } else if (drag.type === "rotate") {
        const angle = (Math.atan2(p.y - drag.cy, p.x - drag.cx) * 180) / Math.PI;
        let rotation = normalizeAngle(drag.rotation + angle - drag.angle);
        rotation = e.shiftKey ? Math.round(rotation / 15) * 15 : Math.round(rotation * 10) / 10;
        setComposition((c) => updateItem(c, drag.key, { rotation }));
      }
    }
    function onUp() {
      if (!dragRef.current) return;
      const wasEdit = dragRef.current.type !== "pan";
      dragRef.current = null;
      document.body.style.cursor = "";
      if (wasEdit) endEdit();
    }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [endEdit, localPoint]);

  const startPan = useCallback(
    (e: ReactPointerEvent) => {
      const p = localPoint(e);
      dragRef.current = { type: "pan", sx: p.x, sy: p.y, view: viewRef.current };
      document.body.style.cursor = "grabbing";
    },
    [localPoint],
  );

  const onBackgroundPointerDown = useCallback(
    (e: ReactPointerEvent) => {
      if (e.button !== 0 && e.button !== 1) return;
      e.preventDefault();
      if (e.button === 0 && !spaceRef.current) setSelected(null);
      startPan(e);
    },
    [startPan],
  );

  const onItemPointerDown = useCallback(
    (e: ReactPointerEvent, key: string) => {
      if (e.button === 1 || spaceRef.current) {
        startPan(e);
        return;
      }
      if (e.button !== 0) return;
      e.stopPropagation();
      e.preventDefault();
      beginEdit();
      let dragKey = key;
      // Alt + glisser : on emporte une copie, l'original reste en place.
      if (e.altKey) {
        const r = duplicateItem(compositionRef.current, key, 0);
        if (r.key) {
          setComposition(r.composition);
          compositionRef.current = r.composition;
          dragKey = r.key;
        }
      }
      const item = compositionRef.current.items.find((it) => it._key === dragKey);
      if (!item) return;
      setSelected(dragKey);
      const p = localPoint(e);
      dragRef.current = { type: "move", key: dragKey, sx: p.x, sy: p.y, x: item.x, y: item.y };
      document.body.style.cursor = "move";
    },
    [beginEdit, localPoint, startPan],
  );

  const onHandlePointerDown = useCallback(
    (e: ReactPointerEvent, kind: "scale" | "rotate") => {
      if (!selectedItem || e.button !== 0) return;
      e.stopPropagation();
      e.preventDefault();
      beginEdit();
      const c = screenCenterOf(selectedItem);
      const p = localPoint(e);
      if (kind === "scale") {
        dragRef.current = {
          type: "scale",
          key: selectedItem._key,
          cx: c.x,
          cy: c.y,
          dist: Math.hypot(p.x - c.x, p.y - c.y),
          scale: selectedItem.scale,
        };
        document.body.style.cursor = "nwse-resize";
      } else {
        dragRef.current = {
          type: "rotate",
          key: selectedItem._key,
          cx: c.x,
          cy: c.y,
          angle: (Math.atan2(p.y - c.y, p.x - c.x) * 180) / Math.PI,
          rotation: selectedItem.rotation,
        };
        document.body.style.cursor = "grabbing";
      }
    },
    [beginEdit, localPoint, screenCenterOf, selectedItem],
  );

  // ── Sauvegarde, export, import ──────────────────────────────────────────
  const save = useCallback(async () => {
    setSaving(true);
    setStatus(null);
    try {
      const res = await fetch("/api/play-composition", {
        method: "POST",
        headers: { "content-type": "application/json", "x-play-editor-password": password },
        body: JSON.stringify(compositionRef.current),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setStatus({ tone: "error", text: data.error ?? `Erreur ${res.status}` });
        return;
      }
      safeStorage(() => localStorage.setItem(PASSWORD_KEY, password), undefined);
      setLastSaved(compositionRef.current);
      setDraftRestored(false);
      const time = new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
      setStatus({ tone: "ok", text: `Sauvé à ${time}. /play se met à jour d'ici une minute.` });
    } catch {
      setStatus({ tone: "error", text: "Le serveur ne répond pas." });
    } finally {
      setSaving(false);
    }
  }, [password]);

  const exportJson = useCallback(() => {
    const json = JSON.stringify(compositionRef.current, null, 2);
    navigator.clipboard?.writeText(json).catch(() => {});
    const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "play-composition.json";
    a.click();
    URL.revokeObjectURL(url);
    setStatus({ tone: "info", text: "JSON téléchargé (et copié)." });
  }, []);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const importJson = useCallback(
    async (file: File) => {
      try {
        const next = normalizeComposition(JSON.parse(await file.text()));
        next.items = next.items.filter((it) => mediaById.has(it.artifactId));
        commit(next);
        setSelected(null);
        setStatus({ tone: "info", text: `${next.items.length} éléments importés.` });
      } catch {
        setStatus({ tone: "error", text: "Fichier JSON illisible." });
      }
    },
    [commit, mediaById],
  );

  const seedFromAuto = useCallback(async () => {
    if (
      compositionRef.current.items.length > 0 &&
      !window.confirm("Remplacer la composition actuelle par le placement automatique ?")
    ) {
      return;
    }
    const next = await compositionFromAutoLayout(media, compositionRef.current);
    commit(next);
    setSelected(null);
    const el = viewportRef.current;
    if (el) setView(fitView(next.size, el.clientWidth, el.clientHeight));
  }, [commit, media]);

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const it of composition.items) m.set(it.artifactId, (m.get(it.artifactId) ?? 0) + 1);
    return m;
  }, [composition.items]);

  // ── Rendu ───────────────────────────────────────────────────────────────
  const { size, dots } = composition;
  const spacingPx = Math.max(4, dots.spacing * view.zoom);
  const dotRadius = Math.max(0.3, dots.size / 2);
  const dotBackground = dots.enabled && dots.opacity > 0.003
    ? {
        backgroundImage: `radial-gradient(circle at 50% 50%, ${hexAlpha(COMPOSITION_DOT_COLOR, dots.opacity)} 0, ${hexAlpha(COMPOSITION_DOT_COLOR, dots.opacity)} ${dotRadius}px, transparent ${dotRadius + 0.8}px)`,
        backgroundSize: `${spacingPx}px ${spacingPx}px`,
        backgroundPosition: `${positiveMod(view.x, spacingPx) - spacingPx / 2}px ${positiveMod(view.y, spacingPx) - spacingPx / 2}px`,
      }
    : undefined;

  const offsets: [number, number][] = showRepeat
    ? [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => [dx, dy] as [number, number]))
    : [[0, 0]];

  return (
    <div className="fixed inset-0 z-50 flex bg-white text-sm text-foreground">
      {/* Bibliothèque d'artifacts */}
      <aside className="flex w-64 shrink-0 flex-col border-r border-border bg-background">
        <div className="flex items-center justify-between gap-2 border-b border-border p-3">
          <div>
            <p className="font-medium">Composition de Play</p>
            <p className="text-xs text-muted-foreground">
              {composition.items.length} élément{composition.items.length > 1 ? "s" : ""} posé
              {composition.items.length > 1 ? "s" : ""}
            </p>
          </div>
          <a href="/play" className="text-xs text-muted-foreground underline-offset-4 hover:underline">
            Quitter
          </a>
        </div>
        <div className="flex flex-col gap-1 border-b border-border p-3">
          <Button variant="outline" size="sm" onClick={seedFromAuto}>
            Partir du placement auto
          </Button>
          <Button
            variant="ghost"
            size="sm"
            disabled={composition.items.length === 0}
            onClick={() => {
              if (window.confirm("Retirer tous les éléments du carré ?")) {
                commit({ ...composition, items: [] });
                setSelected(null);
              }
            }}
          >
            Tout retirer
          </Button>
        </div>
        <p className="px-3 pt-3 text-xs text-muted-foreground">Cliquer pour ajouter au centre de la vue</p>
        <ul className="flex-1 overflow-y-auto p-2">
          {media.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                onClick={() => addArtifact(m.id)}
                className="flex w-full items-center gap-2 rounded-lg p-1.5 text-left hover:bg-muted"
              >
                <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted">
                  {m.kind === "video" ? (
                    <video src={m.thumb} muted preload="metadata" className="size-full object-cover" />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={m.thumb} alt="" className={cn("size-full", m.cutout ? "object-contain" : "object-cover")} />
                  )}
                </span>
                <span className="min-w-0 flex-1 truncate">{m.title}</span>
                <span
                  className={cn(
                    "shrink-0 rounded-full px-1.5 text-xs tabular-nums",
                    counts.get(m.id) ? "bg-foreground text-background" : "text-muted-foreground",
                  )}
                >
                  {counts.get(m.id) ?? 0}
                </span>
                <HugeiconsIcon icon={Add01Icon} className="size-4 shrink-0 text-muted-foreground" />
              </button>
            </li>
          ))}
        </ul>
      </aside>

      {/* Plan de travail */}
      <div
        ref={viewportRef}
        className="relative flex-1 touch-none overflow-hidden select-none"
        style={dotBackground}
        onPointerDown={onBackgroundPointerDown}
        onContextMenu={(e) => e.preventDefault()}
      >
        {/* Le monde : origine au centre du carré, 1 unité = `zoom` px. */}
        <div
          className="pointer-events-none absolute top-0 left-0 origin-top-left"
          style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})` }}
        >
          {offsets.map(([ox, oy]) => {
            const main = ox === 0 && oy === 0;
            return (
              <div
                key={`${ox},${oy}`}
                className="absolute top-0 left-0"
                style={{
                  transform: `translate(${ox * size}px, ${oy * size}px)`,
                  opacity: main ? 1 : ghostOpacity,
                }}
              >
                {composition.items.map((item) => (
                  <EditorCard
                    key={item._key}
                    item={item}
                    media={mediaById.get(item.artifactId)}
                    interactive={main}
                    onPointerDown={onItemPointerDown}
                  />
                ))}
              </div>
            );
          })}
          {/* Bord du carré : la tuile qui se répète. */}
          <div
            className="absolute border-dashed border-zinc-400"
            style={{
              left: -size / 2,
              top: -size / 2,
              width: size,
              height: size,
              borderWidth: 1.5 / view.zoom,
            }}
          />
        </div>

        {/* Cadre de sélection, en pixels écran pour garder des poignées de taille fixe. */}
        {selectedItem && (
          <SelectionBox
            item={selectedItem}
            media={mediaById.get(selectedItem.artifactId)}
            view={view}
            onHandlePointerDown={onHandlePointerDown}
          />
        )}

        <div className="pointer-events-none absolute right-3 bottom-3 left-3 flex items-end justify-between gap-3 text-xs text-muted-foreground">
          <p className="max-w-xl rounded-lg bg-white/80 px-2 py-1 backdrop-blur">
            Glisser : déplacer (Alt copie, Maj un axe) · coins : échelle · rond du haut : rotation (Maj par
            15°) · fond ou Espace : se déplacer · Ctrl/Cmd + molette : zoom · flèches, Suppr, Cmd+D, [ ],
            Cmd+Z
          </p>
          <div className="pointer-events-auto flex items-center gap-1 rounded-lg bg-white/80 p-1 backdrop-blur">
            <span className="px-1 tabular-nums">{Math.round(view.zoom * 100)} %</span>
            <Button variant="ghost" size="icon-sm" onClick={fit} aria-label="Recadrer">
              <HugeiconsIcon icon={FullscreenIcon} />
            </Button>
          </div>
        </div>
      </div>

      {/* Réglages */}
      <aside className="flex w-72 shrink-0 flex-col overflow-y-auto border-l border-border bg-background">
        <Section title="Historique">
          <div className="flex gap-1">
            <Button variant="outline" size="sm" disabled={historyCounts.past === 0} onClick={undo}>
              <HugeiconsIcon icon={ArrowTurnBackwardIcon} data-icon="inline-start" />
              Annuler
            </Button>
            <Button variant="outline" size="sm" disabled={historyCounts.future === 0} onClick={redo}>
              <HugeiconsIcon icon={ArrowTurnForwardIcon} data-icon="inline-start" />
              Rétablir
            </Button>
          </div>
        </Section>

        <Section title={selectedItem ? (mediaById.get(selectedItem.artifactId)?.title ?? "Élément") : "Élément"}>
          {selectedItem ? (
            <div className="flex flex-col gap-2">
              <div className="grid grid-cols-2 gap-2">
                <NumberField label="X" value={selectedItem.x} step={10}
                  onFocus={beginEdit} onBlur={endEdit} onChange={(x) => patchSelected({ x })} />
                <NumberField label="Y" value={selectedItem.y} step={10}
                  onFocus={beginEdit} onBlur={endEdit} onChange={(y) => patchSelected({ y })} />
                <NumberField label="Échelle" value={selectedItem.scale} step={0.05} min={0.05} max={10}
                  onFocus={beginEdit} onBlur={endEdit} onChange={(scale) => patchSelected({ scale })} />
                <NumberField label="Rotation (°)" value={selectedItem.rotation} step={1}
                  onFocus={beginEdit} onBlur={endEdit}
                  onChange={(rotation) => patchSelected({ rotation: normalizeAngle(rotation) })} />
              </div>
              <div className="flex flex-wrap gap-1">
                <Button variant="outline" size="xs" onClick={duplicateSelected}>
                  <HugeiconsIcon icon={Copy01Icon} data-icon="inline-start" />
                  Dupliquer
                </Button>
                <Button variant="outline" size="xs"
                  onClick={() => commit(reorderItem(composition, selectedItem._key, true))}>
                  Devant
                </Button>
                <Button variant="outline" size="xs"
                  onClick={() => commit(reorderItem(composition, selectedItem._key, false))}>
                  Derrière
                </Button>
                <Button variant="outline" size="xs"
                  onClick={() => commit(updateItem(composition, selectedItem._key, { rotation: 0, scale: 1 }))}>
                  Réinitialiser
                </Button>
                <Button variant="destructive" size="xs" onClick={deleteSelected}>
                  <HugeiconsIcon icon={Delete02Icon} data-icon="inline-start" />
                  Retirer
                </Button>
              </div>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">Cliquer sur une carte pour la régler.</p>
          )}
        </Section>

        <Section title="Carré">
          <NumberField
            label="Côté (unités monde)"
            value={size}
            step={100}
            min={400}
            max={20000}
            onFocus={beginEdit}
            onBlur={endEdit}
            onChange={(v) => setComposition((c) => ({ ...c, size: Math.max(400, Math.round(v)) }))}
          />
          <label className="mt-3 flex items-center justify-between gap-2">
            <span>Voir la répétition</span>
            <input type="checkbox" checked={showRepeat} onChange={(e) => setShowRepeat(e.target.checked)} />
          </label>
          {showRepeat && (
            <SliderField label="Opacité des copies" value={ghostOpacity} min={0.05} max={1} step={0.05}
              onChange={setGhostOpacity} />
          )}
        </Section>

        <Section title="Fond de points">
          <label className="flex items-center justify-between gap-2">
            <span>Affiché</span>
            <input
              type="checkbox"
              checked={dots.enabled}
              onChange={(e) => commit({ ...composition, dots: { ...dots, enabled: e.target.checked } })}
            />
          </label>
          <SliderField label="Diamètre (px)" value={dots.size} min={0.5} max={6} step={0.1}
            onStart={beginEdit} onEnd={endEdit}
            onChange={(v) => setComposition((c) => ({ ...c, dots: { ...c.dots, size: v } }))} />
          <SliderField label="Espacement" value={dots.spacing} min={16} max={160} step={2}
            onStart={beginEdit} onEnd={endEdit}
            onChange={(v) => setComposition((c) => ({ ...c, dots: { ...c.dots, spacing: v } }))} />
          <SliderField label="Opacité" value={dots.opacity} min={0} max={0.6} step={0.01}
            onStart={beginEdit} onEnd={endEdit}
            onChange={(v) => setComposition((c) => ({ ...c, dots: { ...c.dots, opacity: v } }))} />
        </Section>

        <Section title="Sauvegarde">
          {draftRestored && dirty && (
            <div className="mb-2 rounded-lg bg-muted p-2 text-xs">
              Brouillon local restauré (non sauvé).{" "}
              <button
                type="button"
                className="underline underline-offset-2"
                onClick={() => {
                  commit(lastSaved);
                  setDraftRestored(false);
                }}
              >
                Revenir à la version sauvée
              </button>
            </div>
          )}
          {saveConfigured === false ? (
            <p className="mb-2 text-xs text-muted-foreground">
              La sauvegarde directe n&apos;est pas encore configurée sur ce déploiement
              (SANITY_API_WRITE_TOKEN et PLAY_EDITOR_PASSWORD). Le brouillon reste dans ce navigateur, et
              l&apos;export JSON marche.
            </p>
          ) : (
            <input
              type="password"
              value={password}
              placeholder="Mot de passe"
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") save();
              }}
              className="mb-2 h-8 w-full rounded-lg border border-border bg-background px-2"
            />
          )}
          <Button
            className="w-full"
            disabled={saving || !dirty || saveConfigured === false || !password}
            onClick={save}
          >
            {saving ? "Sauvegarde…" : dirty ? "Sauver" : "Rien à sauver"}
          </Button>
          {status && (
            <p
              className={cn(
                "mt-2 text-xs",
                status.tone === "error" ? "text-destructive" : "text-muted-foreground",
              )}
            >
              {status.text}
            </p>
          )}
          <div className="mt-3 flex gap-1">
            <Button variant="outline" size="xs" onClick={exportJson}>
              <HugeiconsIcon icon={Download04Icon} data-icon="inline-start" />
              Exporter
            </Button>
            <Button variant="outline" size="xs" onClick={() => fileInputRef.current?.click()}>
              <HugeiconsIcon icon={Upload04Icon} data-icon="inline-start" />
              Importer
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) importJson(f);
                e.target.value = "";
              }}
            />
          </div>
        </Section>
      </aside>
    </div>
  );
}

function EditorCard({
  item,
  media,
  interactive,
  onPointerDown,
}: {
  item: PlayCompositionItem;
  media: EditorMedia | undefined;
  interactive: boolean;
  onPointerDown: (e: ReactPointerEvent, key: string) => void;
}) {
  const { w, h } = itemSize(item, media);
  const cutout = media?.cutout ?? false;
  const radius = cutout && !media?.rounded ? 0 : Math.min(CARD_RADIUS, w / 2, h / 2);
  const fit = media?.frame ? screenStyle(media.frame, w) : undefined;
  return (
    <div
      className={cn(
        "absolute overflow-hidden",
        // Un PNG détouré se pose sans fond ni cadre, comme sur /play.
        !cutout && "bg-zinc-100 ring-1 ring-black/10",
        interactive && "pointer-events-auto cursor-move",
      )}
      style={{
        left: item.x - w / 2,
        top: -item.y - h / 2,
        width: w,
        height: h,
        borderRadius: radius,
        transform: `rotate(${item.rotation}deg)`,
      }}
      onPointerDown={interactive ? (e) => onPointerDown(e, item._key) : undefined}
    >
      {media?.stack ? (
        <Stack stack={media.stack} width={w} autoPlay={interactive} />
      ) : media?.kind === "video" ? (
        <video
          src={media.src}
          muted
          loop
          playsInline
          autoPlay={interactive}
          preload={interactive ? "auto" : "metadata"}
          className="pointer-events-none size-full object-cover"
          style={fit}
        />
      ) : media?.src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={media.src} alt="" draggable={false} className="pointer-events-none size-full object-cover" style={fit} />
      ) : null}
      {media?.frame && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={media.frame.src} alt="" draggable={false} className="pointer-events-none absolute inset-0 size-full" />
      )}
    </div>
  );
}

function SelectionBox({
  item,
  media,
  view,
  onHandlePointerDown,
}: {
  item: PlayCompositionItem;
  media: EditorMedia | undefined;
  view: EditorView;
  onHandlePointerDown: (e: ReactPointerEvent, kind: "scale" | "rotate") => void;
}) {
  const { w, h } = itemSize(item, media);
  const cx = view.x + item.x * view.zoom;
  const cy = view.y - item.y * view.zoom;
  const corners = ["-top-1.5 -left-1.5", "-top-1.5 -right-1.5", "-bottom-1.5 -left-1.5", "-bottom-1.5 -right-1.5"];
  return (
    <div
      className="pointer-events-none absolute top-0 left-0 outline-2 outline-sky-500"
      style={{
        width: w * view.zoom,
        height: h * view.zoom,
        transform: `translate(${cx}px, ${cy}px) translate(-50%, -50%) rotate(${item.rotation}deg)`,
      }}
    >
      {corners.map((c) => (
        <span
          key={c}
          className={cn(
            "pointer-events-auto absolute size-3 cursor-nwse-resize rounded-sm border-2 border-sky-500 bg-white",
            c,
          )}
          onPointerDown={(e) => onHandlePointerDown(e, "scale")}
        />
      ))}
      <span className="absolute -top-6 left-1/2 h-6 w-px -translate-x-1/2 bg-sky-500" />
      <span
        className="pointer-events-auto absolute -top-8 left-1/2 size-3.5 -translate-x-1/2 cursor-grab rounded-full border-2 border-sky-500 bg-white"
        onPointerDown={(e) => onHandlePointerDown(e, "rotate")}
      />
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-b border-border p-3">
      <h2 className="mb-2 truncate text-xs font-medium tracking-wide text-muted-foreground uppercase">{title}</h2>
      {children}
    </section>
  );
}

function NumberField({
  label,
  value,
  step,
  min,
  max,
  onChange,
  onFocus,
  onBlur,
}: {
  label: string;
  value: number;
  step: number;
  min?: number;
  max?: number;
  onChange: (v: number) => void;
  onFocus?: () => void;
  onBlur?: () => void;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs text-muted-foreground">{label}</span>
      <input
        type="number"
        value={Number.isFinite(value) ? Math.round(value * 1000) / 1000 : 0}
        step={step}
        min={min}
        max={max}
        onFocus={onFocus}
        onBlur={onBlur}
        onChange={(e) => {
          const v = parseFloat(e.target.value);
          if (Number.isFinite(v)) onChange(min !== undefined || max !== undefined ? clamp(v, min, max) : v);
        }}
        className="h-8 w-full rounded-lg border border-border bg-background px-2 tabular-nums"
      />
    </label>
  );
}

function SliderField({
  label,
  value,
  min,
  max,
  step,
  onChange,
  onStart,
  onEnd,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  onStart?: () => void;
  onEnd?: () => void;
}) {
  return (
    <div className="mt-3 flex flex-col gap-1.5">
      <div className="flex justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="tabular-nums">{Math.round(value * 100) / 100}</span>
      </div>
      <Slider
        value={value}
        min={min}
        max={max}
        step={step}
        onValueChange={(v) => {
          onStart?.();
          onChange(typeof v === "number" ? v : v[0]);
        }}
        onValueCommitted={() => onEnd?.()}
      />
    </div>
  );
}

function clamp(v: number, min?: number, max?: number) {
  return Math.min(max ?? Infinity, Math.max(min ?? -Infinity, v));
}

function positiveMod(v: number, m: number) {
  return ((v % m) + m) % m;
}

function hexAlpha(hex: string, alpha: number) {
  const n = parseInt(hex.replace("#", ""), 16);
  return `rgb(${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255} / ${alpha.toFixed(3)})`;
}
