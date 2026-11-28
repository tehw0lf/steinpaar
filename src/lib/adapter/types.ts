import type { NewGame } from "../engine/engine.ts";
import type { EngineErrorCode, GameState } from "../engine/types.ts";

/** Die UI kennt nur dieses Interface, nicht die Engine dahinter. */
export interface GameAdapter {
  onError?: (code: EngineErrorCode) => void;
  subscribe(cb: (state: GameState) => void): () => void;
  newGame(options: NewGame): void;
  tap(tile: number): void;
}
