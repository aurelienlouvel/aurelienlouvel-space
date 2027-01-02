import {
  cleanText,
  COLOR_IDS,
  hasLink,
  LIMITS,
  type ClientMessage,
  isVisitorColor,
  type VisitorColor,
  type Mark,
  type NewMark,
  type Peer,
  type Refusal,
  type ServerMessage,
  type StickerId,
} from "@/lib/play-room/protocol";

/** Ce que fait un clic sur le plan. */
export type PlayTool = { kind: "move" } | { kind: "sticker"; sticker: StickerId } | { kind: "comment" };

export type PlayRoomState = {
  /** Le pseudo choisi ; `null` tant qu'on n'est pas entré. */
  name: string | null;
  color: VisitorColor;
  tool: PlayTool;
  marks: Mark[];
  peers: Peer[];
  /** Pourquoi la dernière action n'a pas marché, affiché un instant au-dessus de la barre. */
  notice: { id: number; why: Refusal | "offline" } | null;
};

/** Les curseurs des autres bougent trop souvent pour passer par React : le moteur les reçoit ici. */
export type CursorListener = (id: string, at: { x: number; y: number } | null) => void;

const INITIAL: PlayRoomState = { name: null, color: COLOR_IDS[0], tool: { kind: "move" }, marks: [], peers: [], notice: null };
const STORAGE_KEY = "play-visitor";
const NOTICE_MS = 2200;
const RETRY_MS = { first: 1000, max: 30_000 };

function roomUrl(): string {
  const dev = process.env.NEXT_PUBLIC_PLAY_ROOM_URL;
  if (dev) return dev;
  return `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/play-room`;
}

/**
 * La présence du visiteur sur /play, partagée par la barre d'action (pseudo, outils) et le plan
 * (curseurs, stickers, commentaires). Un seul exemplaire pour le site, lu avec `usePlayRoom`.
 * Connecté seulement quand /play est à l'écran ; sans connexion, /play marche comme avant.
 */
class PlayRoom {
  private state = INITIAL;
  private listeners = new Set<() => void>();
  private cursors = new Set<CursorListener>();
  private socket: WebSocket | null = null;
  private ready = false;
  private active = false;
  private retry = 0;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private noticeTimer: ReturnType<typeof setTimeout> | undefined;
  private colorTimer?: ReturnType<typeof setTimeout>;
  private secret = "";
  private away = true;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };
  getState = () => this.state;
  getServerState = () => INITIAL;

  onCursor(listener: CursorListener) {
    this.cursors.add(listener);
    return () => void this.cursors.delete(listener);
  }

  /** /play devient la page affichée, ou ne l'est plus. */
  setActive(active: boolean) {
    if (this.active === active) return;
    this.active = active;
    if (active) {
      this.restore();
      document.addEventListener("visibilitychange", this.sync);
    } else {
      document.removeEventListener("visibilitychange", this.sync);
      this.set({ tool: INITIAL.tool });
    }
    this.sync();
  }

  enter(raw: string): boolean {
    const name = cleanText(raw, LIMITS.name);
    if (!name) return false;
    if (hasLink(name)) {
      this.notify("link");
      return false;
    }
    this.set({ name });
    this.remember();
    this.send({ t: "join", name, color: this.state.color });
    return true;
  }

  /** Ce qui est déjà posé garde sa couleur. */
  setColor(color: VisitorColor) {
    this.set({ color });
    // La réglette en envoie des dizaines par seconde : les autres reçoivent celle où elle s'arrête.
    clearTimeout(this.colorTimer);
    this.colorTimer = setTimeout(() => {
      this.remember();
      const { name } = this.state;
      if (name) this.send({ t: "join", name, color });
    }, 120);
  }

  /** Ressort, pseudo refusé par le serveur ; ce qu'on a posé reste. */
  private leave() {
    this.set({ name: null, tool: INITIAL.tool });
    this.remember();
    this.away = true;
    this.send({ t: "leave" });
  }

  setTool(tool: PlayTool) {
    this.set({ tool });
  }

  moveCursor(at: { x: number; y: number } | null) {
    if (!this.state.name || (!at && this.away)) return;
    this.away = !at;
    this.send(at ? { t: "cursor", ...at } : { t: "away" });
  }

  /** Pose tout de suite à l'écran ; le serveur confirme, ou refuse et l'élément repart. */
  add(mark: NewMark): boolean {
    const { name, color } = this.state;
    if (!name) return false;
    // Dit avant l'envoi, pour que le commentaire reste à corriger.
    if (mark.kind === "comment" && hasLink(mark.text)) {
      this.notify("link");
      return false;
    }
    if (!this.send({ t: "add", mark })) {
      this.notify("offline");
      return false;
    }
    this.put({ ...mark, name, color, at: new Date().toISOString(), mine: true });
    return true;
  }

  remove(id: string) {
    if (!this.send({ t: "remove", id })) return this.notify("offline");
    this.drop(id);
  }

  private set(patch: Partial<PlayRoomState>) {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener();
  }

  private put(mark: Mark) {
    const { marks } = this.state;
    const at = marks.findIndex((m) => m.id === mark.id);
    this.set({ marks: at < 0 ? [...marks, mark].slice(-LIMITS.marks) : marks.with(at, mark) });
  }

  private drop(id: string) {
    this.set({ marks: this.state.marks.filter((m) => m.id !== id) });
  }

  private notify(why: Refusal | "offline") {
    clearTimeout(this.noticeTimer);
    this.set({ notice: { id: Date.now(), why } });
    this.noticeTimer = setTimeout(() => this.set({ notice: null }), NOTICE_MS);
  }

  private restore() {
    if (this.secret) return;
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") as {
        name?: string;
        color?: string;
        secret?: string;
      };
      this.secret = saved.secret ?? "";
      const name = cleanText(saved.name, LIMITS.name);
      if (name) this.set({ name });
      if (isVisitorColor(saved.color)) this.set({ color: saved.color });
    } catch {
      // Stockage bloqué ou illisible : une visite sans mémoire.
    }
    if (!this.secret) {
      // Première visite : une couleur au hasard, à changer d'un clic.
      this.set({ color: COLOR_IDS[Math.floor(Math.random() * COLOR_IDS.length)] });
      this.secret = crypto.randomUUID();
      this.remember();
    }
  }

  private remember() {
    try {
      const { name, color } = this.state;
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ name: name ?? undefined, color, secret: this.secret }));
    } catch {
      // Navigation privée stricte : le pseudo ne sera pas retenu.
    }
  }

  // ── Connexion ─────────────────────────────────────────────────────────────

  /** Ouvre ou ferme la connexion selon que /play est vraiment regardé. */
  private sync = () => {
    clearTimeout(this.retryTimer);
    if (this.active && document.visibilityState === "visible") {
      if (!this.socket) this.connect();
    } else {
      this.disconnect();
    }
  };

  private connect() {
    const socket = new WebSocket(roomUrl());
    this.socket = socket;
    socket.onopen = () => socket.send(JSON.stringify({ t: "hello", secret: this.secret } satisfies ClientMessage));
    socket.onmessage = (e) => {
      if (socket === this.socket) this.receive(JSON.parse(String(e.data)) as ServerMessage);
    };
    socket.onclose = () => {
      if (socket !== this.socket) return;
      this.disconnect();
      // Vercel coupe toutes les cinq minutes : la première reprise est rapide, les suivantes s'espacent.
      const wait = Math.min(RETRY_MS.max, RETRY_MS.first * 2 ** this.retry++);
      this.retryTimer = setTimeout(this.sync, wait * (0.75 + Math.random() * 0.5));
    };
  }

  private disconnect() {
    const { socket } = this;
    if (!socket) return;
    this.socket = null;
    this.ready = false;
    this.away = true;
    socket.close();
    if (this.state.peers.length) this.set({ peers: [] });
  }

  private send(msg: ClientMessage): boolean {
    if (!this.ready || this.socket?.readyState !== WebSocket.OPEN) return false;
    this.socket.send(JSON.stringify(msg));
    return true;
  }

  private receive(msg: ServerMessage) {
    const { peers, name, color } = this.state;
    switch (msg.t) {
      case "welcome":
        this.ready = true;
        this.retry = 0;
        this.set({ marks: msg.marks, peers: msg.peers });
        if (name) this.send({ t: "join", name, color });
        return;
      case "peer":
        this.set({ peers: [...peers.filter((p) => p.id !== msg.peer.id), msg.peer] });
        return;
      case "gone":
        this.set({ peers: peers.filter((p) => p.id !== msg.id) });
        return;
      case "cursor":
        for (const listener of this.cursors) listener(msg.id, { x: msg.x, y: msg.y });
        return;
      case "away":
        for (const listener of this.cursors) listener(msg.id, null);
        return;
      case "mark":
        this.put(msg.mark);
        return;
      case "unmark":
        this.drop(msg.id);
        return;
      case "refused":
        if (msg.id) this.drop(msg.id);
        else this.leave();
        this.notify(msg.why);
    }
  }
}

export const playRoom = new PlayRoom();
