/**
 * Mesure les visuels de la home (/work) : taille et couleur majoritaire, écrites dans
 * `src/lib/thumbnail-placeholders.json`. Sanity ne connaît ni l'une ni l'autre pour un asset `file`.
 *
 * `--missing` (lancé par `pnpm build`, donc à chaque déploiement) ne mesure que les visuels absents du JSON et ne
 * fait jamais échouer le build : un visuel qu'on n'arrive pas à mesurer s'affiche sans place réservée.
 * Sans option, tout est remesuré et une erreur arrête le script : `node scripts/measure-thumbnails.mjs`.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** Chargé dans `run` : le paquet lève une erreur dès l'import sur une plateforme sans binaire. */
let ffmpeg;

const ONLY_MISSING = process.argv.includes("--missing");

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

/** Lue dans l'en-tête que ffmpeg affiche (il sort en erreur, faute de fichier de sortie : c'est voulu). */
function measureSize(file) {
  const { stderr } = spawnSync(ffmpeg.path, ["-i", file], { encoding: "utf8", timeout: 30_000 });
  const size = stderr?.match(/Stream #.*Video:.*?[ ,](\d{2,5})x(\d{2,5})[ ,]/);
  if (!size) throw new Error("dimensions introuvables");
  const time = stderr.match(/Duration: (\d+):(\d+):([\d.]+)/);
  return {
    width: Number(size[1]),
    height: Number(size[2]),
    duration: time ? Number(time[1]) * 3600 + Number(time[2]) * 60 + Number(time[3]) : 0,
  };
}

/** La couleur la plus présente : le groupe de teintes voisines le plus fourni, puis sa moyenne. */
function majorityColor(file, duration) {
  const isVideo = /\.(mp4|webm|mov)$/.test(file);
  const pixels = execFileSync(
    ffmpeg.path,
    [
      "-v", "error", "-i", file,
      "-vf", `${isVideo && duration ? `fps=${FRAMES / duration},` : ""}scale=${SAMPLE}:${SAMPLE}:flags=area,format=rgba`,
      "-frames:v", String(isVideo ? FRAMES : 1), "-f", "rawvideo", "-",
    ],
    { maxBuffer: 64 * 1024 * 1024, timeout: 60_000 },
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

async function measure(url, dir) {
  const media = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!media.ok) throw new Error(`téléchargement refusé (${media.status})`);
  const file = join(dir, url.split("/").pop());
  writeFileSync(file, Buffer.from(await media.arrayBuffer()));
  const { width, height, duration } = measureSize(file);
  return { width, height, color: majorityColor(file, duration) };
}

async function run() {
  ffmpeg = (await import("@ffmpeg-installer/ffmpeg")).default;
  const response = await fetch(`${API}?query=${encodeURIComponent(QUERY)}`, {
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`Sanity : ${response.status}`);
  const { result } = await response.json();

  const known = ONLY_MISSING ? JSON.parse(readFileSync(OUTPUT, "utf8")) : {};
  const placeholders = {};
  let measured = 0;
  const dir = mkdtempSync(join(tmpdir(), "thumbnails-"));
  try {
    for (const { slug, ref, url } of result) {
      if (known[ref]) {
        placeholders[ref] = known[ref];
        continue;
      }
      try {
        placeholders[ref] = await measure(url, dir);
        measured += 1;
        console.log("[thumbnails]", slug, placeholders[ref]);
      } catch (error) {
        if (!ONLY_MISSING) throw error;
        console.warn(`[thumbnails] ${slug} non mesuré : ${error.message}`);
      }
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  writeFileSync(OUTPUT, JSON.stringify(placeholders, null, 2) + "\n");
  console.log(`[thumbnails] ${measured} mesuré(s), ${Object.keys(placeholders).length} sur ${result.length} connus`);
}

try {
  await run();
} catch (error) {
  if (!ONLY_MISSING) throw error;
  console.warn(`[thumbnails] mesure ignorée : ${error?.message ?? error}`);
}
