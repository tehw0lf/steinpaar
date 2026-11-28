import type { Command, EngineErrorCode, GameState } from "../engine/types.ts";
import type { LevelId } from "../progression/levels.ts";

export interface GameOptions {
  layoutId: string;
  seed: number;
  level: LevelId;
}

/** Die UI kennt nur dieses Interface, nicht die Engine dahinter. */
export interface GameAdapter {
  onError?: (code: EngineErrorCode) => void;
  /** Stufe der laufenden Partie */
  readonly level: LevelId | null;
  subscribe(cb: (state: GameState) => void): () => void;
  newGame(options: GameOptions): void;
  /** derselbe Deal noch einmal, höchstens zwei Sterne */
  retry(): void;
  dispatch(command: Command): void;
  /** hält die Uhr an, z. B. wenn die App nicht sichtbar ist */
  pause(): void;
  resume(): void;
  /** gespielte Millisekunden */
  elapsed(): number;
}
