/**
 * Mesure les visuels de la home (/work) : taille et couleur majoritaire, écrites dans
 * `src/lib/thumbnail-placeholders.json`. Sanity ne connaît ni l'une ni l'autre pour un asset `file`.
 *
 * À relancer quand un thumbnail change dans Sanity (demande ffmpeg et ffprobe) :
 *   node scripts/measure-thumbnails.mjs
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const QUERY = `*[_type == "project" && defined(thumbnail.asset)] | order(orderRank) {
  "slug": slug.current, "ref": thumbnail.asset._ref, "url": thumbnail.asset->url
}`;
const API = "https://87awwrcu.api.sanity.io/v2024-01-01/data/query/production";
const OUTPUT = new URL("../src/lib/thumbnail-placeholders.json", import.meta.url);

/** Côté des échantillons : assez pour compter les couleurs, assez peu pour lisser le bruit de compression. */
const SAMPLE = 64;
/** Images échantillonnées, réparties sur toute la durée d'une vidéo. */
const FRAMES = 12;
/** Au-dessus, sur les trois canaux, une couleur se confond avec le blanc. */
const WHITE = 250;

function measureSize(file) {
  const { streams, format } = JSON.parse(
    execFileSync("ffprobe", [
      "-v", "error", "-select_streams", "v:0",
      "-show_entries", "stream=width,height:format=duration",
      "-of", "json", file,
    ]),
  );
  return { width: streams[0].width, height: streams[0].height, duration: Number(format.duration) || 0 };
}

/** La couleur la plus présente : le groupe de teintes voisines le plus fourni, puis sa moyenne. */
function majorityColor(file, duration) {
  const isVideo = /\.(mp4|webm|mov)$/.test(file);
  const pixels = execFileSync(
    "ffmpeg",
    [
      "-v", "error", "-i", file,
      "-vf", `${isVideo && duration ? `fps=${FRAMES / duration},` : ""}scale=${SAMPLE}:${SAMPLE}:flags=area,format=rgba`,
      "-frames:v", String(isVideo ? FRAMES : 1), "-f", "rawvideo", "-",
    ],
    { maxBuffer: 64 * 1024 * 1024 },
  );
  const groups = new Map();
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 128) continue;
    const [r, g, b] = pixels.subarray(i, i + 3);
    // Arrondi, et non tronqué : un fond presque blanc ne se partage pas entre deux groupes.
    const key = [r, g, b].map((v) => Math.round(v / 16)).join();
    const group = groups.get(key) ?? [0, 0, 0, 0];
    group[0] += r;
    group[1] += g;
    group[2] += b;
    group[3] += 1;
    groups.set(key, group);
  }
  const ranked = [...groups.values()].sort((a, z) => z[3] - a[3]);
  // Un blanc ne se verrait pas sur la page, blanche elle aussi : on prend la couleur suivante.
  const visible = ranked.find(([r, g, b, count]) => Math.min(r, g, b) / count < WHITE);
  const [r, g, b, count] = visible ?? ranked[0];
  return "#" + [r, g, b].map((v) => Math.round(v / count).toString(16).padStart(2, "0")).join("");
}

const response = await fetch(`${API}?query=${encodeURIComponent(QUERY)}`);
if (!response.ok) throw new Error(`Sanity : ${response.status}`);
const { result } = await response.json();

const dir = mkdtempSync(join(tmpdir(), "thumbnails-"));
const placeholders = {};
try {
  for (const { slug, ref, url } of result) {
    const media = await fetch(url);
    if (!media.ok) throw new Error(`${slug} : ${media.status}`);
    const file = join(dir, url.split("/").pop());
    writeFileSync(file, Buffer.from(await media.arrayBuffer()));
    const { width, height, duration } = measureSize(file);
    placeholders[ref] = { width, height, color: majorityColor(file, duration) };
    console.log(slug, placeholders[ref]);
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
writeFileSync(OUTPUT, JSON.stringify(placeholders, null, 2) + "\n");
