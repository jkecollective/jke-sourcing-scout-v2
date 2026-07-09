import type { SavedScan, ScoutSettings } from "./types";
import { defaultSettings } from "./settings";

const HISTORY_KEY = "jke-sourcing-scout-v2-history";
const SETTINGS_KEY = "jke-sourcing-scout-v2-settings";
const CACHE_KEY = "jke-sourcing-scout-v2-scan-cache";

export function loadHistory(): SavedScan[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(window.localStorage.getItem(HISTORY_KEY) ?? "[]") as SavedScan[];
  } catch {
    return [];
  }
}

export function saveHistory(items: SavedScan[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(HISTORY_KEY, JSON.stringify(items));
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

export function loadScanCache(): Record<string, unknown> {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(window.localStorage.getItem(CACHE_KEY) ?? "{}") as Record<string, unknown>;
  } catch {
    return {};
  }
}

export function saveScanCache(cache: Record<string, unknown>): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
}
