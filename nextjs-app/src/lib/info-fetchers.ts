import { INTL_LOCALES, type Locale } from "@/i18n/locale";
import { XMLParser } from "fast-xml-parser";

type StatsHuntersActivity = {
  id: number;
  name: string;
  avg: number;
  moving_time: number;
  distance: number;
  average_heartrate: number;
  total_elevation_gain: number;
  type: string;
  date: string;
  lat: number;
  lng: number;
};

// `/api/activities/lines` returns each activity's real Strava route as a
// Google/Leaflet-encoded polyline (precision 5) — the same format StatsHunters'
// own frontend decodes with `L.PolylineUtil.decode`.
type StatsHuntersLine = {
  id: number;
  data: string;
};

export type StravaActivityEntry = {
  activityName: string;
  activityType: string;
  speedKmh: number;
  distanceKm: number;
  durationSec: number;
  bpm: number | null;
  elevationM: number;
  // Real GPS route, decoded from StatsHunters' polyline endpoint and
  // simplified — used to draw a route-shaped line backdrop on the card.
  path: { lat: number; lng: number }[];
  // Reverse-geocoded "City, Country" label, e.g. "Paris, France".
  city: string | null;
};

type NominatimResult = {
  lat: string;
  lon: string;
  // [south, north, west, east] as strings
  boundingbox?: string[];
  address?: {
    city?: string;
    town?: string;
    village?: string;
    municipality?: string;
    country?: string;
  };
};

// Standard encoded-polyline decoder (Google's algorithm, precision 5).
function decodePolyline(encoded: string): { lat: number; lng: number }[] {
  const factor = 1e5;
  let index = 0;
  let lat = 0;
  let lng = 0;
  const points: { lat: number; lng: number }[] = [];
  while (index < encoded.length) {
    let shift = 0;
    let result = 0;
    let byte: number;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lat += result & 1 ? ~(result >> 1) : result >> 1;

    shift = 0;
    result = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lng += result & 1 ? ~(result >> 1) : result >> 1;

    points.push({ lat: lat / factor, lng: lng / factor });
  }
  return points;
}

function perpendicularDistance(
  p: { lat: number; lng: number },
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const dx = b.lat - a.lat;
  const dy = b.lng - a.lng;
  if (dx === 0 && dy === 0) {
    return Math.hypot(p.lat - a.lat, p.lng - a.lng);
  }
  const t =
    ((p.lat - a.lat) * dx + (p.lng - a.lng) * dy) / (dx * dx + dy * dy);
  return Math.hypot(p.lat - (a.lat + t * dx), p.lng - (a.lng + t * dy));
}

// Ramer-Douglas-Peucker: thins a raw GPS trace to its structurally meaningful
// points before the card smooths it with Catmull-Rom — otherwise every bit
// of GPS jitter would show up as visible wobble in the smoothed line.
// epsilon ~0.00008deg is roughly 9m at these latitudes.
function simplifyPath(
  points: { lat: number; lng: number }[],
  epsilon: number,
): { lat: number; lng: number }[] {
  if (points.length < 3) return points;
  let maxDist = 0;
  let maxIdx = 0;
  const start = points[0];
  const end = points[points.length - 1];
  for (let i = 1; i < points.length - 1; i++) {
    const d = perpendicularDistance(points[i], start, end);
    if (d > maxDist) {
      maxDist = d;
      maxIdx = i;
    }
  }
  if (maxDist > epsilon) {
    const left = simplifyPath(points.slice(0, maxIdx + 1), epsilon);
    const right = simplifyPath(points.slice(maxIdx), epsilon);
    return [...left.slice(0, -1), ...right];
  }
  return [start, end];
}

// Reverse-geocodes an activity's start point to a "City, Country" label via
// the same Nominatim API getMapData already uses for forward geocoding
// below. zoom=10 targets city/town-level results (vs. e.g. 18 for a
// building). Coordinates are rounded to ~100m so nearby/repeated routes
// share a cache entry instead of each hitting Nominatim individually.
// `municipality` is checked before `city`/`town`/`village`: small communes
// swallowed into a bigger agglomeration (e.g. Vouillé within Niort) tag the
// specific hamlet as `village` and the recognizable parent as
// `municipality` — for a location label the parent reads better.
async function reverseGeocodeCity(
  lat: number,
  lng: number,
): Promise<string | null> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?lat=${lat.toFixed(3)}&lon=${lng.toFixed(3)}&format=json&addressdetails=1&zoom=10`,
      {
        next: { revalidate: 86400 },
        headers: { "User-Agent": "ore-portfolio/1.0" },
      },
    );
    if (!res.ok) return null;
    const place: NominatimResult = await res.json();
    const city =
      place.address?.municipality ??
      place.address?.city ??
      place.address?.town ??
      place.address?.village ??
      null;
    const country = place.address?.country ?? null;
    if (!city) return country;
    return country ? `${city}, ${country}` : city;
  } catch {
    return null;
  }
}

export async function getLatestStravaActivity(
  shareUrl: string | null,
): Promise<StravaActivityEntry | null> {
  if (!shareUrl) return null;
  // Accept a full StatsHunters share link and extract the hash
  const match = shareUrl.match(/share\/([a-zA-Z0-9]+)/);
  const shareHash = match?.[1] ?? null;
  if (!shareHash) return null;
  try {
    const sessionRes = await fetch(
      `https://www.statshunters.com/share/${shareHash}`,
      { next: { revalidate: 300 } },
    );
    const setCookies: string[] =
      (
        sessionRes.headers as Headers & { getSetCookie?(): string[] }
      ).getSetCookie?.() ?? [];
    const cookies: Record<string, string> = {};
    for (const header of setCookies) {
      const [nameValue] = header.split(";");
      const eqIdx = nameValue.indexOf("=");
      if (eqIdx > -1) {
        cookies[nameValue.slice(0, eqIdx).trim()] = nameValue
          .slice(eqIdx + 1)
          .trim();
      }
    }
    const xsrfToken = decodeURIComponent(cookies["XSRF-TOKEN"] ?? "");
    const cookieStr = Object.entries(cookies)
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");

    const headers = {
      "X-Requested-With": "XMLHttpRequest",
      "X-XSRF-TOKEN": xsrfToken,
      Accept: "application/json",
      Cookie: cookieStr,
    };
    const [apiRes, linesRes] = await Promise.all([
      fetch(
        `https://www.statshunters.com/share/${shareHash}/api/activities?page=1`,
        { cache: "no-store", headers },
      ),
      fetch(
        `https://www.statshunters.com/share/${shareHash}/api/activities/lines?page=1`,
        { cache: "no-store", headers },
      ),
    ]);
    if (!apiRes.ok) return null;
    const data = await apiRes.json();
    const activities: StatsHuntersActivity[] = data.activities ?? [];
    // API returns oldest→newest.
    const latest = activities.at(-1);
    if (!latest) return null;

    // Real GPS polyline. Best-effort: if this endpoint fails, the activity
    // still renders without a route backdrop.
    let path: StravaActivityEntry["path"] = [];
    if (linesRes.ok) {
      const linesData = await linesRes.json();
      const lines: StatsHuntersLine[] = linesData.activities ?? [];
      const line = lines.find((l) => l.id === latest.id);
      if (line) path = simplifyPath(decodePolyline(line.data), 0.00008);
    }

    return {
      activityName: latest.name,
      activityType: latest.type,
      speedKmh: Math.round(latest.avg * 10) / 10,
      distanceKm: Math.round(latest.distance / 100) / 10,
      durationSec: Math.round(latest.moving_time),
      bpm:
        latest.average_heartrate > 0
          ? Math.round(latest.average_heartrate)
          : null,
      elevationM: Math.round(latest.total_elevation_gain),
      path,
      // City from the start lat/lng StatsHunters already returns (no need to
      // touch the polyline for this).
      city: await reverseGeocodeCity(latest.lat, latest.lng),
    };
  } catch {
    return null;
  }
}

type GitHubRepo = {
  name: string;
  full_name: string;
  pushed_at: string;
  fork: boolean;
};

type GitHubCommit = {
  commit: {
    message: string;
  };
  // Two or more parents = a merge commit
  parents: { sha: string }[];
};

type ForecastResult = {
  current?: { temperature_2m?: number; weather_code?: number };
  timezone?: string;
};

export async function getLatestCommit(username: string | null) {
  if (!username) return null;
  try {
    // Find the most recently pushed (non-fork) public repo
    const reposRes = await fetch(
      `https://api.github.com/users/${username}/repos?sort=pushed&per_page=10`,
      {
        next: { revalidate: 60 },
        headers: { Accept: "application/vnd.github+json" },
      },
    );
    if (!reposRes.ok) return null;
    const repos: GitHubRepo[] = await reposRes.json();
    const repo = repos.find((r) => !r.fork) ?? repos[0];
    if (!repo) return null;

    // Latest real change on that repo's default branch: merge commits
    // (« Merge pull request #… ») say nothing about what shipped, so skip them.
    const commitsRes = await fetch(
      `https://api.github.com/repos/${repo.full_name}/commits?per_page=30`,
      {
        next: { revalidate: 60 },
        headers: { Accept: "application/vnd.github+json" },
      },
    );
    if (!commitsRes.ok) return null;
    const commits: GitHubCommit[] = await commitsRes.json();
    const latest = commits.find((c) => c.parents.length < 2) ?? commits[0];
    if (!latest) return null;

    return {
      repo: repo.name,
      message: latest.commit.message.split("\n")[0],
    };
  } catch {
    return null;
  }
}

export async function getMapData(address: string | null) {
  if (!address) return null;
  try {
    const geoRes = await fetch(
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(address)}&format=json&limit=1&addressdetails=1`,
      {
        next: { revalidate: 86400 },
        headers: { "User-Agent": "ore-portfolio/1.0" },
      },
    );
    if (!geoRes.ok) return null;
    const geo: NominatimResult[] = await geoRes.json();
    const place = geo?.[0];
    if (!place) return null;

    const latitude = parseFloat(place.lat);
    const longitude = parseFloat(place.lon);
    const city =
      place.address?.city ??
      place.address?.town ??
      place.address?.village ??
      place.address?.municipality ??
      null;
    const country = place.address?.country ?? null;

    // Map now uses a static image — keep these for backwards compat with the type.
    let temperature: number | null = null;
    let weatherCode: number | null = null;
    let timezone: string | null = null;
    try {
      const wxRes = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,weather_code&timezone=auto`,
        { next: { revalidate: 1800 } },
      );
      if (wxRes.ok) {
        const wx: ForecastResult = await wxRes.json();
        temperature = wx.current?.temperature_2m ?? null;
        weatherCode = wx.current?.weather_code ?? null;
        timezone = wx.timezone ?? null;
      }
    } catch {
      // weather is best-effort
    }

    return {
      lat: latitude,
      lon: longitude,
      label: city && country ? `${city}, ${country}` : (country ?? null),
      timezone,
      temperature,
      weatherCode,
    };
  } catch {
    return null;
  }
}

type ContributionDay = { date: string; count: number; level: number };

export async function getGitHubContributions(username: string | null) {
  if (!username) return null;
  try {
    const res = await fetch(
      `https://github-contributions-api.jogruber.de/v4/${username}?y=last`,
      { next: { revalidate: 3600 } },
    );
    if (!res.ok) return null;
    const data: {
      total?: Record<string, number>;
      contributions?: ContributionDay[];
    } = await res.json();
    const all = data.contributions ?? [];
    if (all.length === 0) return null;
    // Keep the most recent 8 weeks of weekdays only (Mon–Fri)
    const WEEKS = 8;
    const weekdays = all.filter((d) => {
      const day = new Date(d.date + "T00:00:00").getDay();
      return day >= 1 && day <= 5;
    });
    const recent = weekdays.slice(-WEEKS * 5);
    const total = recent.reduce((sum, d) => sum + d.count, 0);
    return {
      days: recent.map((d) => ({ level: d.level })),
      total,
    };
  } catch {
    return null;
  }
}

type ItunesTrack = {
  wrapperType?: string;
  kind?: string;
  trackName?: string;
  artistName?: string;
  artworkUrl100?: string;
  previewUrl?: string;
  trackExplicitness?: string;
};

export async function getAppleMusicData(url: string | null) {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    // ?i= param = track inside an album URL; fallback to last path segment for /song/ URLs
    const trackIdStr =
      parsed.searchParams.get("i") ??
      parsed.pathname.split("/").filter(Boolean).pop();
    const trackId = Number(trackIdStr);
    if (!trackId || isNaN(trackId)) return null;

    const res = await fetch(
      `https://itunes.apple.com/lookup?id=${trackId}&entity=song`,
      { next: { revalidate: 86400 } },
    );
    if (!res.ok) return null;
    const data = await res.json();
    const track: ItunesTrack | undefined = (data.results ?? []).find(
      (r: ItunesTrack) => r.wrapperType === "track" || r.kind === "song",
    );
    if (!track) return null;
    return {
      artworkUrl:
        track.artworkUrl100?.replace("100x100bb", "600x600bb") ?? null,
      trackName: track.trackName ?? null,
      artistName: track.artistName ?? null,
      previewUrl: track.previewUrl ?? null,
      explicit: track.trackExplicitness === "explicit",
    };
  } catch {
    return null;
  }
}

export type AppleMusicTrack = {
  url: string;
  artworkUrl: string | null;
  trackName: string | null;
  artistName: string | null;
  previewUrl: string | null;
  explicit: boolean;
};

type AppleMusicSection = {
  id?: string;
  items?: { contentDescriptor?: { url?: string } }[];
};

// Apple Music's newer alphanumeric playlist ids (pl.xxxxx) aren't supported
// by the iTunes Lookup API that getAppleMusicData uses — only single
// track/album ids are. Instead, scrape the playlist's own page: it embeds
// the full track listing as JSON in a `serialized-server-data` script tag,
// split into sections by row type, with the tracks under the section whose
// id starts with "track-list". Each item's contentDescriptor.url is a
// normal track URL, so it's resolved for full detail (artwork, preview URL —
// not present in this scrape) via the existing getAppleMusicData.
//
// `cap` is a safety ceiling on how many iTunes lookups fire below, not a
// "top N" display cutoff: the client (MusicCard) shuffles through
// everything resolved here in one fixed order (see StoryCard.tsx). A
// playlist longer than `cap` is sampled evenly across its *entire* length
// instead of just taking its first `cap` entries — otherwise a long
// playlist would never surface anything past the front (e.g. a 400-track
// playlist would never resolve its 120th track). Each track's iTunes
// lookup is independently cached 24h (see getAppleMusicData), so
// re-resolving the same sample on every scrape is cheap in steady state
// (only genuinely new playlist additions cache-miss).
export async function getAppleMusicPlaylistTracks(
  url: string | null,
  cap = 200,
): Promise<AppleMusicTrack[]> {
  if (!url) return [];
  try {
    const res = await fetch(url, {
      next: { revalidate: 3600 },
      headers: { "User-Agent": "Mozilla/5.0" },
    });
    if (!res.ok) return [];
    const html = await res.text();
    const match = html.match(
      /<script type="application\/json" id="serialized-server-data">([\s\S]*?)<\/script>/,
    );
    if (!match) return [];

    const parsed = JSON.parse(match[1]) as {
      data?: Array<{ data?: { sections?: AppleMusicSection[] } }>;
    };
    const sections = parsed.data?.[0]?.data?.sections ?? [];
    const trackSection = sections.find((s) => s.id?.startsWith("track-list"));
    const allTrackUrls = (trackSection?.items ?? [])
      .map((item) => item.contentDescriptor?.url)
      .filter((u): u is string => !!u);
    if (allTrackUrls.length === 0) return [];

    // Bucket-midpoint sampling: each of the `cap` picks comes from the
    // middle of its own equal-sized slice of the playlist, so the sample
    // stays spread edge-to-edge (including near the very end) instead of
    // drifting away from it the way a plain `i * length / cap` floor would.
    const trackUrls =
      allTrackUrls.length <= cap
        ? allTrackUrls
        : Array.from(
            { length: cap },
            (_, i) =>
              allTrackUrls[
                Math.floor(((i + 0.5) * allTrackUrls.length) / cap)
              ],
          );

    const resolved = await Promise.all(trackUrls.map((u) => getAppleMusicData(u)));
    const tracks: AppleMusicTrack[] = [];
    trackUrls.forEach((trackUrl, i) => {
      const data = resolved[i];
      if (data) tracks.push({ url: trackUrl, ...data });
    });
    return tracks;
  } catch {
    return [];
  }
}

const letterboxdParser = new XMLParser();

function extractLetterboxdPoster(descriptionHtml: string): string | null {
  const match = descriptionHtml.match(/<img[^>]+src="([^"]+)"/);
  return match?.[1] ?? null;
}

export type LetterboxdEntry = {
  filmTitle: string;
  filmYear: string | null;
  watchedDay: string;
  watchedMonth: string;
  director: string | null;
  rating: number | null;
  posterUrl: string | null;
  filmUrl: string | null;
};

// Letterboxd's feed has no director, but it gives each film's TMDB id, which
// Wikidata knows too (P4947) along with the director (P57). No API key needed.
// Best-effort: without an answer, the card simply leaves the name out.
async function getFilmDirectors(tmdbIds: string[]): Promise<Map<string, string>> {
  const directors = new Map<string, string>();
  // The ids come from a feed and go into a query: digits only.
  const ids = tmdbIds.filter((id) => /^\d+$/.test(id));
  if (ids.length === 0) return directors;
  const query = `SELECT ?id ?directorLabel WHERE {
  VALUES ?id { ${ids.map((id) => `"${id}"`).join(" ")} }
  ?film wdt:P4947 ?id; wdt:P57 ?director.
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en,fr,mul". }
}`;
  try {
    const res = await fetch(
      `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(query)}`,
      {
        next: { revalidate: 86400 },
        headers: { "User-Agent": "ore-portfolio/1.0" },
        // The film list must not wait on a slow Wikidata.
        signal: AbortSignal.timeout(4000),
      },
    );
    if (!res.ok) return directors;
    const json = (await res.json()) as {
      results: {
        bindings: { id: { value: string }; directorLabel: { value: string } }[];
      };
    };
    for (const { id, directorLabel } of json.results.bindings) {
      const known = directors.get(id.value);
      directors.set(
        id.value,
        known ? `${known}, ${directorLabel.value}` : directorLabel.value,
      );
    }
    return directors;
  } catch {
    return directors;
  }
}

export async function getLetterboxdEntries(
  username: string | null,
  locale: Locale,
  count = 3,
): Promise<LetterboxdEntry[]> {
  if (!username) return [];
  try {
    const res = await fetch(
      `https://letterboxd.com/${encodeURIComponent(username)}/rss/`,
      { next: { revalidate: 3600 } },
    );
    if (!res.ok) return [];

    const xml = await res.text();
    const feed = letterboxdParser.parse(xml) as Record<string, unknown>;
    const channel = (feed.rss as Record<string, unknown> | undefined)
      ?.channel as Record<string, unknown> | undefined;
    const rawItems = channel?.item;
    const items = (
      Array.isArray(rawItems) ? rawItems : rawItems ? [rawItems] : []
    ) as Array<Record<string, unknown>>;

    // `/rss/` is the ACTIVITY feed: ordered by pubDate (when the entry was
    // typed into Letterboxd) and mixing in list publications. Reading its head
    // gives "most recently logged", which is not "most recently watched" —
    // backfilling the diary with an old film pushes it to the top as if it
    // were a fresh watch.
    //
    // So rebuild the DIARY view instead: keep only items carrying a
    // watchedDate (that's what marks an item as a diary entry rather than a
    // list or a review with no log), then order by that date. Ties — several
    // films the same day — fall back to log order, newest first.
    const entries = items
      .filter(
        (item) =>
          item["letterboxd:filmTitle"] && item["letterboxd:watchedDate"],
      )
      .map((item) => ({
        item,
        watchedDate: String(item["letterboxd:watchedDate"]),
        loggedAt: Date.parse(String(item.pubDate ?? "")) || 0,
      }))
      .sort(
        (a, b) =>
          b.watchedDate.localeCompare(a.watchedDate) || b.loggedAt - a.loggedAt,
      )
      .slice(0, count)
      .map(({ item }) => item);

    const tmdbId = (entry: Record<string, unknown>) =>
      String(entry["tmdb:movieId"] ?? "");
    const directors = await getFilmDirectors(entries.map(tmdbId));

    return entries.map((entry) => {
      const filmTitle = String(entry["letterboxd:filmTitle"]);
      const filmYear =
        entry["letterboxd:filmYear"] != null
          ? String(entry["letterboxd:filmYear"])
          : null;
      const rating =
        entry["letterboxd:memberRating"] != null
          ? Number(entry["letterboxd:memberRating"])
          : null;
      const posterUrl = extractLetterboxdPoster(
        String(entry.description ?? ""),
      );
      const filmUrl = entry.link != null ? String(entry.link) : null;

      // "YYYY-MM-DD", read as UTC so the day never shifts.
      const watched = new Date(String(entry["letterboxd:watchedDate"]));

      return {
        filmTitle,
        filmYear,
        watchedDay: String(watched.getUTCDate()),
        watchedMonth: watched
          .toLocaleDateString(INTL_LOCALES[locale], {
            month: "short",
            timeZone: "UTC",
          })
          .replace(".", ""),
        director: directors.get(tmdbId(entry)) ?? null,
        rating,
        posterUrl,
        filmUrl,
      };
    });
  } catch {
    return [];
  }
}

// ─── Favoris (apps, fonderies) ───────────────────────────────────────────────

/**
 * Icônes App Store de plusieurs apps en un seul appel (API iTunes Lookup, sans
 * clé), par id d'app. Sur le store français : certaines apps n'existent pas sur
 * le store américain, celui par défaut. Une app absente de la réponse n'est pas
 * dans la Map : la carte affiche alors son initiale.
 */
export async function getAppIcons(appIds: number[]): Promise<Map<number, string>> {
  try {
    const res = await fetch(
      `https://itunes.apple.com/lookup?country=fr&id=${appIds.join(",")}`,
      { next: { revalidate: 86400 } },
    );
    if (!res.ok) return new Map();
    const json = (await res.json()) as {
      results?: { trackId?: number; artworkUrl512?: string }[];
    };
    return new Map(
      (json.results ?? []).flatMap((app) =>
        app.trackId && app.artworkUrl512 ? [[app.trackId, app.artworkUrl512] as const] : [],
      ),
    );
  } catch {
    return new Map();
  }
}

/**
 * Logo d'un favori à partir de son lien : l'icône de l'app pour un lien App Store
 * (`apps.apple.com/…/id123`, via l'API iTunes Lookup, sans clé), sinon le favicon
 * du site (service de favicons de Google, 128 px). `null` sans lien exploitable :
 * la carte affiche alors l'initiale.
 */
export async function getFavoriteLogo(url: string | null): Promise<string | null> {
  if (!url) return null;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }

  if (parsed.hostname === "apps.apple.com") {
    const appId = parsed.pathname.match(/id(\d+)/)?.[1];
    if (!appId) return null;
    try {
      const res = await fetch(`https://itunes.apple.com/lookup?id=${appId}`, {
        next: { revalidate: 86400 },
      });
      if (!res.ok) return null;
      const json = (await res.json()) as {
        results?: { artworkUrl512?: string; artworkUrl100?: string }[];
      };
      const app = json.results?.[0];
      return app?.artworkUrl512 ?? app?.artworkUrl100 ?? null;
    } catch {
      return null;
    }
  }

  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(parsed.hostname)}&sz=128`;
}
