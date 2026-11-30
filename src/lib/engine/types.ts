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

/** Begrenzte Hilfen; das Budget gilt pro Spiel. */
export const HELPS = ["hint", "undo", "peek", "shuffle"] as const;
export type Help = (typeof HELPS)[number];
export type Budget = Record<Help, number>;

export const noHelps = (): Budget => ({ hint: 0, undo: 0, peek: 0, shuffle: 0 });

export type GameEvent =
  | { type: "selected"; tile: number }
  | { type: "deselected"; tile: number }
  | { type: "matched"; tiles: [number, number] }
  | { type: "mismatch"; tiles: [number, number] }
  | { type: "blocked"; tile: number }
  | { type: "hint"; tiles: [number, number] }
  | { type: "undone"; tiles: [number, number] }
  /** `below` von oben nach unten */
  | { type: "peek"; tile: number; below: number[] }
  | { type: "shuffled" }
  | { type: "bonus"; help: Help }
  | { type: "stuck" }
  | { type: "won" }
  | { type: "lost" };

/** `stuck`: kein freies Paar, aber Rückgängig oder Mischen kann noch retten. */
export type GameStatus = "playing" | "stuck" | "won" | "lost";

export interface Match {
  tiles: [number, number];
  /** gespielte Millisekunden beim Abräumen */
  at: number;
}

/** Countdown des Zeitangriffs */
export interface Clock {
  startMs: number;
  /** Gutschrift je abgeräumtem Paar; Zurück nimmt sie mit dem Paar zurück */
  perPairMs: number;
  /** Abzug je Fehlgriff */
  slipMs: number;
}

export interface GameState {
  layoutId: string;
  seed: number;
  /** 0 (leicht) bis 1 (viele Fallen) */
  difficulty: number;
  /** zweiter Versuch mit demselben Deal */
  retry: boolean;
  /** Index = Index der Position im Layout */
  faces: Face[];
  removed: boolean[];
  selected: number | null;
  /** per Hinweis markiertes Paar */
  hinted: [number, number] | null;
  /** abgeräumte Paare in Spielreihenfolge */
  history: Match[];
  /** zwei freie, aber nicht passende Steine gewählt */
  mismatches: number;
  /** blockierten Stein angetippt */
  blockedTaps: number;
  /** Zeitlimit; `null` ohne */
  clock: Clock | null;
  /** Zurück kostet kein Budget (Zen) */
  endlessUndo: boolean;
  /** verbleibende und verbrauchte Hilfen */
  budget: Budget;
  used: Budget;
  /** Vorrat verdienter Boni; ins Budget wandert er nur per `bonus` */
  reserve: Budget;
  /** so oft wurde ein Bonus genommen */
  bonuses: number;
  /** gespielte Millisekunden bei der letzten Aktion */
  elapsed: number;
  status: GameStatus;
  /** Ereignisse der letzten Aktion */
  events: GameEvent[];
}

export type Command =
  | { type: "tap"; tile: number }
  | { type: "hint" }
  | { type: "undo" }
  | { type: "peek"; tile: number }
  | { type: "shuffle" }
  | { type: "bonus"; help: Help }
  | { type: "giveUp" }
  /** Die Restzeit ist aufgebraucht; die Engine prüft das selbst nach. */
  | { type: "timeUp" };

/** Die Engine hat keine Uhr: Jede Aktion bringt die gespielte Zeit mit. */
export type Action = Command & { at: number };

export const ENGINE_ERROR_CODES = [
  "invalidLayout",
  "noDeal",
  "invalidAction",
  "unknownTile",
  "tileRemoved",
  "gameOver",
  "gameStuck",
  "noBudget",
  "nothingToUndo",
  "nothingBelow",
  "cannotShuffle",
  "noBonus",
  "timeOver",
  "timeLeft",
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
