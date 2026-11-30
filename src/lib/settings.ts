import { LANGS, type Lang } from "./i18n.ts";
import { LEVEL_IDS, type LevelId } from "./progression/levels.ts";

export interface Settings {
  theme: "light" | "dark";
  lang: Lang;
  /** zuletzt gewählte Stufe */
  level: LevelId;
  /** Weihnachtsdesign automatisch zur Weihnachtszeit */
  festive: boolean;
  /** Töne und Vibration */
  sound: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: "light",
  lang: "de",
  level: "medium",
  festive: true,
  sound: true,
};

const KEY = "steinpaar-settings";

export function parseSettings(raw: string | null): Settings {
  try {
    const value = JSON.parse(raw ?? "{}") as Partial<Settings> | null;
    return {
      theme: value?.theme === "dark" ? "dark" : "light",
      lang: LANGS.find((l) => l === value?.lang) ?? DEFAULT_SETTINGS.lang,
      level: LEVEL_IDS.find((l) => l === value?.level) ?? DEFAULT_SETTINGS.level,
      festive: value?.festive !== false,
      sound: value?.sound !== false,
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
