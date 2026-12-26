import { timingSafeEqual } from "node:crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "next-sanity";
import { apiVersion, dataset, projectId } from "@/sanity/env";
import { normalizeComposition, type PlayCompositionDoc } from "@/components/play/play-composition";

/**
 * Sauvegarde de la composition de /play, appelée par l'éditeur (/play/edit).
 *
 * Il faut deux variables d'environnement (Vercel, ou `.env.local` en local) :
 * - `SANITY_API_WRITE_TOKEN` : un token Sanity avec le droit d'écriture (Editor) ;
 * - `PLAY_EDITOR_PASSWORD` : le mot de passe que l'éditeur demande avant de sauver.
 * Sans elles, la route répond 501 et l'éditeur propose d'exporter le JSON.
 */

const writeToken = process.env.SANITY_API_WRITE_TOKEN;
const password = process.env.PLAY_EDITOR_PASSWORD;

function sameSecret(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export async function GET() {
  return Response.json({ configured: Boolean(writeToken && password) });
}

export async function POST(request: Request) {
  if (!writeToken || !password) {
    return Response.json(
      { error: "Sauvegarde non configurée : SANITY_API_WRITE_TOKEN et PLAY_EDITOR_PASSWORD manquent." },
      { status: 501 },
    );
  }
  const given = request.headers.get("x-play-editor-password") ?? "";
  if (!sameSecret(given, password)) {
    return Response.json({ error: "Mot de passe incorrect." }, { status: 401 });
  }

  let body: PlayCompositionDoc;
  try {
    body = (await request.json()) as PlayCompositionDoc;
  } catch {
    return Response.json({ error: "JSON invalide." }, { status: 400 });
  }
  const composition = normalizeComposition(body);
  if (composition.items.length > 500) {
    return Response.json({ error: "Trop d'éléments (500 au plus)." }, { status: 400 });
  }

  const client = createClient({ projectId, dataset, apiVersion, token: writeToken, useCdn: false });
  const round = (v: number, d = 2) => Math.round(v * 10 ** d) / 10 ** d;
  await client.createOrReplace({
    _id: "playComposition",
    _type: "playComposition",
    size: Math.round(composition.size),
    items: composition.items.map((it) => ({
      _key: it._key.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40) || Math.random().toString(36).slice(2, 10),
      _type: "playItem",
      artifact: { _type: "reference", _ref: it.artifactId },
      x: round(it.x, 1),
      y: round(it.y, 1),
      scale: round(it.scale, 3),
      rotation: round(it.rotation, 1),
    })),
    dots: {
      enabled: composition.dots.enabled,
      size: round(composition.dots.size),
      spacing: round(composition.dots.spacing),
      opacity: round(composition.dots.opacity, 3),
    },
  });

  revalidatePath("/play");
  revalidatePath("/fr/play");
  revalidatePath("/play/edit");
  return Response.json({ ok: true, items: composition.items.length });
}
