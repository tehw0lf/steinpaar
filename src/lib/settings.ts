import { LANGS, type Lang } from "./i18n.ts";

export interface Settings {
  theme: "light" | "dark";
  lang: Lang;
}

export const DEFAULT_SETTINGS: Settings = { theme: "light", lang: "de" };

const KEY = "steinpaar-settings";

export function parseSettings(raw: string | null): Settings {
  try {
    const value = JSON.parse(raw ?? "{}") as Partial<Settings> | null;
    return {
      theme: value?.theme === "dark" ? "dark" : "light",
      lang: LANGS.find((l) => l === value?.lang) ?? DEFAULT_SETTINGS.lang,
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
