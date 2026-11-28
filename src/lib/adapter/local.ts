/**
 * Engine im Browser mit Uhr und Autosave. Dank Determinismus reichen die
 * Startwerte und die Aktionsliste, um eine Partie exakt wiederherzustellen.
 */
import { createGame, reduce } from "../engine/engine.ts";
import { GENERATOR_VERSION } from "../engine/generator.ts";
import {
  EngineError,
  HELPS,
  type Action,
  type Budget,
  type Command,
  type EngineErrorCode,
  type GameState,
} from "../engine/types.ts";
import { LEVEL_IDS, LEVELS, type LevelId } from "../progression/levels.ts";
import type { GameAdapter, GameOptions } from "./types.ts";

export const SAVE_KEY = "steinpaar-game";

interface SavedGame extends GameOptions {
  version: 2;
  generator: number;
  /** Startwerte werden mitgespeichert: spätere Änderungen an den Stufen brechen nichts */
  difficulty: number;
  budget: Budget;
  retry: boolean;
  elapsed: number;
  actions: Action[];
}

/** Format von Version 0.1: nur angetippte Steine, ohne Stufe und Zeit. */
interface SavedGameV1 {
  layoutId: string;
  seed: number;
  difficulty: number;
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

const isOver = (state: GameState) => state.status === "won" || state.status === "lost";

const isCount = (value: unknown) => Number.isInteger(value) && (value as number) >= 0;

function restoreV1(save: SavedGameV1): { save: SavedGame; state: GameState } {
  const { layoutId, seed, difficulty, generator, taps } = save;
  const budget = { ...LEVELS.medium.budget };
  const next: SavedGame = {
    version: 2,
    generator,
    level: "medium",
    layoutId,
    seed,
    difficulty,
    budget,
    retry: false,
    elapsed: 0,
    actions: [],
  };
  let state = createGame(next);
  for (const tile of taps) {
    // Version 0.1 ließ in der Sackgasse weitertippen; ab hier zählt das Ende.
    if (state.status !== "playing") break;
    const action: Action = { type: "tap", tile, at: 0 };
    state = reduce(state, action);
    next.actions.push(action);
  }
  return { save: next, state };
}

function restore(raw: string): { save: SavedGame; state: GameState } | null {
  try {
    const data = JSON.parse(raw) as SavedGame | SavedGameV1;
    if (data.generator !== GENERATOR_VERSION) return null;
    if (!("version" in data)) return Array.isArray(data.taps) ? restoreV1(data) : null;
    const valid =
      data.version === 2 &&
      LEVEL_IDS.includes(data.level) &&
      HELPS.every((help) => isCount(data.budget?.[help])) &&
      isCount(data.elapsed) &&
      Array.isArray(data.actions);
    if (!valid) return null;
    const state = data.actions.reduce(reduce, createGame(data));
    return { save: data, state };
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
  private clock: () => number;
  /** Uhrzeit, seit der die Spielzeit läuft; `null`, solange sie steht */
  private since: number | null = null;
  private paused = false;

  constructor(
    storage: Storage | null = browserStorage(),
    clock: () => number = () => performance.now(),
  ) {
    this.storage = storage;
    this.clock = clock;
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
      if (isOver(this.state)) this.save.elapsed = this.state.elapsed;
      this.run();
    }
  }

  get level(): LevelId | null {
    return this.save?.level ?? null;
  }

  subscribe(cb: (state: GameState) => void): () => void {
    this.listeners.add(cb);
    if (this.state) cb(this.state);
    return () => this.listeners.delete(cb);
  }

  newGame({ layoutId, seed, level }: GameOptions): void {
    const { difficulty, budget } = LEVELS[level];
    this.start({ layoutId, seed, level, difficulty, budget: { ...budget }, retry: false });
  }

  retry(): void {
    if (this.save) this.start({ ...this.save, retry: true });
  }

  dispatch(command: Command): void {
    if (!this.state || !this.save) return;
    const action: Action = { ...command, at: Math.round(this.elapsed()) };
    const next = this.attempt(() => reduce(this.state!, action));
    if (!next) return;
    this.state = next;
    this.save.actions.push(action);
    this.save.elapsed = action.at;
    this.since = null;
    this.run();
    this.publish();
  }

  elapsed(): number {
    if (!this.save) return 0;
    const running = this.since === null ? 0 : this.clock() - this.since;
    return this.save.elapsed + running;
  }

  pause(): void {
    this.paused = true;
    if (this.since === null || !this.save) return;
    this.save.elapsed = Math.round(this.elapsed());
    this.since = null;
    this.persist();
  }

  resume(): void {
    this.paused = false;
    this.run();
  }

  /** Lässt die Uhr laufen, sofern es etwas zu messen gibt. */
  private run(): void {
    if (this.paused || this.since !== null || !this.state || isOver(this.state)) return;
    this.since = this.clock();
  }

  private start(options: Omit<SavedGame, "version" | "generator" | "elapsed" | "actions">): void {
    const state = this.attempt(() => createGame(options));
    if (!state) return;
    const { layoutId, seed, level, difficulty, budget, retry } = options;
    this.state = state;
    this.save = {
      version: 2,
      generator: GENERATOR_VERSION,
      layoutId,
      seed,
      level,
      difficulty,
      budget,
      retry,
      elapsed: 0,
      actions: [],
    };
    this.since = null;
    this.run();
    this.publish();
  }

  private attempt<T>(step: () => T): T | null {
    try {
      return step();
    } catch (error) {
      if (!(error instanceof EngineError)) throw error;
      this.onError?.(error.code);
      return null;
    }
  }

  private publish(): void {
    this.persist();
    for (const cb of this.listeners) cb(this.state!);
  }

  private persist(): void {
    try {
      this.storage?.setItem(SAVE_KEY, JSON.stringify(this.save));
    } catch {
      /* Speicher voll oder gesperrt */
    }
  }
}
