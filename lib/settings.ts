import type { ScoutSettings } from "./types";

export const defaultSettings: ScoutSettings = {
  defaultPurchaseCost: 2,
  targetRoi: 2,
  minimumProfit: 8,
  marketplaceFeePercent: 15,
  defaultShippingEstimate: 0,
  buyerPaysShipping: true,
  aiEnabled: true,
  compMode: "activeOnly"
};
