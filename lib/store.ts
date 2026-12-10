import { create } from "zustand";

export type Interactable = {
  id: string;
  title: string;
  /** "resume" opens the whole resume, otherwise a content ref like "projects:velora". */
  ref: string;
  x: number;
  z: number;
};

type GameState = {
  started: boolean;
  nearby: Interactable | null;
  openRef: string | null;
  /** Throttled copy of the player's position, for HUD and streaming. */
  player: { x: number; z: number; yaw: number; heading: number };
  chunk: [number, number];
  visited: string[];
  start: () => void;
  setNearby: (i: Interactable | null) => void;
  open: (ref: string | null) => void;
  setPlayer: (p: GameState["player"]) => void;
  setChunk: (c: [number, number]) => void;
  visit: (id: string) => void;
};

export const useGame = create<GameState>((set) => ({
  started: false,
  nearby: null,
  openRef: null,
  player: { x: 0, z: 10, yaw: 0, heading: 0 },
  chunk: [0, 0],
  visited: [],
  start: () => set({ started: true }),
  setNearby: (nearby) => set({ nearby }),
  open: (openRef) => set({ openRef }),
  setPlayer: (player) => set({ player }),
  setChunk: (chunk) => set({ chunk }),
  visit: (id) => set((s) => (s.visited.includes(id) ? s : { visited: [...s.visited, id] })),
}));
