import type { Dragon, EngineErrorCode, Face, Suit, Wind } from "./engine/types.ts";

export const LANGS = ["de", "en"] as const;
export type Lang = (typeof LANGS)[number];

export interface Texts {
  newGame: string;
  lightTheme: string;
  darkTheme: string;
  switchLanguage: string;
  tilesLeft: (n: number) => string;
  board: string;
  blocked: string;
  wonTitle: string;
  wonText: (mistakes: number) => string;
  suits: Record<Suit, string>;
  winds: Record<Wind, string>;
  dragons: Record<Dragon, string>;
  flower: string;
  season: string;
  errors: Record<EngineErrorCode, string>;
}

export const TRANSLATIONS: Record<Lang, Texts> = {
  de: {
    newGame: "Neues Spiel",
    lightTheme: "Helles Design",
    darkTheme: "Dunkles Design",
    switchLanguage: "Switch to English",
    tilesLeft: (n) => `${n} Steine`,
    board: "Spielfeld",
    blocked: "blockiert",
    wonTitle: "Abgeräumt!",
    wonText: (n) => (n === 0 ? "Ohne einen Fehlgriff." : `Fehlgriffe: ${n}`),
    suits: { dots: "Kreise", bamboo: "Bambus", characters: "Zahlen" },
    winds: { north: "Nordwind", east: "Ostwind", south: "Südwind", west: "Westwind" },
    dragons: { red: "Roter Drache", green: "Grüner Drache", white: "Weißer Drache" },
    flower: "Blume",
    season: "Jahreszeit",
    errors: {
      invalidLayout: "Dieses Layout gibt es nicht.",
      noDeal: "Es ließ sich kein Spiel erzeugen.",
      unknownTile: "Diesen Stein gibt es nicht.",
      tileRemoved: "Der Stein ist schon abgeräumt.",
      gameOver: "Das Spiel ist vorbei.",
    },
  },
  en: {
    newGame: "New game",
    lightTheme: "Light theme",
    darkTheme: "Dark theme",
    switchLanguage: "Auf Deutsch wechseln",
    tilesLeft: (n) => `${n} tiles`,
    board: "Board",
    blocked: "blocked",
    wonTitle: "Cleared!",
    wonText: (n) => (n === 0 ? "Without a single slip." : `Slips: ${n}`),
    suits: { dots: "Dots", bamboo: "Bamboo", characters: "Numbers" },
    winds: { north: "North wind", east: "East wind", south: "South wind", west: "West wind" },
    dragons: { red: "Red dragon", green: "Green dragon", white: "White dragon" },
    flower: "Flower",
    season: "Season",
    errors: {
      invalidLayout: "This layout does not exist.",
      noDeal: "No game could be generated.",
      unknownTile: "This tile does not exist.",
      tileRemoved: "That tile is already gone.",
      gameOver: "The game is over.",
    },
  },
};

export function faceName(t: Texts, face: Face): string {
  const [kind, value] = face.split("-");
  switch (kind) {
    case "wind":
      return t.winds[value as Wind];
    case "dragon":
      return t.dragons[value as Dragon];
    case "flower":
      return `${t.flower} ${value}`;
    case "season":
      return `${t.season} ${value}`;
    default:
      return `${t.suits[kind as Suit]} ${value}`;
  }
}
