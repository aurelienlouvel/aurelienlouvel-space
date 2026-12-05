import { NextRequest, NextResponse } from "next/server";
import { fromHenrik, normalizeRegion, parseRiotId } from "@/lib/valorant";

export async function GET(request: NextRequest) {
  const trackerUrl = request.nextUrl.searchParams.get("trackerUrl");
  if (!trackerUrl) return NextResponse.json(null);

  const region = normalizeRegion(request.nextUrl.searchParams.get("region"));

  const henrikKey = process.env.VALORANT_API_KEY;
  if (!henrikKey) return NextResponse.json(null, { status: 503 });

  const id = parseRiotId(trackerUrl);
  if (!id) return NextResponse.json(null);

  // `count` absent : un seul match (objet ou null), le format historique de la carte
  // Valorant. `count` présent : un tableau d'au plus 5 matchs.
  const countParam = request.nextUrl.searchParams.get("count");
  const count = countParam ? Math.min(5, Math.max(1, Number(countParam) || 1)) : null;

  try {
    const data = await fromHenrik(id.name, id.tag, region, henrikKey, count ?? 1);
    return NextResponse.json(count ? data : (data[0] ?? null));
  } catch {
    return NextResponse.json(null, { status: 500 });
  }
}
