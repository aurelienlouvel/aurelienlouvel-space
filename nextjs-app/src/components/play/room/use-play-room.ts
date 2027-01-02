import { useSyncExternalStore } from "react";
import { playRoom } from "./play-room";

export function usePlayRoom() {
  return useSyncExternalStore(playRoom.subscribe, playRoom.getState, playRoom.getServerState);
}
