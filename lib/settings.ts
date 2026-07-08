import type { Platform, ScoutSettings } from "./types";

export const platforms: Platform[] = ["eBay", "Depop", "Mercari", "Poshmark", "Vinted"];

export const defaultSettings: ScoutSettings = {
  defaultPurchaseCost: 2,
  targetRoi: 2,
  minimumProfit: 8,
  ebayFeePercent: 15,
  depopFeePercent: 10,
  mercariFeePercent: 13,
  poshmarkFeePercent: 20,
  vintedFeePercent: 0,
  defaultShippingEstimate: 0,
  platformMultipliers: {
    eBay: 1,
    Depop: 0.9,
    Mercari: 1.08,
    Poshmark: 1.2,
    Vinted: 0.8
  }
};

export function feePercentForPlatform(settings: ScoutSettings, platform: Platform): number {
  const map: Record<Platform, number> = {
    eBay: settings.ebayFeePercent,
    Depop: settings.depopFeePercent,
    Mercari: settings.mercariFeePercent,
    Poshmark: settings.poshmarkFeePercent,
    Vinted: settings.vintedFeePercent
  };
  return map[platform];
}
