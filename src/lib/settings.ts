import { LAYOUTS } from "./engine/layouts/index.ts";
import { LANGS, type Lang } from "./i18n.ts";
import { FREE_LAYOUT } from "./progression/catalog.ts";
import {
  DEFAULT_LOOK,
  TABLE_IDS,
  TILE_BACK_IDS,
  type Look,
} from "./progression/cosmetics.ts";
import { LEVEL_IDS, type LevelId } from "./progression/levels.ts";

/** `table` und `tileBack` sind der Wunsch; angezeigt wird nur Freigeschaltetes */
export interface Settings extends Look {
  theme: "light" | "dark";
  lang: Lang;
  /** zuletzt gewählte Stufe */
  level: LevelId;
  /** zuletzt gewähltes Brett für freies Spiel und Zen */
  layout: string;
  /** Weihnachtsdesign automatisch zur Weihnachtszeit */
  festive: boolean;
  /** Töne und Vibration */
  sound: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: "light",
  lang: "de",
  level: "medium",
  layout: FREE_LAYOUT,
  festive: true,
  sound: true,
  ...DEFAULT_LOOK,
};

const KEY = "steinpaar-settings";

export function parseSettings(raw: string | null): Settings {
  try {
    const value = JSON.parse(raw ?? "{}") as Partial<Settings> | null;
    return {
      theme: value?.theme === "dark" ? "dark" : "light",
      lang: LANGS.find((l) => l === value?.lang) ?? DEFAULT_SETTINGS.lang,
      level: LEVEL_IDS.find((l) => l === value?.level) ?? DEFAULT_SETTINGS.level,
      layout: LAYOUTS.find((l) => l.id === value?.layout)?.id ?? DEFAULT_SETTINGS.layout,
      festive: value?.festive !== false,
      sound: value?.sound !== false,
      table: TABLE_IDS.find((id) => id === value?.table) ?? DEFAULT_LOOK.table,
      tileBack: TILE_BACK_IDS.find((id) => id === value?.tileBack) ?? DEFAULT_LOOK.tileBack,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function loadSettings(): Settings {
  try {
    return parseSettings(localStorage.getItem(KEY));
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    /* Einstellungen gelten dann nur für die Sitzung */
  }
}
