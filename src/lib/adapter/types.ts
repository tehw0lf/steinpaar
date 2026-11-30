import type { Command, EngineErrorCode, GameState } from "../engine/types.ts";
import type { GameMode } from "../progression/catalog.ts";
import type { Profile, Reward } from "../progression/profile.ts";
import type { Backup } from "../storage/schema.ts";
import type { Notice } from "../storage/store.ts";

/** Alles, was die Oberfläche anzeigt. */
export interface Snapshot {
  game: GameState | null;
  mode: GameMode | null;
  /** Belohnung der laufenden Partie, sobald ihr Sieg verbucht ist */
  reward: Reward | null;
  /** die laufende Partie ist der gewertete Versuch eines Tagesbretts */
  ranked: boolean;
  profile: Profile;
  backup: Backup | null;
  notice: Notice | null;
}

/** Die UI kennt nur dieses Interface, nicht die Engine dahinter. */
export interface GameAdapter {
  onError?: (code: EngineErrorCode) => void;
  subscribe(cb: (snapshot: Snapshot) => void): () => void;
  /** Ersetzt eine laufende Partie. Gesperrte Level werden nicht gestartet. */
  newGame(mode: GameMode, seed: number): void;
  /** derselbe Deal noch einmal, höchstens zwei Sterne */
  retry(): void;
  dispatch(command: Command): void;
  /** Inhalt der Sicherungsdatei und der Stand, den sie enthält */
  exportProgress(): { text: string; backup: Backup };
  /** erst aufrufen, wenn die Datei das Gerät wirklich verlassen hat */
  markBackedUp(backup: Backup): void;
  /** Ersetzt den Fortschritt und verwirft die Partie; `false`, wenn nicht geschrieben werden darf. */
  importProgress(profile: Profile): boolean;
  /** Stand neu lesen, z. B. nach Änderungen in einem zweiten Tab */
  reload(): void;
  /** hält die Uhr an, z. B. wenn das Brett nicht sichtbar ist */
  pause(): void;
  resume(): void;
  /** gespielte Millisekunden */
  elapsed(): number;
}
