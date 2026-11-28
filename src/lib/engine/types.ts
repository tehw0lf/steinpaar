/** Position eines Steins in halben Steinbreiten/-höhen; jeder Stein belegt 2×2 Einheiten. */
export interface Pos {
  x: number;
  y: number;
  z: number;
}

export interface Layout {
  id: string;
  positions: readonly Pos[];
}

export const SUITS = ["dots", "bamboo", "characters"] as const;
export const RANKS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;
export const WINDS = ["north", "east", "south", "west"] as const;
export const DRAGONS = ["red", "green", "white"] as const;
export const BONUS_NUMBERS = [1, 2, 3, 4] as const;

export type Suit = (typeof SUITS)[number];
export type Rank = (typeof RANKS)[number];
export type Wind = (typeof WINDS)[number];
export type Dragon = (typeof DRAGONS)[number];
export type BonusNumber = (typeof BONUS_NUMBERS)[number];

export type Face =
  | `${Suit}-${Rank}`
  | `wind-${Wind}`
  | `dragon-${Dragon}`
  | `flower-${BonusNumber}`
  | `season-${BonusNumber}`;

export type GameEvent =
  | { type: "selected"; tile: number }
  | { type: "deselected"; tile: number }
  | { type: "matched"; tiles: [number, number] }
  | { type: "mismatch"; tiles: [number, number] }
  | { type: "blocked"; tile: number }
  | { type: "won" };

export type GameStatus = "playing" | "won";

export interface GameState {
  layoutId: string;
  seed: number;
  /** 0 (leicht) bis 1 (viele Fallen) */
  difficulty: number;
  /** Index = Index der Position im Layout */
  faces: Face[];
  removed: boolean[];
  selected: number | null;
  /** abgeräumte Paare in Spielreihenfolge */
  history: [number, number][];
  /** zwei freie, aber nicht passende Steine gewählt */
  mismatches: number;
  /** blockierten Stein angetippt */
  blockedTaps: number;
  status: GameStatus;
  /** Ereignisse der letzten Aktion */
  events: GameEvent[];
}

export type Action = { type: "tap"; tile: number };

export const ENGINE_ERROR_CODES = [
  "invalidLayout",
  "noDeal",
  "unknownTile",
  "tileRemoved",
  "gameOver",
] as const;

export type EngineErrorCode = (typeof ENGINE_ERROR_CODES)[number];

/** Die Engine ist sprachfrei: stabiler Code für die UI, englische Meldung fürs Log. */
export class EngineError extends Error {
  readonly code: EngineErrorCode;

  constructor(code: EngineErrorCode, message: string) {
    super(message);
    this.name = "EngineError";
    this.code = code;
  }
}
