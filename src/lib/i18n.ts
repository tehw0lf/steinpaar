import type { Dragon, EngineErrorCode, Face, Help, Suit, Wind } from "./engine/types.ts";
import type { Kind, Requirement, TableId, TileBackId } from "./progression/cosmetics.ts";
import type { DailyStatus } from "./progression/daily.ts";
import type { LevelId } from "./progression/levels.ts";
import type { ImportError } from "./storage/transfer.ts";

export const LANGS = ["de", "en"] as const;
export type Lang = (typeof LANGS)[number];

export interface Texts {
  newDeal: string;
  menu: string;
  play: string;
  chooseToPlay: string;
  levelsTitle: string;
  modes: string;
  settings: string;
  backupHint: string;
  on: string;
  off: string;
  freePlay: string;
  daily: string;
  dailyStatus: Record<DailyStatus, string>;
  dailyStreak: (streak: number, best: number) => string;
  dailySolved: (streak: number) => string;
  dailyFailed: string;
  dailyPractice: string;
  discardDaily: string;
  timeAttack: string;
  timeShort: string;
  timeAttackIntro: (start: string, perPair: number, slip: number) => string;
  start: string;
  bestTime: (time: string) => string;
  newBest: string;
  retryNoBest: string;
  timeRemaining: (time: string) => string;
  timeIsUp: string;
  zen: string;
  zenIntro: string;
  zenInfo: (helps: number) => string;
  endlessLabel: (name: string) => string;
  chooseLayout: string;
  layoutLabel: (name: string, tiles: number) => string;
  layoutLocked: (chapter: number) => string;
  resume: string;
  nextLevel: string;
  layouts: Record<string, string>;
  chapterTitle: (n: number, name: string) => string;
  starCount: (n: number, of: number) => string;
  locked: (missing: number) => string;
  levelLabel: (id: string, stars: number) => string;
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
  backup: string;
  backupIntro: string;
  lastBackup: (date: string | null) => string;
  storageState: Record<"protected" | "unprotected" | "unknown", string>;
  exportFile: string;
  shareFile: string;
  importFile: string;
  exported: string;
  shared: string;
  imported: string;
  importTitle: string;
  importText: (date: string, level: number, stars: number, now: string) => string;
  standing: (level: number, stars: number) => string;
  replace: string;
  importErrors: Record<ImportError, string>;
  backupReminder: string;
  backupNow: string;
  lightTheme: string;
  darkTheme: string;
  switchLanguage: string;
  festiveDesign: string;
  appearance: string;
  lookKinds: Record<Kind, string>;
  looks: Record<TableId | TileBackId, string>;
  requirement: (requires: NonNullable<Requirement>) => string;
  winterTable: string;
  unlocked: (names: string) => string;
  sound: string;
  licenses: string;
  updateReady: string;
  reload: string;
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
    menu: "Menü",
    play: "Spielen",
    chooseToPlay: "Level wählen",
    levelsTitle: "Level",
    modes: "Modi",
    settings: "Einstellungen",
    backupHint: "Fortschritt sichern",
    on: "An",
    off: "Aus",
    freePlay: "Freies Spiel",
    daily: "Daily",
    dailyStatus: {
      open: "Heute noch offen: ein gewerteter Versuch",
      running: "Dein Versuch läuft",
      solved: "Heute gelöst",
      missed: "Heute nicht gelöst. Üben geht weiter.",
    },
    dailyStreak: (n, best) => `Serie: ${n} ${n === 1 ? "Tag" : "Tage"} · beste: ${best}`,
    dailySolved: (n) => `Daily gelöst! Serie: ${n} ${n === 1 ? "Tag" : "Tage"}`,
    dailyFailed: "Der gewertete Versuch für heute ist verbraucht.",
    dailyPractice: "Übung: zählt nicht für die Serie.",
    discardDaily: "Der gewertete Daily-Versuch zählt dann als nicht gelöst.",
    timeAttack: "Zeitangriff",
    timeShort: "Zeit",
    timeAttackIntro: (start, pair, slip) =>
      `Start mit ${start}. Jedes Paar bringt ${pair} s, ein Fehlgriff kostet ${slip} s.`,
    start: "Los",
    bestTime: (time) => `Beste ${time}`,
    newBest: "Neue Bestzeit!",
    retryNoBest: "Wiederholung: zählt nicht als Bestzeit.",
    timeRemaining: (time) => `Restzeit ${time}`,
    timeIsUp: "Die Zeit ist abgelaufen.",
    zen: "Zen",
    zenIntro: "Ohne Uhr, Sterne und XP. Zurück ist unbegrenzt.",
    zenInfo: (helps) => `${helps} Hilfen · Zurück unbegrenzt`,
    endlessLabel: (name) => `${name}, unbegrenzt`,
    chooseLayout: "Brett wählen",
    layoutLabel: (name, tiles) => `${name}, ${tiles} Steine`,
    layoutLocked: (chapter) => `ab Kapitel ${chapter}`,
    resume: "Fortsetzen",
    nextLevel: "Nächstes Level",
    layouts: {
      garten: "Garten",
      pagode: "Pagode",
      bruecke: "Brücke",
      terrassen: "Terrassen",
      hof: "Innenhof",
      festung: "Festung",
      teich: "Teich",
      kreuz: "Kreuz",
      inseln: "Inseln",
    },
    chapterTitle: (n, name) => `Kapitel ${n}: ${name}`,
    starCount: (n, of) => `${n} von ${of} Sternen`,
    locked: (missing) => `Gesperrt: noch ${missing} ${missing === 1 ? "Stern" : "Sterne"}`,
    levelLabel: (id, stars) => `Level ${id}, ${stars} von 3 Sternen`,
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
    backup: "Sicherung",
    backupIntro:
      "Dein Fortschritt liegt nur auf diesem Gerät. Wenn du die Websitedaten löschst oder das Gerät wechselst, holst du ihn aus einer gesicherten Datei zurück.",
    lastBackup: (date) => (date ? `Zuletzt gesichert: ${date}` : "Noch nie gesichert"),
    storageState: {
      protected: "Der Browser räumt diesen Speicher nicht von selbst auf.",
      unprotected: "Der Browser darf diesen Speicher bei Platzmangel löschen.",
      unknown: "Ob der Browser den Speicher schützt, ist hier nicht feststellbar.",
    },
    exportFile: "Datei speichern",
    shareFile: "Teilen",
    importFile: "Datei laden",
    exported: "Sicherung erstellt. Prüfe, ob die Datei bei deinen Downloads liegt.",
    shared: "Sicherung geteilt.",
    imported: "Fortschritt übernommen.",
    importTitle: "Fortschritt ersetzen?",
    importText: (date, level, stars, now) =>
      `Datei vom ${date}: Spielerlevel ${level}, ${stars} Sterne. Der Stand auf diesem Gerät (${now}) und eine laufende Partie gehen verloren.`,
    standing: (level, stars) => `Spielerlevel ${level}, ${stars} Sterne`,
    replace: "Ersetzen",
    importErrors: {
      tooLarge: "Die Datei ist zu groß für einen Spielstand.",
      notSave: "Das ist keine Sicherung von Steinpaar.",
      newer: "Die Datei stammt von einer neueren Version. Bitte die App neu laden.",
      damaged: "Die Datei ist beschädigt oder verändert.",
    },
    backupReminder: "Neuer Fortschritt ist seit über zwei Wochen nicht gesichert.",
    backupNow: "Jetzt sichern",
    notices: {
      corrupt: "Der gespeicherte Fortschritt war unlesbar. Er wurde gesichert, du startest neu.",
      newer: "Der Spielstand stammt von einer neueren Version. Bitte die App neu laden; bis dahin wird nichts gespeichert.",
    },
    lightTheme: "Helles Design",
    darkTheme: "Dunkles Design",
    switchLanguage: "Switch to English",
    festiveDesign: "Weihnachtsdesign",
    appearance: "Aussehen",
    lookKinds: { table: "Tisch", tileBack: "Steinränder" },
    looks: {
      felt: "Filz",
      wood: "Holz",
      slate: "Schiefer",
      plum: "Pflaume",
      sand: "Sand",
      jade: "Jade",
      cherry: "Kirsche",
      sea: "Meer",
    },
    requirement: (r) =>
      "level" in r ? `ab Spielerlevel ${r.level}` : `30 Sterne in Kapitel ${r.chapter}`,
    winterTable: "Solange das Weihnachtsdesign an ist, bleibt der Wintertisch.",
    unlocked: (names) => `Neu freigeschaltet: ${names}`,
    sound: "Töne und Vibration",
    licenses: "Lizenzen",
    updateReady: "Neue Version verfügbar.",
    reload: "Neu laden",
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
      timeOver: "Die Zeit ist abgelaufen.",
      timeLeft: "Es ist noch Zeit übrig.",
    },
  },
  en: {
    newDeal: "New deal",
    menu: "Menu",
    play: "Play",
    chooseToPlay: "Choose a level",
    levelsTitle: "Levels",
    modes: "Modes",
    settings: "Settings",
    backupHint: "Back up your progress",
    on: "On",
    off: "Off",
    freePlay: "Free play",
    daily: "Daily",
    dailyStatus: {
      open: "Open today: one attempt counts",
      running: "Your attempt is running",
      solved: "Solved today",
      missed: "Not solved today. You can still practise.",
    },
    dailyStreak: (n, best) => `Streak: ${n} ${n === 1 ? "day" : "days"} · best: ${best}`,
    dailySolved: (n) => `Daily solved! Streak: ${n} ${n === 1 ? "day" : "days"}`,
    dailyFailed: "Today's counted attempt is used up.",
    dailyPractice: "Practice: does not count for the streak.",
    discardDaily: "The counted Daily attempt will then be unsolved.",
    timeAttack: "Time attack",
    timeShort: "Time",
    timeAttackIntro: (start, pair, slip) =>
      `Start with ${start}. Each pair adds ${pair} s, each slip costs ${slip} s.`,
    start: "Go",
    bestTime: (time) => `Best ${time}`,
    newBest: "New best time!",
    retryNoBest: "Retry: does not count as a best time.",
    timeRemaining: (time) => `${time} left`,
    timeIsUp: "Time is up.",
    zen: "Zen",
    zenIntro: "No clock, stars or XP. Undo is unlimited.",
    zenInfo: (helps) => `${helps} helps · unlimited undo`,
    endlessLabel: (name) => `${name}, unlimited`,
    chooseLayout: "Choose a board",
    layoutLabel: (name, tiles) => `${name}, ${tiles} tiles`,
    layoutLocked: (chapter) => `from chapter ${chapter}`,
    resume: "Resume",
    nextLevel: "Next level",
    layouts: {
      garten: "Garden",
      pagode: "Pagoda",
      bruecke: "Bridge",
      terrassen: "Terraces",
      hof: "Courtyard",
      festung: "Fortress",
      teich: "Pond",
      kreuz: "Cross",
      inseln: "Islands",
    },
    chapterTitle: (n, name) => `Chapter ${n}: ${name}`,
    starCount: (n, of) => `${n} of ${of} stars`,
    locked: (missing) => `Locked: ${missing} more ${missing === 1 ? "star" : "stars"}`,
    levelLabel: (id, stars) => `Level ${id}, ${stars} of 3 stars`,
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
    backup: "Backup",
    backupIntro:
      "Your progress is stored on this device only. If you delete the site data or change devices, you restore it from a saved file.",
    lastBackup: (date) => (date ? `Last backup: ${date}` : "Never backed up"),
    storageState: {
      protected: "The browser will not clear this storage on its own.",
      unprotected: "The browser may delete this storage when space runs short.",
      unknown: "Whether the browser protects the storage cannot be determined here.",
    },
    exportFile: "Save file",
    shareFile: "Share",
    importFile: "Load file",
    exported: "Backup created. Check that the file is among your downloads.",
    shared: "Backup shared.",
    imported: "Progress restored.",
    importTitle: "Replace progress?",
    importText: (date, level, stars, now) =>
      `File from ${date}: player level ${level}, ${stars} stars. The state on this device (${now}) and a running game will be lost.`,
    standing: (level, stars) => `player level ${level}, ${stars} stars`,
    replace: "Replace",
    importErrors: {
      tooLarge: "The file is too large for a save.",
      notSave: "This is not a Steinpaar backup.",
      newer: "The file comes from a newer version. Please reload the app.",
      damaged: "The file is damaged or altered.",
    },
    backupReminder: "New progress has not been backed up for over two weeks.",
    backupNow: "Back up now",
    notices: {
      corrupt: "The saved progress could not be read. It was backed up and you start afresh.",
      newer: "This save comes from a newer version. Please reload the app; nothing is saved until then.",
    },
    lightTheme: "Light theme",
    darkTheme: "Dark theme",
    switchLanguage: "Auf Deutsch wechseln",
    festiveDesign: "Christmas design",
    appearance: "Appearance",
    lookKinds: { table: "Table", tileBack: "Tile edges" },
    looks: {
      felt: "Felt",
      wood: "Wood",
      slate: "Slate",
      plum: "Plum",
      sand: "Sand",
      jade: "Jade",
      cherry: "Cherry",
      sea: "Sea",
    },
    requirement: (r) =>
      "level" in r ? `from player level ${r.level}` : `30 stars in chapter ${r.chapter}`,
    winterTable: "The winter table stays while the Christmas design is on.",
    unlocked: (names) => `Newly unlocked: ${names}`,
    sound: "Sound and vibration",
    licenses: "Licences",
    updateReady: "New version available.",
    reload: "Reload",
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
      timeOver: "Time is up.",
      timeLeft: "There is still time left.",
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
