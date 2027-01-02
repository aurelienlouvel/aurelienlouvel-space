"use client";

import {
  type ReactNode,
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useLocale, useMessages } from "@/i18n/LocaleContext";
import { INTL_LOCALES, type Locale } from "@/i18n/locale";
import { AnimatePresence, motion } from "motion/react";
import "mapbox-gl/dist/mapbox-gl.css";
import { HugeiconsIcon } from "@hugeicons/react";
import { StoryIcon } from "./StoryIcon";
import { EASE_IN_OUT, EASE_OUT } from "@/lib/easings";
import { FavoritesCard } from "./StoryFavoritesCards";
import {
  Backward02Icon,
  Bicycle01Icon,
  CloudAngledRainZapIcon,
  CloudBigRainIcon,
  CloudIcon,
  CloudLittleRainIcon,
  Cards02Icon,
  FavouriteIcon,
  FilmIcon,
  Forward02Icon,
  GithubIcon,
  GitCommitIcon,
  GameController03Icon,
  Image02Icon,
  MapPinpoint01Icon,
  MusicNote01Icon,
  RainIcon,
  Route01Icon,
  SnowIcon,
  StarIcon,
  StopWatchIcon,
  Sun01Icon,
  SunCloud01Icon,
  SwimmingIcon,
  Video01Icon,
  WalkingIcon,
  WorkoutRunIcon,
  ZapIcon,
} from "@hugeicons/core-free-icons";

export type BoardGame = {
  name: string;
  imageUrl: string;
  /** Width / height of the box itself, once cut out of its photo. */
  aspect: number;
  /** For a photo with a background: where the box sits in it. */
  cutout?: {
    /** Photo width and offsets, in % of the box's own width / height. */
    width: number;
    left: number;
    top: number;
    /** Outline of the box in the photo. */
    clipPath: string;
  };
};

export type StorySlide =
  | {
      type: "photo";
      /** One photo per lap of the stack, in order. */
      imageUrls: string[];
      alt: string | null;
      caption: string | null;
      cardTitle: string | null;
      icon: string | null;
    }
  | {
      type: "video";
      videoUrl: string | null;
      posterUrl?: string | null;
      // Wordmark shown at the bottom instead of the caption, which becomes its
      // alt text. The video's edges are blurred in the file itself (cheaper than a
      // backdrop blur over a playing video); the card darkens them.
      logoUrl?: string | null;
      // Seconds the card stays up, when it should last as long as its video.
      durationSec?: number;
      // Where the video was shot: cities in large, country in small below.
      // Replaces the caption.
      place?: { cities: string; country: string } | null;
      caption: string | null;
      cardTitle: string | null;
      icon: string | null;
    }
  | {
      type: "music";
      cardTitle: string | null;
      icon: string | null;
      variants: {
        url: string;
        artworkUrl: string | null;
        trackName: string | null;
        artistName: string | null;
        previewUrl: string | null;
        explicit: boolean;
      }[];
    }
  | {
      type: "fact";
      icon: string | null;
      label: string | null;
      value: string | null;
      imageUrl: string | null;
      imageColors: (string | null)[];
      tagline: string | null;
    }
  | {
      type: "strava";
      cardTitle: string | null;
      icon: string | null;
      activity: {
        activityName: string | null;
        activityType: string | null;
        speedKmh: number | null;
        distanceKm: number | null;
        durationSec: number | null;
        bpm: number | null;
        elevationM: number | null;
        path: { lat: number; lng: number }[];
        city: string | null;
      } | null;
    }
  | {
      type: "github";
      cardTitle: string | null;
      icon: string | null;
      repo: string | null;
      message: string | null;
      contributions: Array<{ level: number }> | null;
      totalContributions: number | null;
      url: string | null;
    }
  | {
      type: "location";
      cardTitle: string | null;
      icon: string | null;
      label: string | null;
      timezone: string | null;
      temperature: number | null;
      weatherCode: number | null;
      lat: number | null;
      lon: number | null;
    }
  | {
      type: "videoGames";
      cardTitle: string | null;
      icon: string | null;
      backgroundUrl: string | null;
      games: {
        name: string | null;
        url: string | null;
        imageUrl: string | null;
        iconBg: string | null;
      }[];
    }
  | {
      type: "letterboxd";
      cardTitle: string | null;
      icon: string | null;
      /** Les derniers films vus, du plus récent au plus ancien. */
      films: {
        filmTitle: string;
        filmYear: string | null;
        /** Jour et mois abrégé du visionnage, dans la langue de la page. */
        watchedDay: string;
        watchedMonth: string;
        director: string | null;
        rating: number | null;
        posterUrl: string | null;
        filmUrl: string | null;
      }[];
    }
  | {
      type: "boardGames";
      cardTitle: string | null;
      icon: string | null;
      games: BoardGame[];
    }
  | {
      type: "favorites";
      kind: "apps" | "foundries" | "brands";
      cardTitle: string | null;
      icon: string | null;
      items: {
        _key: string;
        name: string;
        note: string | null;
        url: string | null;
        /** Lien d'affiliation / de parrainage : prioritaire au clic sur `url`. */
        affiliateUrl: string | null;
        logoUrl: string | null;
      }[];
    };

// GitHub contribution levels (dark theme greens)
const GH_LEVELS = [
  "rgba(255,255,255,0.06)",
  "#0e4429",
  "#006d32",
  "#26a641",
  "#39d353",
];

// ─── Map config ──────────────────────────────────────────────────────────────

// GL JS (3D / custom styles) requires a PUBLIC token (pk.*); secret sk.* tokens
// are rejected by GL JS, so we fall back to the static image when one is set.
const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? "";
const MAPBOX_IS_PUBLIC = MAPBOX_TOKEN.startsWith("pk.");
const MAPBOX_STYLE =
  process.env.NEXT_PUBLIC_MAPBOX_STYLE ??
  "mapbox://styles/aurelien-louvel/cmquvfo9v001v01qqgqp8685a";
// Sous 11, le style Mapbox éclaircit le sol et les rues blanches s'y perdent.
const MAP_ZOOM = 11;
// Centre fixe sur Paris, légèrement décalé à droite
const PARIS_CENTER: [number, number] = [2.378, 48.8585];

function formatPace(speedKmh: number): string {
  const pace = 60 / speedKmh;
  const mins = Math.floor(pace);
  const secs = Math.round((pace - mins) * 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

// "22m 10s" (or "1h 05m 10s" past an hour) — short labeled units.
function formatDuration(totalSec: number | null): string {
  if (totalSec == null) return "—";
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const ss = s.toString().padStart(2, "0");
  if (h > 0) return `${h}h ${m}m ${ss}s`;
  return `${m}m ${ss}s`;
}

function formatKm(km: number, locale: Locale): string {
  return km.toLocaleString(INTL_LOCALES[locale], {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
    useGrouping: false,
  });
}

function getActivityIcon(type: string | null) {
  const t = type?.toLowerCase() ?? "";
  if (t === "ride" || t === "virtualride" || t === "ebikeride")
    return Bicycle01Icon;
  if (t === "swim") return SwimmingIcon;
  if (t === "walk" || t === "hike") return WalkingIcon;
  return WorkoutRunIcon;
}

function getWeatherIcon(
  code: number | null,
): Parameters<typeof HugeiconsIcon>[0]["icon"] {
  if (code == null || code === 0) return Sun01Icon;
  if (code <= 2) return SunCloud01Icon;
  if (code <= 48) return CloudIcon;
  if (code <= 57) return CloudLittleRainIcon;
  if (code <= 67) return RainIcon;
  if (code <= 77) return SnowIcon;
  if (code <= 82) return CloudBigRainIcon;
  if (code <= 86) return SnowIcon;
  return CloudAngledRainZapIcon;
}

// ─── Shared primitives ─────────────────────────────────────────────────────────

// Shared "nothing to show yet" state — used while a card is still fetching,
// when a slide genuinely has no data (empty Sanity field), and as
// StoryStack's Suspense fallback for a slide whose own data promise hasn't
// resolved yet. Deliberately content-free: no icon, no label, just a neutral
// gradient, so it never looks like a broken/mislabeled card mid-stack.
export function PlaceholderSlide() {
  return (
    <div className="h-full w-full bg-gradient-to-br from-stone-200 to-stone-300" />
  );
}

function CardShell({
  bg,
  top,
  children,
}: {
  bg: string;
  top: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={`relative flex h-full w-full flex-col text-white ${bg}`}>
      <div className="flex items-center gap-1.5 p-4">{top}</div>
      <div className="mt-auto p-6">{children}</div>
    </div>
  );
}

// ───  Maps card ───────────────────────────────────────────────────────────

function LocationCard({
  slide,
}: {
  slide: Extract<StorySlide, { type: "location" }>;
}) {
  const t = useMessages().stories;
  const [now, setNow] = useState(() => new Date());
  const [pinPos, setPinPos] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  if (slide.lat == null || slide.lon == null) {
    return <PlaceholderSlide />;
  }

  const timeStr = new Intl.DateTimeFormat("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
    ...(slide.timezone ? { timeZone: slide.timezone } : {}),
  }).format(now);

  return (
    // `data-story-tone` passe le compte à rebours de StoryStack en foncé.
    <div
      data-story-tone="light"
      className="relative h-full w-full overflow-hidden bg-[#e8e8e8] text-zinc-700"
    >
      {/* Carte centrée sur Paris, pin positionné par map.project() */}
      <MapboxBackground
        lat={slide.lat}
        lon={slide.lon}
        onPinPosition={setPinPos}
      />

      {/* Pin exactement à l'adresse selon map.project() */}
      {pinPos && (
        <span
          className="absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center"
          style={{ left: `${pinPos.x}%`, top: `${pinPos.y}%` }}
        >
          <span className="absolute h-10 w-10 animate-slow-ping rounded-full bg-[#007AFF]/25" />
          <span className="relative block h-4 w-4 rounded-full bg-[#007AFF] shadow-lg ring-[3px] ring-white" />
        </span>
      )}

      {/* Top bar */}
      <div className="absolute inset-x-0 top-0 flex items-center gap-1.5 p-4">
        <StoryIcon name={slide.icon} fallback={MapPinpoint01Icon} />
        <span className="text-xs font-medium uppercase tracking-wide">
          {slide.cardTitle || t.location}
        </span>
      </div>

      {/* Bottom info */}
      <div className="absolute bottom-3 left-3 rounded-[14px] bg-white py-2.5 pl-3.5 pr-5 shadow-[0_1px_2px_rgba(0,0,0,0.06),0_4px_12px_rgba(0,0,0,0.08)]">
        {slide.label && (
          <p className="text-base font-semibold leading-tight">{slide.label}</p>
        )}
        <div
          className="mt-0.5 flex items-center gap-1 text-sm text-zinc-500"
          suppressHydrationWarning
        >
          <HugeiconsIcon
            icon={getWeatherIcon(slide.weatherCode)}
            size={14}
            strokeWidth={2}
          />
          {slide.temperature != null && (
            <span>{Math.round(slide.temperature)}°</span>
          )}
          <span className="px-0.5">·</span>
          <span>{timeStr}</span>
        </div>
      </div>
    </div>
  );
}

// Mapbox GL background — centred on Paris. Custom/3D styles need a public
// (pk.*) token; with a secret/missing token we fall back to a plain gradient
// placeholder (same look as PlaceholderSlide) instead of a live map.
function MapboxBackground({
  lat,
  lon,
  onPinPosition,
}: {
  lat: number;
  lon: number;
  /** Position du pin, en % de la carte. */
  onPinPosition?: (pos: { x: number; y: number }) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // Kept fresh every render so the map-init effect below can stay scoped to
  // [lat, lon] (an inline onPinPosition from the parent must not re-init the map).
  const onPinPositionRef = useRef(onPinPosition);
  useEffect(() => {
    onPinPositionRef.current = onPinPosition;
  });

  useEffect(() => {
    if (!ref.current || !MAPBOX_IS_PUBLIC) return;

    let map: import("mapbox-gl").Map | null = null;
    let cancelled = false;

    import("mapbox-gl").then(({ default: mapboxgl }) => {
      if (cancelled || !ref.current) return;
      mapboxgl.accessToken = MAPBOX_TOKEN;
      map = new mapboxgl.Map({
        container: ref.current,
        style: MAPBOX_STYLE,
        center: PARIS_CENTER,
        zoom: MAP_ZOOM,
        interactive: false,
        attributionControl: false,
      });
      // Strip the Mapbox logo + attribution chrome
      const stripChrome = () =>
        ref.current
          ?.querySelectorAll(
            ".mapboxgl-ctrl-bottom-left, .mapboxgl-ctrl-bottom-right",
          )
          .forEach((el) => el.remove());
      stripChrome();
      map.on("load", () => {
        stripChrome();
        if (!map || cancelled) return;
        // En % de la taille que Mapbox a mesurée, pas de celle de la carte.
        const { width, height } = map.getCanvas().style;
        const point = map.project([lon, lat]);
        onPinPositionRef.current?.({
          x: (point.x / parseFloat(width)) * 100,
          y: (point.y / parseFloat(height)) * 100,
        });
      });
    });

    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [lat, lon]);

  if (!MAPBOX_IS_PUBLIC) {
    return (
      <div className="absolute inset-0 h-full w-full bg-gradient-to-br from-stone-200 to-stone-300" />
    );
  }

  // La carte se crée pendant que la story est inclinée derrière la pile : Mapbox
  // mesure alors un canvas trop petit ou trop grand de quelques %, qui laissait
  // une bande grise à droite et en bas. On l'étire donc au cadre.
  return (
    <div
      ref={ref}
      className="absolute inset-0 h-full w-full [&_.mapboxgl-canvas]:!h-full [&_.mapboxgl-canvas]:!w-full [&_.mapboxgl-canvas-container]:h-full"
    />
  );
}

// ─── Music card ──────────────────────────────────────────────────────────

const PREVIEW_CUTOFF_SEC = 24; // Apple's clips run ~30s natively; cut in early
const TRACK_VOLUME = 0.16;
// Equal, half-second ramps. The previous 200ms/100ms pair was too quick to
// read as an actual fade, and — since fade-in was shorter than fade-out —
// the incoming track reached full volume while the outgoing one was still
// audibly present, masking its tail instead of letting it be heard fading
// down. Matching durations keep both tracks genuinely audible together for
// the whole transition instead of one drowning out the other.
const AUDIO_FADE_OUT_MS = 500;
const AUDIO_FADE_IN_MS = 500;
// Pressing play has no outgoing track to blend with: a long ramp there just
// sounds like nothing is playing. Only long enough to avoid a click.
const AUDIO_PLAY_FADE_IN_MS = 120;

type MusicNav = {
  // Fixed shuffled play order — a permutation of every track index, computed
  // once and never reshuffled afterwards (see MusicCard below).
  order: number[];
  // Unbounded in both directions — indexed into `order` via `mod` so next/
  // prev can go forever either way without ever running out or reshuffling.
  pos: number;
};

// Fisher-Yates shuffle of every index 0..total-1, minus `exclude` (the
// round-seeded starting track, already placed separately — see MusicCard).
function shuffleIndices(total: number, exclude: number): number[] {
  const arr: number[] = [];
  for (let i = 0; i < total; i++) {
    if (i !== exclude) arr.push(i);
  }
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Always-positive modulo (JS's `%` can return negative for negative `n`),
// so `pos` can go arbitrarily negative (repeated prev) and still wrap.
function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

// Ramps an <audio> element's volume to `target` over `ms` (one rAF step at a
// time) instead of snapping it — softens the attack when a track starts and
// the cut when it stops or hands off to the next one. Runs as a plain rAF
// loop closed over the audio element, independent of React's lifecycle, so
// an outgoing track can keep fading after its owning effect has already
// torn down (see the cleanup below) without delaying the next one.
// Only the latest fade of an element runs: without that, pausing then playing
// again within the fade-out let the old ramp finish by pausing the audio that
// had just been resumed — silent, while the button showed it playing.
const currentFade = new WeakMap<HTMLAudioElement, symbol>();

function fadeAudioVolume(
  audio: HTMLAudioElement,
  target: number,
  ms: number,
  onDone?: () => void,
) {
  const id = Symbol();
  currentFade.set(audio, id);
  if (audio.volume === target) {
    onDone?.();
    return;
  }
  const start = audio.volume;
  const startTime = performance.now();
  const step = (now: number) => {
    if (currentFade.get(audio) !== id) return;
    // Clamp both ends: rAF's timestamp can occasionally land a hair before
    // this `startTime` sample, which would otherwise send `t` negative and
    // the volume with it — an out-of-range assignment throws on a real
    // <audio> element and silently kills the rest of the ramp.
    const t = Math.min(Math.max((now - startTime) / ms, 0), 1);
    audio.volume = start + (target - start) * t;
    if (t < 1) {
      requestAnimationFrame(step);
    } else {
      onDone?.();
    }
  };
  requestAnimationFrame(step);
}

// Plays, and fades in only once sound is actually coming out — a preview still
// loading would otherwise spend the whole ramp in silence. `onBlocked` fires if
// the browser refuses to play; an AbortError is just our own pause() landing
// before playback began.
function playAudio(
  audio: HTMLAudioElement,
  fadeMs: number,
  onBlocked: () => void,
) {
  if (audio.paused) audio.volume = 0;
  audio
    .play()
    .then(() => fadeAudioVolume(audio, TRACK_VOLUME, fadeMs))
    .catch((error: unknown) => {
      if (error instanceof DOMException && error.name === "AbortError") return;
      onBlocked();
    });
}

// Remembers the last-loaded track (which one, and how far into it) across a
// client-side route change away from /info (e.g. to /work) and back — same
// module-variable trick as StoryStack's savedStep: read synchronously at
// mount (useState/useRef initializers below, not a post-mount effect, so
// there's no flash where the "wrong" track briefly shows first), and always
// at its default on a fresh/hard-reloaded page since it's only ever written
// from client code, so SSR and first paint can never disagree with it.
// Deliberately doesn't remember `playing` — coming back always lands
// paused, cued up at the saved position, same "press play again" behavior
// as returning from a hidden tab (see the visibility effect below).
// Playlist position is never saved/restored — each visit generates a
// fresh random shuffle, always starting from time 0.

// Le « E » reste collé au dernier mot : s'il ne tient pas en bout de ligne, c'est le
// titre qui passe sur deux lignes, équilibrées, jamais le logo seul.
function TrackTitle({ name, explicit }: { name: string; explicit: boolean }) {
  const t = useMessages().stories;
  const lastSpace = name.lastIndexOf(" ") + 1;

  return (
    <p className="text-balance text-base font-semibold leading-tight">
      {explicit ? name.slice(0, lastSpace) : name}
      {explicit && (
        <span className="whitespace-nowrap">
          {name.slice(lastSpace)}
          <span
            aria-label={t.explicit}
            title={t.explicit}
            className="-translate-y-0.5 ml-1.5 inline-flex h-3.5 w-3.5 items-center justify-center rounded-[3px] bg-white/25 align-middle text-[9px] font-bold leading-none"
          >
            E
          </span>
        </span>
      )}
    </p>
  );
}

function MusicCard({
  slide,
  round,
  onPlayingChange,
}: {
  slide: Extract<StorySlide, { type: "music" }>;
  round?: number;
  onPlayingChange?: (playing: boolean) => void;
}) {
  const t = useMessages().stories;
  const [playing, setPlaying] = useState(false);
  const [audioProgress, setAudioProgress] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Mirrors `playing`, read (not subscribed to) from the track-loading effect
  // below so a prev/next mid-playback can resume the new track without also
  // re-running that effect on every single play/pause toggle.
  const playingRef = useRef(playing);
  useEffect(() => {
    playingRef.current = playing;
  }, [playing]);

  const total = slide.variants.length;

  // The whole pool is resolved once server-side; the visitor then moves
  // through it — by hand with the prev/next buttons, or automatically as
  // each track finishes (see the "ended" handling below) — in ONE fixed
  // shuffled order that's generated once and never reshuffled afterwards:
  // `order` is a permutation of every track index, `pos` just walks it
  // (wrapping via `mod`), so going forward past the end or backward past
  // the start replays the *same* order on repeat rather than rolling a new
  // one each lap. Both directions are always live, right from the first
  // render — prev at pos 0 simply wraps to the last entry of `order`.
  // `round`-seeded here only so the very first, server-rendered paint is
  // deterministic — SSR and hydration have to agree on what to show before
  // any client JS has run (see the reroll effect right below for the real
  // randomization).
  const [nav, setNav] = useState<MusicNav>(() => {
    // Always start fresh: never restore a previous position. Even if
    // savedMusicNav exists from a prior visit, ignore it and generate
    // a new shuffle seeded by round. The useLayoutEffect below will
    // reroll with a proper random starting track before paint, so this
    // seed exists only for SSR determinism.
    const initial = total > 0 ? (round ?? 0) % total : 0;
    const order = total > 1 ? [initial, ...shuffleIndices(total, initial)] : [initial];
    return { order, pos: 0 };
  });

  // Always null — never restore saved position or time. Each visit to the
  // music card gets a fresh shuffle and starts at 0, even if coming back
  // after visiting other stories.
  const pendingRestoreTimeRef = useRef<number | null>(null);

  // `round` only advances once per full lap through the *entire* story
  // stack, so in practice it stays 0 for the whole visit — left as the only
  // seed, every mount would always open on slide.variants[0], i.e. always
  // the playlist's first track. Reroll to a genuinely random starting track
  // right after mount instead: useLayoutEffect is client-only and fires
  // before paint, so it never touches the server-rendered HTML (no
  // hydration mismatch) and the round-seeded pick above never actually
  // flashes on screen. It also re-fires on every fresh mount — including
  // StoryStack's key-recycling when this card cycles back into view — so
  // each visit opens on a different track instead of the same one. Skipped
  // entirely when restoring a saved position (pendingRestoreTimeRef below) —
  // that track was deliberately picked, not a placeholder to reroll away
  // from.
  useLayoutEffect(() => {
    if (total <= 1 || pendingRestoreTimeRef.current !== null) return;
    const initial = Math.floor(Math.random() * total);
    setNav({ order: [initial, ...shuffleIndices(total, initial)], pos: 0 });
  }, [total]);

  const variant =
    total > 0 ? (slide.variants[nav.order[mod(nav.pos, nav.order.length)]] ?? null) : null;
  const previewUrl = variant?.previewUrl ?? null;

  const goPrev = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation(); // prevent story advance
      if (total <= 1) return;
      setNav((prev) => ({ ...prev, pos: prev.pos - 1 }));
    },
    [total],
  );

  const goNext = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation(); // prevent story advance
      if (total <= 1) return;
      setNav((prev) => ({ ...prev, pos: prev.pos + 1 }));
    },
    [total],
  );

  useEffect(() => {
    if (!previewUrl) return;
    const audio = new Audio(previewUrl);
    audio.volume = 0; // ramped up to TRACK_VOLUME by the fade-in below
    if (pendingRestoreTimeRef.current !== null) {
      audio.currentTime = pendingRestoreTimeRef.current;
      pendingRestoreTimeRef.current = null;
    }
    audioRef.current = audio;

    // Guard against "ended" firing more than once for the same track (it
    // shouldn't, but playback teardown below can race it).
    let finished = false;
    const onTrackFinished = () => {
      if (finished) return;
      finished = true;
      if (total > 1) {
        // Keep the playlist going: hand off to the next track. `playing`
        // itself is deliberately left untouched here (unlike the manual
        // pause path below) — if it's still true, the new track's own
        // effect run (see playingRef above) picks it up and auto-resumes,
        // so "play mode" carries on instead of stopping at track end. The
        // outgoing audio fades out via this effect's own cleanup, which is
        // about to run as `previewUrl` changes below.
        setAudioProgress(0);
        setNav((prev) => ({ ...prev, pos: prev.pos + 1 }));
      } else {
        // No next track to hand off to — fade this one out in place rather
        // than relying on the cleanup, since nothing else here changes
        // `previewUrl` to trigger it.
        fadeAudioVolume(audio, 0, AUDIO_FADE_OUT_MS, () => {
          audio.pause();
          audio.currentTime = 0;
        });
        setPlaying(false);
        setAudioProgress(0);
        onPlayingChange?.(false);
      }
    };
    // Cut the preview short at PREVIEW_CUTOFF_SEC rather than letting Apple's
    // clip run its full ~30s — the ring tracks progress against that cap, so
    // it lands on 100% right as playback cuts. "ended" stays wired too, as a
    // fallback for the rare clip that's naturally shorter than the cap.
    const onTimeUpdate = () => {
      setAudioProgress(Math.min(audio.currentTime / PREVIEW_CUTOFF_SEC, 1));
      if (audio.currentTime >= PREVIEW_CUTOFF_SEC) {
        onTrackFinished();
      }
    };
    audio.addEventListener("timeupdate", onTimeUpdate);
    audio.addEventListener("ended", onTrackFinished);

    // A prev/next click (manual or auto-advance-on-end above) lands here
    // with the *previous* track's audio already torn down by the cleanup
    // below. If that previous track was mid-playback, keep playing rather
    // than dropping into paused — the cleanup's setPlaying(false)/
    // onPlayingChange(false) below and these calls land in the same batch,
    // and this one runs last, so it wins.
    if (playingRef.current) {
      playAudio(audio, AUDIO_FADE_IN_MS, () => {
        if (audioRef.current !== audio) return;
        setPlaying(false);
        onPlayingChange?.(false);
      });
      setPlaying(true);
      onPlayingChange?.(true);
    }

    return () => {
      // Fade the outgoing track out instead of cutting it dead. This runs
      // independently of React (a plain rAF loop on a detached Audio
      // object), so it never delays the next track's setup/fade-in above —
      // for a moment both are audible at once, old fading down as new fades
      // up.
      fadeAudioVolume(audio, 0, AUDIO_FADE_OUT_MS, () => audio.pause());
      // The track can change (round advancing, prev/next, or auto-advance)
      // without this card ever unmounting — reset playback state too, not
      // just the audio element. (Resumed again above if it turns out we
      // were playing.)
      setPlaying(false);
      setAudioProgress(0);
      onPlayingChange?.(false);
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.removeEventListener("ended", onTrackFinished);
    };
  }, [previewUrl, onPlayingChange, total]);

  // Pause the instant the tab/window is hidden — switching browser tabs,
  // minimizing, switching to another app. Deliberately one-directional: coming
  // back doesn't auto-resume, the visitor presses play again (via toggle
  // below, which now preserves position rather than restarting the track).
  // Pausing on hide is instant, no fade: fadeAudioVolume's rAF loop is
  // suspended for hidden pages, so a fade started right as the tab hides
  // could stall above 0 and never actually reach pause().
  useEffect(() => {
    const onVisibilityChange = () => {
      const audio = audioRef.current;
      if (!audio || !document.hidden) return;
      if (playingRef.current) {
        audio.pause();
        setPlaying(false);
        onPlayingChange?.(false);
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [onPlayingChange]);

  const toggle = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation(); // prevent story advance
      const audio = audioRef.current;
      if (!audio) return;
      if (playing) {
        fadeAudioVolume(audio, 0, AUDIO_FADE_OUT_MS, () => audio.pause());
        setPlaying(false);
        onPlayingChange?.(false);
      } else {
        // Resume from exactly where it was paused (tab-hidden or manual):
        // currentTime is left untouched.
        playAudio(audio, AUDIO_PLAY_FADE_IN_MS, () => {
          if (audioRef.current !== audio) return;
          setPlaying(false);
          onPlayingChange?.(false);
        });
        setPlaying(true);
        onPlayingChange?.(true);
      }
    },
    [playing, onPlayingChange],
  );

  // Fallback when no track data yet
  if (!variant?.trackName) {
    return <PlaceholderSlide />;
  }

  // Shared identity for the transition below — changes exactly when the
  // track does (manual prev/next or auto-advance-on-end), never on a
  // play/pause toggle of the same track.
  const trackKey = previewUrl ?? "none";

  return (
    <div className="@container relative h-full w-full overflow-hidden bg-stone-900">
      {/* Blurred album art background — blurs out the old cover and
          defocuses back in on the new one as the track changes. */}
      <AnimatePresence initial={false}>
        {variant.artworkUrl && (
          <motion.img
            key={trackKey}
            src={variant.artworkUrl}
            alt=""
            className="absolute inset-0 h-full w-full scale-110 object-cover"
            initial={{ filter: "blur(30px)", opacity: 0 }}
            animate={{ filter: "blur(12px)", opacity: 1 }}
            exit={{ filter: "blur(30px)", opacity: 0 }}
            transition={{ duration: 0.5, ease: EASE_IN_OUT }}
          />
        )}
      </AnimatePresence>
      <div className="absolute inset-0 bg-black/40" />

      {/* Content */}
      <div className="relative flex h-full flex-col text-white">
        {/* Top row */}
        <div className="flex items-center gap-1.5 p-4">
          <StoryIcon name={slide.icon} fallback={MusicNote01Icon} />
          <span className="text-xs font-medium uppercase tracking-wide text-white/80">
            {slide.cardTitle || t.music}
          </span>
        </div>

        {/* Bottom section */}
        <div className="mt-auto px-6 pb-6">
          {variant.artworkUrl && (
            // Suit la largeur de la carte (`cqw`), plafonnée à 148 px : sur
            // tablette, en une colonne, la carte approche 700 px.
            <div className="relative mb-3 aspect-square w-[40cqw] max-w-37" style={{ perspective: 600 }}>
              {/* Cover art flips to reveal the new track */}
              <AnimatePresence initial={false}>
                <motion.img
                  key={trackKey}
                  src={variant.artworkUrl}
                  alt={variant.trackName}
                  className="absolute inset-0 size-full rounded-[20%] object-cover shadow-lg"
                  style={{ backfaceVisibility: "hidden" }}
                  initial={{ rotateY: 90, opacity: 0 }}
                  animate={{ rotateY: 0, opacity: 1 }}
                  exit={{ rotateY: -90, opacity: 0 }}
                  transition={{ duration: 0.4, ease: EASE_IN_OUT }}
                />
              </AnimatePresence>
            </div>
          )}

          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div
              key={trackKey}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3, ease: EASE_OUT }}
            >
              <TrackTitle name={variant.trackName} explicit={variant.explicit} />
              <p className="mt-0.5 text-sm text-white/70">
                {variant.artistName}
              </p>
            </motion.div>
          </AnimatePresence>

          <div className="mt-3 flex items-center gap-2.5">
            {total > 1 && (
              <button
                type="button"
                onClick={goPrev}
                aria-label={t.previousTrack}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-white/15 backdrop-blur-sm transition-opacity hover:opacity-80"
              >
                <HugeiconsIcon icon={Backward02Icon} size={14} strokeWidth={2} />
              </button>
            )}

            {variant.previewUrl && (
              <button
                type="button"
                onClick={toggle}
                className="relative flex h-8 w-8 items-center justify-center rounded-full bg-white/25 backdrop-blur-sm transition-opacity hover:opacity-80"
              >
                <svg
                  className="pointer-events-none absolute inset-0 -rotate-90"
                  width="32"
                  height="32"
                  viewBox="0 0 32 32"
                  aria-hidden="true"
                >
                  <circle
                    cx="16"
                    cy="16"
                    r={14}
                    fill="none"
                    stroke="rgba(255,255,255,0.3)"
                    strokeWidth="2"
                  />
                  <circle
                    cx="16"
                    cy="16"
                    r={14}
                    fill="none"
                    stroke="white"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 14}
                    strokeDashoffset={2 * Math.PI * 14 * (1 - audioProgress)}
                    style={{
                      transition:
                        audioProgress > 0
                          ? "stroke-dashoffset 0.1s linear"
                          : "none",
                    }}
                  />
                </svg>
                {playing ? (
                  <span className="relative flex gap-[3px]">
                    <span className="h-3 w-[3px] rounded-sm bg-white" />
                    <span className="h-3 w-[3px] rounded-sm bg-white" />
                  </span>
                ) : (
                  <span className="relative ml-0.5 h-0 w-0 border-y-[5px] border-l-[9px] border-y-transparent border-l-white" />
                )}
              </button>
            )}

            {total > 1 && (
              <button
                type="button"
                onClick={goNext}
                aria-label={t.nextTrack}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-white/15 backdrop-blur-sm transition-opacity hover:opacity-80"
              >
                <HugeiconsIcon icon={Forward02Icon} size={14} strokeWidth={2} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Letterboxd card ───────────────────────────────────────────────────────

function StarRating({ rating }: { rating: number | null }) {
  if (rating == null) return null;

  return (
    <div className="flex gap-[0.5cqw]">
      {Array.from({ length: 5 }, (_, i) => {
        const filled = rating >= i + 1;
        const half = !filled && rating >= i + 0.5;
        return (
          <div key={i} className="relative size-[3.2cqw] shrink-0">
            <HugeiconsIcon
              icon={StarIcon}
              strokeWidth={1.8}
              className="absolute inset-0 size-full text-white/40"
            />
            {/* Clip a second, filled star to a width instead of using the
                library's half-star glyph — its right lobe is an open path,
                so filling it directly paints a stray second blob rather
                than staying empty. */}
            {(filled || half) && (
              <div
                className="absolute inset-0 overflow-hidden"
                style={{ width: filled ? "100%" : "50%" }}
              >
                <HugeiconsIcon
                  icon={StarIcon}
                  strokeWidth={1.8}
                  fill="currentColor"
                  className="size-[3.2cqw] max-w-none text-amber-400"
                />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// Ambiance salle de cinéma : une lumière rouge en haut, qui se perd dans le noir.
const CINEMA_BACKGROUND = `
  linear-gradient(to bottom, rgba(8,2,3,0) 0%, rgba(8,2,3,0.55) 45%, #080203 100%),
  radial-gradient(ellipse 95% 75% at 50% -5%, #d01825 0%, #860d17 45%, #2b0509 100%)
`;

// Titre (année) sur deux lignes au plus. L'année reste toujours visible : si l'ensemble
// ne tient pas, c'est le nom du film qu'on raccourcit, mot par mot. Le CSS seul ne sait
// couper que la fin du texte, donc l'année : d'où la mesure.
function FilmTitle({ title, year }: { title: string; year: string | null }) {
  const lineRef = useRef<HTMLParagraphElement>(null);
  const nameRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const line = lineRef.current;
    const name = nameRef.current;
    if (!line || !name) return;

    const fit = () => {
      if (line.clientHeight === 0) return;
      const overflows = () => line.scrollHeight > line.clientHeight + 1;
      name.textContent = title;
      // Un titre d'un seul mot se coupe à la lettre.
      const parts = title.includes(" ") ? title.split(" ") : [...title];
      const glue = title.includes(" ") ? " " : "";
      for (let n = parts.length - 1; n > 0 && overflows(); n--) {
        const kept = parts.slice(0, n).join(glue);
        name.textContent = `${kept.replace(/[\s:,;.\-–—&]+$/, "")}…`;
      }
    };

    fit();
    let mounted = true;
    document.fonts.ready.then(() => mounted && fit());
    const observer = new ResizeObserver(fit);
    observer.observe(line);
    return () => {
      mounted = false;
      observer.disconnect();
    };
  }, [title, year]);

  return (
    <p
      ref={lineRef}
      className="line-clamp-2 text-[5.2cqw] font-semibold leading-[1.12]"
    >
      <span ref={nameRef}>{title}</span>
      {year && <span className="font-normal text-white/60"> ({year})</span>}
    </p>
  );
}

// Les 3 derniers films vus en liste, comme dans le journal Letterboxd : jour et mois,
// affiche, puis titre (année), réalisateur et note. Tailles en `cqw` : les trois
// lignes tiennent dans la carte à toutes ses largeurs, même avec un titre sur deux lignes.
function LetterboxdCard({
  slide,
}: {
  slide: Extract<StorySlide, { type: "letterboxd" }>;
}) {
  const t = useMessages().stories;

  if (slide.films.length === 0) {
    return <PlaceholderSlide />;
  }

  return (
    <div
      className="@container flex h-full w-full flex-col overflow-hidden text-white"
      style={{ background: CINEMA_BACKGROUND }}
    >
      <div className="flex items-center gap-1.5 p-4">
        <StoryIcon name={slide.icon} fallback={FilmIcon} />
        <span className="text-xs font-medium uppercase tracking-wide text-white/80">
          {slide.cardTitle || t.movies}
        </span>
      </div>

      <ul className="mt-auto flex flex-col gap-[5.5cqw] px-4 pb-4">
        {slide.films.map((film, i) => (
          <li key={film.filmUrl ?? i} className="flex items-center gap-[3.2cqw]">
            <div className="w-[8.6cqw] shrink-0 text-center">
              <p className="text-[7cqw] font-semibold leading-none">
                {film.watchedDay}
              </p>
              <p className="mt-1 text-[4cqw] font-medium uppercase leading-none text-white/60">
                {film.watchedMonth}
              </p>
            </div>
            <div className="aspect-[2/3] w-[16cqw] shrink-0 overflow-hidden rounded-[6px] bg-white/10 shadow-lg">
              {film.posterUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={film.posterUrl}
                  alt=""
                  className="h-full w-full object-cover"
                />
              )}
            </div>
            <div className="flex min-w-0 -translate-y-[3px] flex-col gap-[0.3cqw]">
              <FilmTitle title={film.filmTitle} year={film.filmYear} />
              {film.director && (
                <p className="truncate text-[4.1cqw] leading-tight text-white/60">
                  {film.director}
                </p>
              )}
              <div className="mt-[2cqw]">
                <StarRating rating={film.rating} />
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ─── Board games card ───────────────────────────────────────────────────────

// Favorite up front, bottom right; the second one behind it, on its left.
// Fixed, not Math.random(), so SSR and the first client paint agree.
const BOARD_GAME_SLOTS = [
  { left: 47, top: 33, width: 46, rotate: 5, zIndex: 2 },
  { left: 8, top: 20, width: 44, rotate: -6, zIndex: 1 },
];

// Blue-black, slightly lit behind the boxes.
const BOARD_GAMES_BACKGROUND =
  "radial-gradient(110% 90% at 60% 35%, #13203f 0%, #0a1122 55%, #05080f 100%)";

// The favorite games' boxes as stickers, no names printed and no entrance
// animation. memo'd so StoryStack's 100ms countdown tick doesn't re-render it.
const BoardGamesCard = memo(function BoardGamesCard({
  slide,
}: {
  slide: Extract<StorySlide, { type: "boardGames" }>;
}) {
  const t = useMessages().stories;
  return (
    <div
      className="relative h-full w-full overflow-hidden"
      style={{ background: BOARD_GAMES_BACKGROUND }}
    >
      {slide.games.slice(0, BOARD_GAME_SLOTS.length).map((game, i) => {
        const slot = BOARD_GAME_SLOTS[i];
        const { cutout } = game;
        return (
          <div
            key={game.name}
            className="absolute drop-shadow-xl"
            style={{
              left: `${slot.left}%`,
              top: `${slot.top}%`,
              width: `${slot.width}%`,
              aspectRatio: game.aspect,
              rotate: `${slot.rotate}deg`,
              zIndex: slot.zIndex,
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={game.imageUrl}
              alt={game.name}
              referrerPolicy="no-referrer"
              className="absolute h-auto max-w-none"
              style={
                cutout
                  ? {
                      width: `${cutout.width}%`,
                      left: `${cutout.left}%`,
                      top: `${cutout.top}%`,
                      clipPath: cutout.clipPath,
                    }
                  : { width: "100%", left: 0, top: 0 }
              }
            />
          </div>
        );
      })}

      <div className="absolute inset-x-0 top-0 z-10 flex items-center gap-1.5 p-4 text-white drop-shadow">
        <StoryIcon name={slide.icon} fallback={Cards02Icon} />
        {/* Pas de `tracking-wide` ici : « mes jeux de société favoris » toucherait
            le compteur (CountdownRing) sur une carte de 256 px. */}
        <span className="whitespace-nowrap text-xs font-medium uppercase text-white/80">
          {slide.cardTitle || t.boardGames}
        </span>
      </div>
    </div>
  );
});

// ─── Video games card ───────────────────────────────────────────────────────

type GameSlot = {
  left: number;
  top: number;
  width: number;
  rotate: number;
  zIndex: number;
};

// Big app icons, overlapping and tilted like stickers, favorite first; each
// name sits right under its own icon and tilts with it. The card is 6:7, so
// a square icon `width`% wide is `width * 6/7`% tall. Fixed arrays, not
// Math.random(), so SSR and the first client paint always agree.
const GAME_SLOTS: Record<number, GameSlot[]> = {
  1: [{ left: 25, top: 20, width: 50, rotate: -6, zIndex: 1 }],
  2: [
    // Favorite up front, bottom left; the second one behind it, higher up
    // on the right.
    { left: 8, top: 44, width: 46, rotate: -8, zIndex: 2 },
    { left: 46, top: 28, width: 42, rotate: 9, zIndex: 1 },
  ],
  3: [
    { left: 6, top: 18, width: 38, rotate: -9, zIndex: 1 },
    { left: 33, top: 32, width: 38, rotate: 5, zIndex: 3 },
    { left: 58, top: 16, width: 36, rotate: 10, zIndex: 2 },
  ],
  4: [
    { left: 6, top: 15, width: 34, rotate: -9, zIndex: 1 },
    { left: 56, top: 13, width: 34, rotate: 8, zIndex: 2 },
    { left: 14, top: 48, width: 32, rotate: 6, zIndex: 3 },
    { left: 52, top: 50, width: 32, rotate: -7, zIndex: 4 },
  ],
};

// memo'd for the same reason as BoardGamesCard: StoryStack's 100ms countdown tick
// would otherwise re-render the icons ten times a second.
const VideoGamesCard = memo(function VideoGamesCard({
  slide,
}: {
  slide: Extract<StorySlide, { type: "videoGames" }>;
}) {
  const t = useMessages().stories;
  const games = slide.games.filter((game) => game.name).slice(0, 4);
  if (games.length === 0) {
    return <PlaceholderSlide />;
  }
  const slots = GAME_SLOTS[games.length];

  return (
    <div className="relative h-full w-full overflow-hidden bg-stone-900 text-white">
      {/* Blurred artwork behind the icons, scaled up so the blur never
          shows a soft edge, then darkened for the white names. */}
      {slide.backgroundUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={slide.backgroundUrl}
          alt=""
          className="absolute inset-0 h-full w-full scale-125 object-cover blur-xl"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-black/15 to-black/55" />
      {games.map((game, i) => {
        const slot = slots[i];
        return (
          <div
            key={`${game.name}-${i}`}
            className="absolute flex flex-col items-center gap-2"
            style={{
              left: `${slot.left}%`,
              top: `${slot.top}%`,
              width: `${slot.width}%`,
              zIndex: slot.zIndex,
              rotate: `${slot.rotate}deg`,
            }}
          >
            <div
              className="aspect-square w-full overflow-hidden rounded-[22%] shadow-xl ring-1 ring-white/10"
              style={{ background: game.iconBg ?? "var(--color-stone-700)" }}
            >
              {game.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={game.imageUrl}
                  alt=""
                  className={
                    game.iconBg
                      ? "h-full w-full object-contain p-[20%]"
                      : "h-full w-full object-cover"
                  }
                />
              ) : null}
            </div>
            <span className="text-center text-base font-semibold leading-tight drop-shadow">
              {game.name}
            </span>
          </div>
        );
      })}

      <div className="absolute inset-x-0 top-0 z-10 flex items-center gap-1.5 p-4 drop-shadow">
        <StoryIcon name={slide.icon} fallback={GameController03Icon} />
        <span className="text-xs font-medium uppercase tracking-wide text-white/80">
          {slide.cardTitle || t.videoGames}
        </span>
      </div>
    </div>
  );
});

// ─── Fact card ──────────────────────────────────────────────────────────────

// Builds a diagonal gradient from the image's palette swatches (dominant +
// vibrant + dark-vibrant), each mixed toward stone-900 first so every stop
// stays dark enough for white text regardless of how saturated/light the
// raw swatch is — same contrast guarantee as the old single-color wash.
function factGradientBg(colors: (string | null)[]): string {
  const mixed = colors
    .filter((c): c is string => !!c)
    .map((c) => `color-mix(in srgb, ${c} 40%, var(--color-stone-900))`);
  if (mixed.length === 0) return "var(--color-stone-800)";
  if (mixed.length === 1) return mixed[0];
  const stops = mixed
    .map((c, i) => `${c} ${Math.round((i / (mixed.length - 1)) * 100)}%`)
    .join(", ");
  return `linear-gradient(135deg, ${stops})`;
}

function FactCard({
  slide,
}: {
  slide: Extract<StorySlide, { type: "fact" }>;
}) {
  const t = useMessages().stories;
  if (!slide.value) {
    return <PlaceholderSlide />;
  }

  const topBar = (
    <>
      {slide.icon && <StoryIcon name={slide.icon} />}
      <span className="text-xs font-medium uppercase tracking-wide text-white/80">
        {slide.label ?? t.fact}
      </span>
    </>
  );

  // Illustration-forward layout — a smaller product shot centered on a dark
  // backdrop tinted with its own dominant color (from Sanity's image palette
  // metadata), with the value as a caption underneath, e.g. the
  // morning-drink card. Dark bg + white text matches every other card in
  // the stack; the tint is what still ties each fact card to its photo.
  if (slide.imageUrl) {
    const bg = factGradientBg(slide.imageColors);
    return (
      <div
        className="relative flex h-full w-full flex-col overflow-hidden text-white"
        style={{ background: bg }}
      >
        <div className="flex items-center gap-1.5 p-4">{topBar}</div>

        <div className="flex flex-1 items-center justify-center px-6 pb-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={slide.imageUrl}
            alt=""
            className="max-h-[65%] max-w-[72%] -rotate-6 object-contain drop-shadow-lg"
          />
        </div>

        <div className="px-6 pb-6">
          <span className="block text-2xl font-semibold leading-tight text-white">
            {slide.value}
          </span>
        </div>
      </div>
    );
  }

  // Typographic layout — big "wordmark" value + small tagline underneath,
  // à la type-foundry specimen pages, e.g. the favorite-font card.
  if (slide.tagline) {
    return (
      <CardShell bg="bg-gradient-to-br from-stone-700 to-stone-900" top={topBar}>
        <span className="block text-4xl font-bold leading-[1.05] tracking-tight">
          {slide.value}
        </span>
        <span className="mt-2 block text-sm text-white/55">
          {slide.tagline}
        </span>
      </CardShell>
    );
  }

  // Default — compact icon + label + value
  return (
    <CardShell bg="bg-gradient-to-br from-stone-700 to-stone-900" top={topBar}>
      <span className="text-xl font-semibold leading-tight">
        {slide.value}
      </span>
    </CardShell>
  );
}

// ─── Strava card ────────────────────────────────────────────────────────────

// Catmull-Rom → cubic Bezier, so the line curves smoothly through each GPS
// point instead of connecting them with sharp straight-line segments.
function smoothPathD(points: { x: number; y: number }[]): string {
  if (points.length < 2) return "";
  if (points.length === 2) {
    return `M ${points[0].x} ${points[0].y} L ${points[1].x} ${points[1].y}`;
  }
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i === 0 ? 0 : i - 1];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2 < points.length ? i + 2 : i + 1];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`;
  }
  return d;
}

// Ramer–Douglas–Peucker simplification: drops points that sit within
// `epsilon` of the straight line between their neighbors. Raw GPS traces are
// noisy (satellite drift, small back-and-forth jitter at turns/stops), and
// since smoothPathD's Catmull-Rom curve threads through every point it's
// given, that noise otherwise shows up as little kinks in an
// otherwise-smooth line. Thinning the point set first, then smoothing what's
// left, is what actually produces a clean/simplified-looking route.
function simplifyPath(
  points: { x: number; y: number }[],
  epsilon: number,
): { x: number; y: number }[] {
  if (points.length < 3) return points;

  const sqDistToSegment = (
    p: { x: number; y: number },
    a: { x: number; y: number },
    b: { x: number; y: number },
  ) => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    if (dx === 0 && dy === 0) return (p.x - a.x) ** 2 + (p.y - a.y) ** 2;
    const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy);
    const clampedT = Math.max(0, Math.min(1, t));
    const projX = a.x + clampedT * dx;
    const projY = a.y + clampedT * dy;
    return (p.x - projX) ** 2 + (p.y - projY) ** 2;
  };

  let maxDist = 0;
  let index = 0;
  const first = points[0];
  const last = points[points.length - 1];
  for (let i = 1; i < points.length - 1; i++) {
    const dist = sqDistToSegment(points[i], first, last);
    if (dist > maxDist) {
      maxDist = dist;
      index = i;
    }
  }

  if (Math.sqrt(maxDist) > epsilon) {
    const left = simplifyPath(points.slice(0, index + 1), epsilon);
    const right = simplifyPath(points.slice(index), epsilon);
    return [...left.slice(0, -1), ...right];
  }
  return [first, last];
}

// Equirectangular local projection (x = lng·cos(avgLat), y = -lat) — accurate
// enough for a route spanning a few km, and keeps the real aspect ratio
// instead of stretching a north-south run into a square. North is up.
// Absolute scale doesn't matter: the SVG viewBox normalizes it and
// `vector-effect="non-scaling-stroke"` keeps the line width independent of
// how much that normalization stretches the coordinate system.
function projectPath(path: { lat: number; lng: number }[]): {
  points: { x: number; y: number }[];
  w: number;
  h: number;
} {
  const avgLat = path.reduce((sum, p) => sum + p.lat, 0) / path.length;
  const cosLat = Math.cos((avgLat * Math.PI) / 180);
  const projected = path.map((p) => ({ x: p.lng * cosLat, y: -p.lat }));
  const xs = projected.map((p) => p.x);
  const ys = projected.map((p) => p.y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const w = Math.max(...xs) - minX;
  const h = Math.max(...ys) - minY;
  return {
    points: projected.map((p) => ({ x: p.x - minX, y: p.y - minY })),
    w,
    h,
  };
}

// Renders the activity's real GPS route — decoded and simplified from
// StatsHunters' polyline endpoint server-side (see getLatestStravaActivity) —
// as a simplified line backdrop. `vectorEffect="non-scaling-stroke"` keeps
// the line the same pixel width regardless of the route's real-world
// extent, so a short local loop and a long point-to-point ride both get a
// clean, consistently-weighted line instead of it scaling into a thick blob
// for small routes.
//
// Fills whatever box the caller positions it in — the caller (StravaCard)
// controls where on the card that box sits; this component only handles
// projecting + drawing the route inside it. `preserveAspectRatio="meet"`
// centers the route within that box regardless of its aspect ratio, and for
// a route that's tall/narrow relative to the box (common for point-to-point
// runs) that guarantees the whole shape always fits inside it — the
// vignette mask fading toward the box's edges is then just a soft dissolve
// into the rest of the card, not a crop.
function RoutePath({ path }: { path: { lat: number; lng: number }[] }) {
  if (path.length < 2) return null;
  const { points: rawPoints, w, h } = projectPath(path);
  // 1.2% of the route's extent: enough to drop GPS jitter while the real
  // corners and bends stay (3% rounded whole stretches away).
  const points = simplifyPath(rawPoints, Math.max(w, h) * 0.012);
  const pad = Math.max(w, h) * 0.08 || 0.0002;

  return (
    <svg
      viewBox={`${-pad} ${-pad} ${w + pad * 2} ${h + pad * 2}`}
      preserveAspectRatio="xMidYMid meet"
      className="h-full w-full"
      style={{
        maskImage:
          "radial-gradient(ellipse at center, black 30%, transparent 80%)",
        WebkitMaskImage:
          "radial-gradient(ellipse at center, black 30%, transparent 80%)",
      }}
      aria-hidden="true"
    >
      <path
        d={smoothPathD(points)}
        fill="none"
        stroke="rgba(255,255,255,0.35)"
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function StravaCard({
  slide,
}: {
  slide: Extract<StorySlide, { type: "strava" }>;
}) {
  const t = useMessages().stories;
  const locale = useLocale();
  const { activity } = slide;

  const pace =
    activity?.speedKmh && activity.speedKmh > 0
      ? formatPace(activity.speedKmh)
      : null;
  const actTypeIcon = getActivityIcon(activity?.activityType ?? null);

  return (
    <div
      className="relative flex h-full w-full flex-col overflow-hidden text-white"
      style={{
        background: `
          radial-gradient(ellipse at 88% 8%, rgba(251,146,60,0.60) 0%, transparent 55%),
          radial-gradient(ellipse at 12% 92%, rgba(249,115,22,0.34) 0%, transparent 50%),
          radial-gradient(ellipse at 52% 48%, rgba(254,215,170,0.18) 0%, transparent 48%),
          linear-gradient(150deg, #c2410c 0%, #ea580c 30%, #9a3412 66%, #5a1e0a 100%)
        `,
      }}
    >
      {/* Route backdrop: simplified line traced from the real GPS path,
          sitting on the right — partly behind where the main stats print below —
          and clear of the top bar rather than pinned to a corner. */}
      {activity?.path && (
        <div className="pointer-events-none absolute right-[1%] top-[16%] h-[54%] w-[68%]">
          <RoutePath path={activity.path} />
        </div>
      )}

      {/* Grain overlay for texture */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.72' numOctaves='4' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23g)' opacity='0.11'/%3E%3C/svg%3E")`,
          backgroundRepeat: "repeat",
          mixBlendMode: "overlay",
        }}
      />

      {/* Top bar: label only */}
      <div className="relative flex items-center gap-1.5 p-4">
        <StoryIcon name={slide.icon} fallback={WorkoutRunIcon} />
        <span className="text-xs font-medium uppercase tracking-wide text-white/80">
          {slide.cardTitle || t.activity}
        </span>
      </div>

      {/* Bottom content */}
      <div className="relative mt-auto p-6">
        <div className="mt-2 flex flex-col gap-4">
          <div className="flex items-center gap-1.5">
            <HugeiconsIcon
              icon={Route01Icon}
              size={15}
              strokeWidth={2}
              className="text-white/60"
            />
            <p className="text-2xl font-bold leading-none">
              {activity?.distanceKm != null
                ? `${formatKm(activity.distanceKm, locale)} km`
                : "—"}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <HugeiconsIcon
              icon={StopWatchIcon}
              size={15}
              strokeWidth={2}
              className="text-white/60"
            />
            <p className="text-2xl font-bold leading-none">
              {formatDuration(activity?.durationSec ?? null)}
            </p>
          </div>
        </div>

        {(pace ?? activity?.bpm) && (
          <div className="mt-4 flex gap-4 text-white/60">
            {pace && (
              <div className="flex items-center gap-1 text-[12px]">
                <HugeiconsIcon icon={ZapIcon} size={12} strokeWidth={2} />
                <span className="font-semibold">{pace}</span>
              </div>
            )}
            {activity?.bpm != null && (
              <div className="flex items-center gap-1 text-[12px]">
                <HugeiconsIcon icon={FavouriteIcon} size={12} strokeWidth={2} />
                <span className="font-semibold">{activity.bpm} bpm</span>
              </div>
            )}
          </div>
        )}

        {/* Activity name + city */}
        <div className="mt-4 border-t border-white/10 pt-4">
          <div className="flex items-center gap-1.5">
            <HugeiconsIcon
              icon={actTypeIcon}
              size={16}
              strokeWidth={2}
              className="shrink-0 text-white/60"
            />
            <p className="text-md font-bold leading-tight">
              {activity?.activityName ?? t.latestActivity}
            </p>
          </div>
          {activity?.city && (
            <p className="mt-0.5 text-xs text-white/60">{activity.city}</p>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Slide content dispatcher ──────────────────────────────────────────────────

// Muted looping video. When `playing` is false it waits on its first frame, so a
// card timed on its video always starts it from the beginning once up front.
function StoryVideo({
  src,
  poster,
  playing,
}: {
  src: string;
  poster?: string | null;
  playing: boolean;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    if (playing) {
      // Rejected when the browser blocks autoplay: the poster stays up.
      video.play().catch(() => {});
    } else {
      video.pause();
      video.currentTime = 0;
    }
  }, [playing]);

  return (
    <video
      ref={ref}
      src={src}
      poster={poster ?? undefined}
      className="h-full w-full object-cover"
      autoPlay={playing}
      preload="auto"
      muted
      loop
      playsInline
    />
  );
}

export function SlideContent({
  slide,
  round,
  onMusicPlaying,
  isFront = true,
}: {
  slide: StorySlide;
  round?: number;
  onMusicPlaying?: (playing: boolean) => void;
  isFront?: boolean;
}) {
  const t = useMessages().stories;
  switch (slide.type) {
    case "photo": {
      const photoUrl = slide.imageUrls[(round ?? 0) % slide.imageUrls.length];
      if (!photoUrl) return <PlaceholderSlide />;
      return (
        <div className="relative h-full w-full">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photoUrl}
            alt={slide.alt ?? ""}
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/25 to-transparent" />
          <div className="absolute inset-x-0 top-0 flex items-center gap-1.5 p-4 text-white drop-shadow">
            <StoryIcon name={slide.icon} fallback={Image02Icon} />
            <span className="text-xs font-medium uppercase tracking-wide text-white/80">
              {slide.cardTitle || t.photo}
            </span>
          </div>
          {slide.caption && (
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/65 to-transparent px-4 pb-5 pt-10">
              <p className="text-sm font-medium text-white drop-shadow">
                {slide.caption}
              </p>
            </div>
          )}
        </div>
      );
    }

    case "video":
      if (!slide.videoUrl) return <PlaceholderSlide />;
      return (
        <div className="relative h-full w-full">
          <StoryVideo
            src={slide.videoUrl}
            poster={slide.posterUrl}
            playing={isFront || !slide.durationSec}
          />
          {slide.logoUrl ? (
            <>
              <div className="absolute inset-0 bg-[radial-gradient(farthest-corner,transparent_45%,rgb(0_0_0/0.6))]" />
              <div className="absolute inset-x-0 top-0 h-1/4 bg-gradient-to-b from-black/45 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 h-1/4 bg-gradient-to-t from-black/50 to-transparent" />
            </>
          ) : (
            <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/25 to-transparent" />
          )}
          <div className="absolute inset-x-0 top-0 flex items-center gap-1.5 p-4 text-white drop-shadow">
            <StoryIcon name={slide.icon} fallback={Video01Icon} />
            <span className="text-xs font-medium uppercase tracking-wide text-white/80">
              {slide.cardTitle || t.video}
            </span>
          </div>
          {slide.logoUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={slide.logoUrl}
              alt={slide.caption ?? ""}
              className="absolute bottom-6 left-6 h-4.5 w-auto drop-shadow"
            />
          )}
          {!slide.logoUrl && slide.place && (
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/65 to-transparent px-6 pb-6 pt-16 text-white drop-shadow">
              <p className="text-balance text-[22px] font-semibold leading-tight">
                {slide.place.cities}
              </p>
              <p className="mt-1 text-sm font-medium text-white/80">
                {slide.place.country}
              </p>
            </div>
          )}
          {!slide.logoUrl && !slide.place && slide.caption && (
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/65 to-transparent px-4 pb-5 pt-10">
              <p className="text-sm font-medium text-white drop-shadow">
                {slide.caption}
              </p>
            </div>
          )}
        </div>
      );

    case "music":
      return (
        <MusicCard slide={slide} round={round} onPlayingChange={onMusicPlaying} />
      );

    case "fact":
      return <FactCard slide={slide} />;

    case "location":
      return <LocationCard slide={slide} />;

    case "strava":
      return <StravaCard slide={slide} />;

    case "github": {
      if (!slide.repo && !slide.contributions) return <PlaceholderSlide />;

      // Chunk into columns of 5 weekdays (Mon–Fri, filtered in fetcher)
      const weeks: Array<Array<{ level: number }>> = [];
      if (slide.contributions) {
        for (let i = 0; i < slide.contributions.length; i += 5) {
          weeks.push(slide.contributions.slice(i, i + 5));
        }
      }

      return (
        <div className="relative flex h-full w-full flex-col bg-stone-900 text-white">
          {/* Top bar */}
          <div className="flex items-center gap-1.5 px-5 pt-5 pb-2">
            <StoryIcon name={slide.icon} fallback={GithubIcon} />
            <span className="text-xs font-medium uppercase tracking-wide text-white/80">
              {slide.cardTitle || t.code}
            </span>
          </div>

          {/* Spacer pushes commit info down */}
          <div className="flex-1" />

          {/* Latest commit — in the lower portion of the card */}
          <div className="px-5 pb-3">
            {slide.repo && (
              <div className="mb-1 flex items-center gap-1.5 text-[11px] text-white/40">
                <HugeiconsIcon
                  icon={GitCommitIcon}
                  size={12}
                  strokeWidth={2}
                  className="shrink-0"
                />
                <span className="truncate">{slide.repo}</span>
              </div>
            )}
            {slide.message && (
              <p className="line-clamp-2 text-sm font-medium leading-snug">
                {slide.message}
              </p>
            )}
          </div>

          {/* Contribution calendar — 8 cols × 5 rows, 80% width */}
          {weeks.length > 0 && (
            <div className="px-5 pb-5">
              <div className="flex gap-[4px]" style={{ width: "80%" }}>
                {weeks.map((week, ci) => (
                  <div key={ci} className="flex flex-1 flex-col gap-[4px]">
                    {week.map((day, di) => (
                      <div
                        key={di}
                        className="aspect-square rounded-[3px]"
                        style={{
                          backgroundColor: GH_LEVELS[day.level] ?? GH_LEVELS[0],
                        }}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      );
    }

    case "videoGames":
      return <VideoGamesCard slide={slide} />;

    case "letterboxd":
      return <LetterboxdCard slide={slide} />;

    case "boardGames":
      return <BoardGamesCard slide={slide} />;

    case "favorites":
      return <FavoritesCard slide={slide} />;
  }
}
