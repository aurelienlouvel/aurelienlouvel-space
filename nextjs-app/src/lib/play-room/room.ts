import { createHash, randomUUID } from "node:crypto";
import {
  cleanText,
  COLOR_IDS,
  hasLink,
  LIMITS,
  STICKER_IDS,
  type ClientMessage,
  type Mark,
  type NewMark,
  type Refusal,
  type ServerMessage,
  isVisitorColor,
  type VisitorColor,
} from "./protocol.ts";

/** Un élément tel qu'il est gardé : `owner` est l'empreinte du secret de son auteur, jamais envoyée. */
export type StoredMark = (
  | { kind: "sticker"; sticker: (typeof STICKER_IDS)[number]; rot: number }
  | { kind: "comment"; text: string }
) & { id: string; name: string; color: VisitorColor; x: number; y: number; at: string; owner: string };

export type MarkStore = {
  list(): Promise<StoredMark[]>;
  add(mark: StoredMark): Promise<void>;
  remove(id: string): Promise<void>;
};

export type RoomSocket = { send(data: string): void; close(): void };

type Client = {
  id: string;
  ip: string;
  owner: string;
  /** Vide tant qu'il n'a pas choisi de pseudo : il regarde, sans rien poser. */
  name: string;
  color: VisitorColor;
  lastCursor: number;
};

const MAX_CLIENTS = 200;
const MAX_CLIENTS_PER_IP = 12;
/** Le client envoie une position toutes les 60 ms ; plus vite, elles sont ignorées. */
const CURSOR_GAP_MS = 25;
/** Poses permises par adresse, sur la fenêtre. */
const ADDS = { count: 20, windowMs: 5 * 60_000 };
/** Relecture du stockage : un élément supprimé dans le Studio disparaît au plus tard après ce délai. */
const LIST_TTL_MS = 30_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const isCoord = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v) && Math.abs(v) < 1e6;
const round = (v: number) => Math.round(v * 10) / 10;

/**
 * La salle de /play : relaie les curseurs, garde les stickers et les commentaires. Une par
 * instance de fonction Vercel : deux instances ne voient pas leurs curseurs respectifs, mais
 * partagent le stockage.
 */
export class PlayRoomServer {
  private store: MarkStore;
  private clients = new Map<RoomSocket, Client>();
  private adds = new Map<string, number[]>();
  private cache: { at: number; marks: Promise<StoredMark[]> } | null = null;

  constructor(store: MarkStore) {
    this.store = store;
  }

  connect(socket: RoomSocket, ip: string): boolean {
    const sameIp = [...this.clients.values()].filter((c) => c.ip === ip).length;
    if (this.clients.size >= MAX_CLIENTS || sameIp >= MAX_CLIENTS_PER_IP) {
      socket.close();
      return false;
    }
    this.clients.set(socket, { id: randomUUID(), ip, owner: "", name: "", color: COLOR_IDS[0], lastCursor: 0 });
    return true;
  }

  disconnect(socket: RoomSocket) {
    const client = this.clients.get(socket);
    if (!client) return;
    this.clients.delete(socket);
    if (client.name) this.broadcast(socket, { t: "gone", id: client.id });
  }

  async receive(socket: RoomSocket, raw: string): Promise<void> {
    const client = this.clients.get(socket);
    if (!client) return;
    let msg: ClientMessage;
    try {
      msg = JSON.parse(raw) as ClientMessage;
    } catch {
      return;
    }
    if (!msg || typeof msg !== "object") return;

    if (msg.t === "hello") {
      if (client.owner || typeof msg.secret !== "string" || !UUID.test(msg.secret)) return;
      client.owner = createHash("sha256").update(msg.secret).digest("hex");
      const marks = await this.list().catch((error) => {
        console.error("play-room: lecture impossible", error);
        return [] as StoredMark[];
      });
      const peers = [...this.clients.values()]
        .filter((c) => c !== client && c.name)
        .map(({ id, name, color }) => ({ id, name, color }));
      this.send(socket, { t: "welcome", marks: marks.map((m) => seenBy(m, client)), peers });
      return;
    }
    if (!client.owner) return;

    switch (msg.t) {
      case "join": {
        const name = cleanText(msg.name, LIMITS.name);
        const color = isVisitorColor(msg.color) ? msg.color : COLOR_IDS[0];
        if (!name || (name === client.name && color === client.color)) return;
        if (hasLink(name)) return this.send(socket, { t: "refused", id: "", why: "link" });
        client.name = name;
        client.color = color;
        this.broadcast(socket, { t: "peer", peer: { id: client.id, name, color } });
        return;
      }
      case "leave":
        if (!client.name) return;
        client.name = "";
        this.broadcast(socket, { t: "gone", id: client.id });
        return;
      case "cursor": {
        const now = Date.now();
        if (!client.name || !isCoord(msg.x) || !isCoord(msg.y)) return;
        if (now - client.lastCursor < CURSOR_GAP_MS) return;
        client.lastCursor = now;
        this.broadcast(socket, { t: "cursor", id: client.id, x: round(msg.x), y: round(msg.y) });
        return;
      }
      case "away":
        if (client.name) this.broadcast(socket, { t: "away", id: client.id });
        return;
      case "add":
        await this.add(socket, client, msg.mark);
        return;
      case "remove":
        await this.remove(socket, client, msg.id);
    }
  }

  private async add(socket: RoomSocket, client: Client, input: NewMark) {
    if (!client.name || !input || typeof input.id !== "string" || !UUID.test(input.id)) return;
    const refuse = (why: Refusal) => this.send(socket, { t: "refused", id: input.id, why });
    const mark = read(input, client);
    if (!mark) return refuse("failed");
    if (mark.kind === "comment" && hasLink(mark.text)) return refuse("link");
    if (!this.allowAdd(client.ip)) return refuse("slow");
    try {
      const marks = await this.list();
      if (marks.some((m) => m.id === mark.id)) return refuse("failed");
      await this.store.add(mark);
      marks.push(mark);
      if (marks.length > LIMITS.marks) marks.shift();
    } catch (error) {
      console.error("play-room: pose impossible", error);
      return refuse("failed");
    }
    for (const [to, c] of this.clients) if (c.owner) this.send(to, { t: "mark", mark: seenBy(mark, c) });
  }

  private async remove(socket: RoomSocket, client: Client, id: unknown) {
    const marks = await this.list().catch((): StoredMark[] => []);
    const mark = marks.find((m) => m.id === id);
    if (!mark || mark.owner !== client.owner) return;
    try {
      await this.store.remove(mark.id);
    } catch (error) {
      console.error("play-room: retrait impossible", error);
      // Le navigateur l'avait déjà effacé : on le lui rend.
      this.send(socket, { t: "mark", mark: seenBy(mark, client) });
      return;
    }
    const at = marks.indexOf(mark);
    if (at >= 0) marks.splice(at, 1);
    this.broadcast(socket, { t: "unmark", id: mark.id });
  }

  private list(): Promise<StoredMark[]> {
    const now = Date.now();
    if (this.cache && now - this.cache.at < LIST_TTL_MS) return this.cache.marks;
    const marks = this.store.list();
    const entry = { at: now, marks };
    this.cache = entry;
    // Un échec n'est pas gardé : la prochaine demande réessaie.
    marks.catch(() => {
      if (this.cache === entry) this.cache = null;
    });
    return marks;
  }

  private allowAdd(ip: string): boolean {
    const since = Date.now() - ADDS.windowMs;
    for (const [key, times] of this.adds) if (times[times.length - 1] < since) this.adds.delete(key);
    const times = (this.adds.get(ip) ?? []).filter((t) => t >= since);
    if (times.length >= ADDS.count) return false;
    this.adds.set(ip, [...times, Date.now()]);
    return true;
  }

  private broadcast(from: RoomSocket, msg: ServerMessage) {
    const data = JSON.stringify(msg);
    for (const [to, c] of this.clients) if (to !== from && c.owner) to.send(data);
  }

  private send(to: RoomSocket, msg: ServerMessage) {
    to.send(JSON.stringify(msg));
  }
}

function seenBy({ owner, ...mark }: StoredMark, client: Client): Mark {
  return { ...mark, mine: owner === client.owner } as Mark;
}

/** Rien de ce qui arrive du navigateur n'est gardé sans être relu. */
function read(input: NewMark, client: Client): StoredMark | null {
  if (!isCoord(input.x) || !isCoord(input.y)) return null;
  const base = {
    id: input.id,
    name: client.name,
    color: client.color,
    x: round(input.x),
    y: round(input.y),
    at: new Date().toISOString(),
    owner: client.owner,
  };
  if (input.kind === "sticker") {
    if (!STICKER_IDS.includes(input.sticker) || !isCoord(input.rot)) return null;
    return { ...base, kind: "sticker", sticker: input.sticker, rot: round(input.rot % 360) };
  }
  if (input.kind === "comment") {
    const text = cleanText(input.text, LIMITS.comment);
    return text ? { ...base, kind: "comment", text } : null;
  }
  return null;
}

/** Sans token Sanity (en local) : gardé en mémoire, perdu au redémarrage. */
export function memoryStore(): MarkStore {
  const marks: StoredMark[] = [];
  return {
    list: async () => [...marks],
    add: async (mark) => void marks.push(mark),
    remove: async (id) => {
      const at = marks.findIndex((m) => m.id === id);
      if (at >= 0) marks.splice(at, 1);
    },
  };
}
