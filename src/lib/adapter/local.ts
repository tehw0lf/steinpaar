/**
 * Engine im Browser mit Autosave. Dank Determinismus reichen Seed und die
 * Liste der angetippten Steine, um eine Partie exakt wiederherzustellen.
 */
import { createGame, reduce, type NewGame } from "../engine/engine.ts";
import { GENERATOR_VERSION } from "../engine/generator.ts";
import { EngineError, type EngineErrorCode, type GameState } from "../engine/types.ts";
import type { GameAdapter } from "./types.ts";

export const SAVE_KEY = "steinpaar-game";

interface SavedGame extends NewGame {
  generator: number;
  taps: number[];
}

export type Storage = Pick<globalThis.Storage, "getItem" | "setItem" | "removeItem">;

/** `localStorage` kann schon beim Zugriff werfen (z. B. gesperrte Websitedaten). */
function browserStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function restore(raw: string): { save: SavedGame; state: GameState } | null {
  try {
    const save = JSON.parse(raw) as SavedGame;
    if (save.generator !== GENERATOR_VERSION || !Array.isArray(save.taps)) return null;
    const state = save.taps.reduce((s, tile) => reduce(s, { type: "tap", tile }), createGame(save));
    return { save, state };
  } catch {
    return null;
  }
}

export class LocalAdapter implements GameAdapter {
  onError?: (code: EngineErrorCode) => void;

  private state: GameState | null = null;
  private save: SavedGame | null = null;
  private listeners = new Set<(state: GameState) => void>();
  private storage: Storage | null;

  constructor(storage: Storage | null = browserStorage()) {
    this.storage = storage;
    let raw: string | null = null;
    try {
      raw = storage?.getItem(SAVE_KEY) ?? null;
    } catch {
      /* ohne Speicher gilt die Partie nur für diese Sitzung */
    }
    const restored = raw === null ? null : restore(raw);
    if (restored) {
      this.save = restored.save;
      this.state = { ...restored.state, events: [] };
    }
  }

  get hasGame(): boolean {
    return this.state !== null;
  }

  subscribe(cb: (state: GameState) => void): () => void {
    this.listeners.add(cb);
    if (this.state) cb(this.state);
    return () => this.listeners.delete(cb);
  }

  newGame({ layoutId, seed, difficulty }: NewGame): void {
    this.run(() => {
      const state = createGame({ layoutId, seed, difficulty });
      this.save = { layoutId, seed, difficulty, generator: GENERATOR_VERSION, taps: [] };
      return state;
    });
  }

  tap(tile: number): void {
    this.run(() => {
      if (!this.state) return null;
      const state = reduce(this.state, { type: "tap", tile });
      this.save?.taps.push(tile);
      return state;
    });
  }

  private run(step: () => GameState | null): void {
    try {
      const state = step();
      if (!state) return;
      this.state = state;
      this.persist();
      for (const cb of this.listeners) cb(state);
    } catch (error) {
      if (!(error instanceof EngineError)) throw error;
      this.onError?.(error.code);
    }
  }

  private persist(): void {
    try {
      this.storage?.setItem(SAVE_KEY, JSON.stringify(this.save));
    } catch {
      /* Speicher voll oder gesperrt */
    }
  }
}
