import { ipAddress, upgradeWebSocket } from "@vercel/functions";
import { memoryStore, PlayRoomServer } from "@/lib/play-room/room";
import { sanityStore } from "@/lib/play-room/sanity-store";

/**
 * /play à plusieurs : la connexion WebSocket (curseurs, stickers, commentaires). Le protocole est
 * dans `lib/play-room/protocol.ts`, les règles dans `room.ts`. Vercel ferme la connexion au bout de
 * `maxDuration` ; le navigateur se reconnecte tout seul. `next dev` n'a pas de WebSocket : lancer
 * `pnpm play-room` à côté.
 */
export const maxDuration = 300;
export const dynamic = "force-dynamic";

const token = process.env.SANITY_API_WRITE_TOKEN;
const space = process.env.VERCEL_ENV === "production" ? "production" : "preview";

// Une salle par instance, même si le module est chargé deux fois.
const shared = globalThis as { __playRoom?: PlayRoomServer };
const room = (shared.__playRoom ??= new PlayRoomServer(token ? sanityStore(token, space) : memoryStore()));

export async function GET(request: Request) {
  if (request.headers.get("upgrade")?.toLowerCase() !== "websocket") {
    return Response.json({ error: "WebSocket attendu." }, { status: 426 });
  }
  // Un autre site ne peut pas ouvrir la salle depuis ses pages.
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== host) {
    return Response.json({ error: "Origine refusée." }, { status: 403 });
  }
  const ip = ipAddress(request) ?? "unknown";

  return upgradeWebSocket(
    (ws) => {
      const socket = {
        send: (data: string) => {
          if (ws.readyState === ws.OPEN) ws.send(data);
        },
        close: () => ws.close(1013),
      };
      ws.on("message", (data) => void room.receive(socket, data.toString()));
      ws.on("close", () => room.disconnect(socket));
      ws.on("error", () => room.disconnect(socket));
      room.connect(socket, ip);
    },
    { maxPayload: 4096 },
  );
}
