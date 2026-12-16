
import { create } from "zustand";
import type { Algorithm, Cell } from "./ai";
import { createMission } from "./simulation.ts";
import type { Mission } from "./simulation.ts";

export type { Zombie } from "./simulation.ts";

type State = Mission & {
  runId: number;
  screen: string;
  algorithm: Algorithm;
  playerPath: Cell[];
  difficulty: string;
  count: number;
  showPaths: boolean;
  consent: boolean;
  playing: boolean;
  locked: boolean;
  sound: boolean;
  masterVolume: number;
  musicVolume: number;
  sensitivity: number;
  aiStatus: string;
  fps: number;
  set: (values: Partial<State>) => void;
  start: () => void;
};

export const useGame = create<State>((set) => ({
  ...createMission(),
  runId: 0,
  screen: "menu",
  algorithm: "astar",
  playerPath: [],
  difficulty: "Normal",
  count: 3,
  showPaths: false,
  consent: false,
  playing: false,
  locked: false,
  sound: true,
  masterVolume: 0.7,
  musicVolume: 0.22,
  sensitivity: 1,
  aiStatus: "Loading Python…",
  fps: 0,
  set,
  start: () =>
    set((previous) => ({
      ...createMission(previous.count),
      runId: previous.runId + 1,
      screen: "game",
      playerPath: [],
      playing: false,
      locked: false,
      aiStatus: "Loading Python…",
    })),
}));
