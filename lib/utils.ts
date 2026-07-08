import type { Platform } from "./types";

export function currency(value: number): string {
  return "$" + (Number.isFinite(value) ? value : 0).toFixed(2);
}

export function percent(value: number): string {
  return Math.round(value * 100) + "%";
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function makeId(): string {
  return "jke-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
}

export function normalizeNumber(value: unknown, fallback = 0): number {
  const next = Number(value);
  return Number.isFinite(next) ? next : fallback;
}

export function platformColor(platform: Platform): string {
  const colors: Record<Platform, string> = {
    eBay: "bg-blue-100 text-blue-800",
    Depop: "bg-red-100 text-red-800",
    Mercari: "bg-purple-100 text-purple-800",
    Poshmark: "bg-pink-100 text-pink-800",
    Vinted: "bg-teal-100 text-teal-800"
  };
  return colors[platform];
}
