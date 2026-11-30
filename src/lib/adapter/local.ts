/**
 * Engine im Browser mit Uhr, Autosave und Fortschritt. Dank Determinismus
 * reichen die Startwerte und die Aktionsliste, um eine Partie wiederherzustellen.
 */
import { createGame, reduce } from "../engine/engine.ts";
import { GENERATOR_VERSION } from "../engine/generator.ts";
import { timeLeft } from "../engine/status.ts";
import { EngineError, type Action, type Command, type EngineErrorCode, type GameState } from "../engine/types.ts";
import { campaignLevel, rulesFor, type GameMode } from "../progression/catalog.ts";
import { newlyUnlocked } from "../progression/cosmetics.ts";
import { dailyDeal, isCountable, solveDaily } from "../progression/daily.ts";
import { isModeOpen } from "../progression/modes.ts";
import { applyWin, type Profile } from "../progression/profile.ts";
import { bestTime, TIME_ATTACK_CLOCK } from "../progression/timeAttack.ts";
import { score, stars } from "../progression/scoring.ts";
import type { Backup, SaveData, SavedGame } from "../storage/schema.ts";
import { browserStorage, load, write, type Notice, type Storage } from "../storage/store.ts";
import { createExport } from "../storage/transfer.ts";
import type { GameAdapter, Snapshot } from "./types.ts";

const isOver = (state: GameState) => state.status === "won" || state.status === "lost";

/** Anfang einer Partie; die Regeln des Modus gelten auch beim Nachspielen. */
const deal = (game: SavedGame) =>
  createGame({ ...game, endlessUndo: game.mode.type === "zen" });

/** Spielt eine gespeicherte Partie nach; `null`, wenn sie nicht mehr passt. */
function replay(game: SavedGame): GameState | null {
  if (game.generator !== GENERATOR_VERSION) return null;
  try {
    return game.actions.reduce(reduce, deal(game));
  } catch {
    return null;
  }
}

/** Wecker für das Ende des Countdowns; in Tests ersetzbar */
export interface Timers {
  set: (callback: () => void, ms: number) => unknown;
  clear: (handle: unknown) => void;
}

const browserTimers: Timers = {
  set: (callback, ms) => setTimeout(callback, ms),
  clear: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

export class LocalAdapter implements GameAdapter {
  onError?: (code: EngineErrorCode) => void;

  private data!: SaveData;
  private state: GameState | null = null;
  private notice: Notice | null = null;
  private writable = true;
  private listeners = new Set<(snapshot: Snapshot) => void>();
  private storage: Storage | null;
  private clock: () => number;
  /** Kalenderzeit, für das Alter der letzten Sicherung */
  private date: () => number;
  /** Uhrzeit, seit der die Spielzeit läuft; `null`, solange sie steht */
  private since: number | null = null;
  private paused = false;
  private timers: Timers;
  private alarm: unknown;

  constructor(
    storage: Storage | null = browserStorage(),
    clock: () => number = () => performance.now(),
    date: () => number = () => Date.now(),
    timers: Timers = browserTimers,
  ) {
    this.timers = timers;
    this.storage = storage;
    this.clock = clock;
    this.date = date;
    this.read();
  }

  subscribe(cb: (snapshot: Snapshot) => void): () => void {
    this.listeners.add(cb);
    cb(this.snapshot());
    return () => this.listeners.delete(cb);
  }

  reload(): void {
    this.read();
    this.emit();
  }

  exportProgress(): { text: string; backup: Backup } {
    const backup = { at: this.date(), xp: this.data.profile.xp };
    return { text: createExport(this.data.profile, backup.at), backup };
  }

  markBackedUp(backup: Backup): void {
    this.data.backup = backup;
    // Ereignisse der letzten Aktion nicht erneut melden (Schauer, Lupe)
    if (this.state) this.state = { ...this.state, events: [] };
    this.publish();
  }

  importProgress(profile: Profile): boolean {
    if (!this.writable) return false;
    // Die Partie gehört zum alten Inventar und kann nicht mitkommen.
    this.data = {
      ...this.data,
      profile,
      game: null,
      backup: { at: this.date(), xp: profile.xp },
    };
    this.state = null;
    this.since = null;
    this.disarm();
    this.notice = null;
    this.publish();
    return true;
  }

  newGame(mode: GameMode, seed: number): void {
    const rules = rulesFor(mode);
    if (!rules || !isModeOpen(this.data.profile, mode)) return;
    const { layoutId, difficulty, budget } = rules;
    this.start({
      mode,
      // die Verteilung des Tagesbretts steht mit dem Datum fest
      seed: mode.type === "daily" ? dailyDeal(mode.date).seed : seed,
      layoutId,
      difficulty,
      budget: { ...budget },
      retry: false,
      clock: mode.type === "timeAttack" ? { ...TIME_ATTACK_CLOCK } : undefined,
    });
  }

  retry(): void {
    const game = this.data.game;
    if (game) this.start({ ...game, retry: true });
  }

  dispatch(command: Command): void {
    const game = this.data.game;
    if (!this.state || !game) return;
    const at = Math.round(this.elapsed());
    // Kommt ein Zug nach Ablauf der Zeit an, zählt das Ende.
    const left = timeLeft(this.state, at);
    const expired = left !== null && left <= 0 && this.state.status !== "lost";
    const action: Action = expired ? { type: "timeUp", at } : { ...command, at };
    const next = this.attempt(() => reduce(this.state!, action));
    if (!next) return;
    this.state = next;
    // Mit dem ersten Zug ist der gewertete Versuch des Tages begonnen.
    const { daily } = this.data.profile;
    if (game.actions.length === 0 && game.mode.type === "daily" && isCountable(daily, game.mode.date)) {
      game.ranked = true;
      this.data.profile = { ...this.data.profile, daily: { ...daily, attempted: game.mode.date } };
    }
    game.actions.push(action);
    game.elapsed = action.at;
    // Ein genommener Bonus verlässt im selben Schreibvorgang das Inventar.
    if (action.type === "bonus") {
      const inventory = this.data.profile.inventory;
      this.data.profile = {
        ...this.data.profile,
        inventory: { ...inventory, [action.help]: Math.max(0, inventory[action.help] - 1) },
      };
    }
    this.record();
    this.since = null;
    this.run();
    this.publish();
  }

  elapsed(): number {
    const game = this.data.game;
    if (!game) return 0;
    const running = this.since === null ? 0 : this.clock() - this.since;
    return game.elapsed + running;
  }

  pause(): void {
    this.paused = true;
    this.disarm();
    const game = this.data.game;
    if (this.since === null || !game) return;
    game.elapsed = Math.round(this.elapsed());
    this.since = null;
    this.persist();
  }

  resume(): void {
    this.paused = false;
    this.run();
  }

  private read(): void {
    const { data, notice, writable } = load(this.storage);
    this.data = data;
    this.notice = notice;
    this.writable = writable;
    this.since = null;
    const state = data.game ? replay(data.game) : null;
    if (data.game && !state) data.game = null;
    this.state = state && { ...state, events: [] };
    if (state && isOver(state)) data.game!.elapsed = state.elapsed;
    if (this.record()) this.persist();
    this.run();
  }

  /** Verbucht einen Sieg (Kampagne, Tagesbrett, Zeitangriff) genau einmal. */
  private record(): boolean {
    const game = this.data.game;
    if (!game || this.state?.status !== "won") return false;
    if (game.mode.type === "daily") {
      const { daily } = this.data.profile;
      const solved = game.ranked ? solveDaily(daily, game.mode.date) : daily;
      this.data.profile = { ...this.data.profile, daily: solved };
      return solved !== daily;
    }
    if (game.mode.type === "timeAttack") {
      // Wer die Verteilung schon kennt, setzt damit keine Bestzeit.
      if (game.retry) return false;
      const { timeAttack } = this.data.profile;
      const left = timeLeft(this.state, this.state.elapsed)!;
      const bests = bestTime(timeAttack, game.mode.layoutId, left);
      this.data.profile = { ...this.data.profile, timeAttack: bests };
      return bests !== timeAttack;
    }
    if (game.reward || game.mode.type !== "campaign") return false;
    const level = campaignLevel(game.mode.id)!;
    const earned = stars(this.state, level);
    if (earned === 0) return false;
    const result = applyWin(this.data.profile, level, earned, score(this.state, level));
    const unlocked = newlyUnlocked(this.data.profile, result.profile);
    this.data.profile = result.profile;
    game.reward = unlocked.length ? { ...result.reward, unlocked } : result.reward;
    // Ab dem ersten Sieg gibt es etwas, das noch nicht gesichert ist.
    this.data.backup ??= { at: this.date(), xp: 0 };
    return true;
  }

  /** Lässt die Uhr laufen, sofern es etwas zu messen gibt. */
  private run(): void {
    if (!this.paused && this.since === null && this.state && !isOver(this.state)) {
      this.since = this.clock();
    }
    this.arm();
  }

  /** Stellt den Wecker auf das Ende des Countdowns, solange die Uhr läuft. */
  private arm(): void {
    this.disarm();
    if (this.since === null || !this.state || isOver(this.state)) return;
    const left = timeLeft(this.state, this.elapsed());
    if (left === null) return;
    this.alarm = this.timers.set(() => this.ring(), Math.max(0, Math.ceil(left)));
  }

  private disarm(): void {
    if (this.alarm !== undefined) this.timers.clear(this.alarm);
    this.alarm = undefined;
  }

  /** Wecker können zu früh klingeln; dann wird neu gestellt. */
  private ring(): void {
    this.alarm = undefined;
    if (this.since === null || !this.state || isOver(this.state)) return;
    const left = timeLeft(this.state, Math.round(this.elapsed()));
    if (left !== null && left <= 0) this.dispatch({ type: "timeUp" });
    else this.arm();
  }

  private start(
    options: Pick<
      SavedGame,
      "mode" | "seed" | "layoutId" | "difficulty" | "budget" | "retry" | "clock"
    >,
  ): void {
    const { mode, seed, layoutId, difficulty, budget, retry, clock } = options;
    const reserve = { ...this.data.profile.inventory };
    // Verdiente Boni gibt es nur in der Kampagne.
    if (mode.type !== "campaign") reserve.hint = reserve.undo = reserve.peek = 0;
    const game: SavedGame = {
      generator: GENERATOR_VERSION,
      mode,
      layoutId,
      seed,
      difficulty,
      budget,
      reserve,
      retry,
      ...(clock && { clock }),
      elapsed: 0,
      actions: [],
      reward: null,
    };
    const state = this.attempt(() => deal(game));
    if (!state) return;
    this.data.game = game;
    this.state = state;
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

  private snapshot(): Snapshot {
    return {
      game: this.state,
      mode: this.data.game?.mode ?? null,
      reward: this.data.game?.reward ?? null,
      ranked: this.data.game?.ranked === true,
      profile: this.data.profile,
      backup: this.data.backup,
      notice: this.notice,
    };
  }

  private publish(): void {
    this.persist();
    this.emit();
  }

  private emit(): void {
    const snapshot = this.snapshot();
    for (const cb of this.listeners) cb(snapshot);
  }

  private persist(): void {
    if (this.writable) write(this.storage, this.data);
  }
}
