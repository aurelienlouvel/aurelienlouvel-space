import { createClient } from "next-sanity";
import { apiVersion, dataset, projectId } from "@/sanity/env";
import { LIMITS } from "./protocol.ts";
import type { MarkStore, StoredMark } from "./room.ts";

/**
 * Les stickers et commentaires de /play dans Sanity (documents `playMark`), pour que oré puisse les
 * supprimer dans le Studio. Leur id contient un point : Sanity ne les donne alors qu'avec un token,
 * jamais par l'API publique. `space` sépare la production des previews et du staging.
 */
export function sanityStore(token: string, space: "production" | "preview"): MarkStore {
  const client = createClient({ projectId, dataset, apiVersion, token, useCdn: false });
  const docId = (id: string) => `playMark.${id}`;
  return {
    async list() {
      const newest = await client.fetch<StoredMark[]>(
        `*[_type == "playMark" && space == $space] | order(at desc)[0...$max]{
          "id": string::split(_id, "playMark.")[1], kind, name, "color": coalesce(color, "blue"), x, y, at, owner,
          kind == "sticker" => { sticker, rot },
          kind == "comment" => { text }
        }`,
        { space, max: LIMITS.marks },
        { cache: "no-store" },
      );
      return newest.reverse();
    },
    async add({ id, ...mark }) {
      await client.create<Record<string, unknown>>({ _id: docId(id), _type: "playMark", space, ...mark });
    },
    async remove(id) {
      await client.delete(docId(id));
    },
  };
}
