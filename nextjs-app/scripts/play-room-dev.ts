/**
 * La salle de /play en local : `next dev` ne sait pas ouvrir de WebSocket (c'est Vercel qui le fait).
 * Lancer `pnpm play-room`, puis `NEXT_PUBLIC_PLAY_ROOM_URL=ws://localhost:3001 pnpm dev`.
 * Les stickers et commentaires restent en mémoire : rien n'est écrit dans Sanity.
 */
import { WebSocketServer } from "ws";
import { memoryStore, PlayRoomServer } from "../src/lib/play-room/room.ts";

const port = Number(process.env.PORT ?? 3001);
const room = new PlayRoomServer(memoryStore());

new WebSocketServer({ port, maxPayload: 4096 }).on("connection", (ws) => {
  const socket = { send: (data: string) => ws.send(data), close: () => ws.close() };
  ws.on("message", (data) => void room.receive(socket, data.toString()));
  ws.on("close", () => room.disconnect(socket));
  room.connect(socket, "local");
});
console.log(`play-room : ws://localhost:${port}`);
