import type { Dragon, EngineErrorCode, Face, Help, Suit, Wind } from "./engine/types.ts";
import type { LevelId } from "./progression/levels.ts";

export const LANGS = ["de", "en"] as const;
export type Lang = (typeof LANGS)[number];

export interface Texts {
  newDeal: string;
  map: string;
  mapTitle: string;
  freePlay: string;
  resume: string;
  nextLevel: string;
  layouts: Record<string, string>;
  chapterTitle: (n: number, name: string) => string;
  starCount: (n: number, of: number) => string;
  locked: (missing: number) => string;
  levelLabel: (id: string, stars: number, open: boolean) => string;
  playerLevel: (n: number) => string;
  experience: (into: number, needed: number) => string;
  inventory: string;
  xpGained: (n: number) => string;
  levelUp: (n: number) => string;
  bonusGained: (names: string) => string;
  discardTitle: string;
  discardText: string;
  discard: string;
  bonusTitle: (help: string) => string;
  bonusText: string;
  useBonus: string;
  bonusLabel: (name: string, left: number) => string;
  notices: Record<"corrupt" | "newer", string>;
  lightTheme: string;
  darkTheme: string;
  switchLanguage: string;
  festiveDesign: string;
  tilesLeft: (n: number) => string;
  board: string;
  hiddenTile: string;
  chooseLevel: string;
  cancel: string;
  levels: Record<LevelId, string>;
  levelInfo: (helps: number, par: string) => string;
  toolbar: string;
  helps: Record<Help, string>;
  helpLabel: (name: string, left: number) => string;
  peekPrompt: string;
  peekTitle: string;
  time: string;
  stuckTitle: string;
  stuckText: string;
  giveUp: string;
  wonTitle: string;
  lostTitle: string;
  retry: string;
  retryNote: string;
  stars: (n: number) => string;
  points: string;
  helpsUsed: string;
  slips: string;
  suits: Record<Suit, string>;
  winds: Record<Wind, string>;
  dragons: Record<Dragon, string>;
  flower: string;
  season: string;
  errors: Record<EngineErrorCode, string>;
}

export const TRANSLATIONS: Record<Lang, Texts> = {
  de: {
    newDeal: "Neue Verteilung",
    map: "Karte",
    mapTitle: "Kampagne",
    freePlay: "Freies Spiel",
    resume: "Fortsetzen",
    nextLevel: "Nächstes Level",
    layouts: {
      garten: "Garten",
      pagode: "Pagode",
      bruecke: "Brücke",
      terrassen: "Terrassen",
      hof: "Innenhof",
      festung: "Festung",
    },
    chapterTitle: (n, name) => `Kapitel ${n}: ${name}`,
    starCount: (n, of) => `${n} von ${of} Sternen`,
    locked: (missing) => `Gesperrt: noch ${missing} ${missing === 1 ? "Stern" : "Sterne"}`,
    levelLabel: (id, stars, open) =>
      `Level ${id}, ${open ? `${stars} von 3 Sternen` : "gesperrt"}`,
    playerLevel: (n) => `Spielerlevel ${n}`,
    experience: (into, needed) => `${into} / ${needed} XP`,
    inventory: "Bonusvorrat",
    xpGained: (n) => `+${n} XP`,
    levelUp: (n) => `Spielerlevel ${n} erreicht!`,
    bonusGained: (names) => `Bonus erhalten: ${names}`,
    discardTitle: "Partie verwerfen?",
    discardText: "Die laufende Partie geht verloren. Genommene Boni sind verbraucht.",
    discard: "Verwerfen",
    bonusTitle: (help) => `Bonus nutzen: ${help}?`,
    bonusText: "Dann ist in diesem Level höchstens 1 Stern möglich.",
    useBonus: "Bonus nutzen",
    bonusLabel: (name, left) => `${name}, ${left} als Bonus`,
    notices: {
      corrupt: "Der gespeicherte Fortschritt war unlesbar. Er wurde gesichert, du startest neu.",
      newer: "Der Spielstand stammt von einer neueren Version. Bitte die App neu laden; bis dahin wird nichts gespeichert.",
    },
    lightTheme: "Helles Design",
    darkTheme: "Dunkles Design",
    switchLanguage: "Switch to English",
    festiveDesign: "Weihnachtsdesign",
    tilesLeft: (n) => `${n} Steine`,
    board: "Spielfeld",
    hiddenTile: "Verdeckter Stein",
    chooseLevel: "Stufe wählen",
    cancel: "Abbrechen",
    levels: { easy: "Leicht", medium: "Mittel", hard: "Schwer" },
    levelInfo: (helps, par) => `${helps} Hilfen · Zielzeit ${par}`,
    toolbar: "Hilfen",
    helps: { hint: "Hinweis", undo: "Zurück", peek: "Lupe", shuffle: "Mischen" },
    helpLabel: (name, left) => `${name}, noch ${left}`,
    peekPrompt: "Tippe den Stein an, unter den du schauen willst.",
    peekTitle: "Darunter liegt",
    time: "Zeit",
    stuckTitle: "Keine Züge mehr",
    stuckText: "Nimm ein Paar zurück, mische oder gib auf.",
    giveUp: "Aufgeben",
    wonTitle: "Abgeräumt!",
    lostTitle: "Verloren",
    retry: "Nochmal versuchen",
    retryNote: "Wiederholung: höchstens 2 Sterne",
    stars: (n) => `${n} von 3 Sternen`,
    points: "Punkte",
    helpsUsed: "Hilfen",
    slips: "Fehlgriffe",
    suits: { dots: "Kreise", bamboo: "Bambus", characters: "Zahlen" },
    winds: { north: "Nordwind", east: "Ostwind", south: "Südwind", west: "Westwind" },
    dragons: { red: "Roter Drache", green: "Grüner Drache", white: "Weißer Drache" },
    flower: "Blume",
    season: "Jahreszeit",
    errors: {
      invalidLayout: "Dieses Layout gibt es nicht.",
      noDeal: "Es ließ sich kein Spiel erzeugen.",
      invalidAction: "Diese Aktion gibt es nicht.",
      unknownTile: "Diesen Stein gibt es nicht.",
      tileRemoved: "Der Stein ist schon abgeräumt.",
      gameOver: "Das Spiel ist vorbei.",
      gameStuck: "Es gibt keinen Zug mehr.",
      noBudget: "Diese Hilfe ist aufgebraucht.",
      nothingToUndo: "Es gibt noch nichts zurückzunehmen.",
      nothingBelow: "Unter diesem Stein liegt nichts.",
      cannotShuffle: "Mischen hilft bei dieser Form nicht.",
      noBonus: "Dafür ist kein Bonus verfügbar.",
    },
  },
  en: {
    newDeal: "New deal",
    map: "Map",
    mapTitle: "Campaign",
    freePlay: "Free play",
    resume: "Resume",
    nextLevel: "Next level",
    layouts: {
      garten: "Garden",
      pagode: "Pagoda",
      bruecke: "Bridge",
      terrassen: "Terraces",
      hof: "Courtyard",
      festung: "Fortress",
    },
    chapterTitle: (n, name) => `Chapter ${n}: ${name}`,
    starCount: (n, of) => `${n} of ${of} stars`,
    locked: (missing) => `Locked: ${missing} more ${missing === 1 ? "star" : "stars"}`,
    levelLabel: (id, stars, open) => `Level ${id}, ${open ? `${stars} of 3 stars` : "locked"}`,
    playerLevel: (n) => `Player level ${n}`,
    experience: (into, needed) => `${into} / ${needed} XP`,
    inventory: "Bonus stock",
    xpGained: (n) => `+${n} XP`,
    levelUp: (n) => `Reached player level ${n}!`,
    bonusGained: (names) => `Bonus earned: ${names}`,
    discardTitle: "Discard this game?",
    discardText: "The running game will be lost. Bonuses you took are used up.",
    discard: "Discard",
    bonusTitle: (help) => `Use a bonus: ${help}?`,
    bonusText: "Then this level can earn 1 star at most.",
    useBonus: "Use bonus",
    bonusLabel: (name, left) => `${name}, ${left} as bonus`,
    notices: {
      corrupt: "The saved progress could not be read. It was backed up and you start afresh.",
      newer: "This save comes from a newer version. Please reload the app; nothing is saved until then.",
    },
    lightTheme: "Light theme",
    darkTheme: "Dark theme",
    switchLanguage: "Auf Deutsch wechseln",
    festiveDesign: "Christmas design",
    tilesLeft: (n) => `${n} tiles`,
    board: "Board",
    hiddenTile: "Hidden tile",
    chooseLevel: "Choose a level",
    cancel: "Cancel",
    levels: { easy: "Easy", medium: "Medium", hard: "Hard" },
    levelInfo: (helps, par) => `${helps} helps · target time ${par}`,
    toolbar: "Helps",
    helps: { hint: "Hint", undo: "Undo", peek: "Peek", shuffle: "Shuffle" },
    helpLabel: (name, left) => `${name}, ${left} left`,
    peekPrompt: "Tap the tile you want to look under.",
    peekTitle: "Underneath",
    time: "Time",
    stuckTitle: "No moves left",
    stuckText: "Take a pair back, shuffle or give up.",
    giveUp: "Give up",
    wonTitle: "Cleared!",
    lostTitle: "Lost",
    retry: "Try again",
    retryNote: "Second try: 2 stars at most",
    stars: (n) => `${n} of 3 stars`,
    points: "Points",
    helpsUsed: "Helps",
    slips: "Slips",
    suits: { dots: "Dots", bamboo: "Bamboo", characters: "Numbers" },
    winds: { north: "North wind", east: "East wind", south: "South wind", west: "West wind" },
    dragons: { red: "Red dragon", green: "Green dragon", white: "White dragon" },
    flower: "Flower",
    season: "Season",
    errors: {
      invalidLayout: "This layout does not exist.",
      noDeal: "No game could be generated.",
      invalidAction: "This action does not exist.",
      unknownTile: "This tile does not exist.",
      tileRemoved: "That tile is already gone.",
      gameOver: "The game is over.",
      gameStuck: "There is no move left.",
      noBudget: "That help is used up.",
      nothingToUndo: "There is nothing to take back yet.",
      nothingBelow: "There is nothing under this tile.",
      cannotShuffle: "Shuffling cannot help with this shape.",
      noBonus: "No bonus is available for that.",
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
