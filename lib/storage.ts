import type { ClosetItem, ScoutSettings } from "./types";
import { defaultSettings } from "./settings";

const CLOSET_KEY = "jke-sourcing-scout-v2-closet";
const SETTINGS_KEY = "jke-sourcing-scout-v2-settings";

export function loadCloset(): ClosetItem[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(window.localStorage.getItem(CLOSET_KEY) ?? "[]") as ClosetItem[];
  } catch {
    return [];
  }
}

export function saveCloset(items: ClosetItem[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(CLOSET_KEY, JSON.stringify(items));
}

export function loadSettings(): ScoutSettings {
  if (typeof window === "undefined") return defaultSettings;
  try {
    return { ...defaultSettings, ...(JSON.parse(window.localStorage.getItem(SETTINGS_KEY) ?? "{}") as Partial<ScoutSettings>) };
  } catch {
    return defaultSettings;
  }
}

export function saveSettings(settings: ScoutSettings): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}
