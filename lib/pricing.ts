import type { AiIdentification, BuyRecommendation, EbayResearch, Recommendation, ScoutSettings } from "./types";
import { clamp, roundMoney } from "./utils";

export function makeBuyRecommendation(params: {
  identification: AiIdentification;
  research: EbayResearch;
  purchaseCost: number;
  settings: ScoutSettings;
}): BuyRecommendation {
  const settings = params.settings;
  const expectedResalePrice = chooseResalePrice(params.research);
  const estimatedFees = expectedResalePrice * (settings.marketplaceFeePercent / 100);
  const estimatedShipping = settings.buyerPaysShipping ? 0 : settings.defaultShippingEstimate;
  const estimatedNetProfit = expectedResalePrice - estimatedFees - estimatedShipping - params.purchaseCost;
  const roi = params.purchaseCost > 0 ? estimatedNetProfit / params.purchaseCost : 0;
  const sellThrough = params.research.sellThroughRate;

  let score = 0;
  score += scoreResalePrice(expectedResalePrice);
  score += scoreProfit(estimatedNetProfit, settings.minimumProfit);
  score += scoreRoi(roi, settings.targetRoi);
  score += scoreSellThrough(sellThrough, params.research.source);
  score += Math.round(clamp(params.identification.confidence, 0, 100) * 0.12);
  score += conditionScore(params.identification.conditionNotes);
  score = clamp(Math.round(score), 0, 100);

  const recommendation: Recommendation = score >= 75 ? "BUY" : score >= 50 ? "MAYBE" : "PASS";
  const maxBuyPrice = Math.max(0, expectedResalePrice - estimatedFees - estimatedShipping - settings.minimumProfit);

  return {
    recommendation,
    score,
    expectedResalePrice: roundMoney(expectedResalePrice),
    estimatedFees: roundMoney(estimatedFees),
    estimatedShipping: roundMoney(estimatedShipping),
    purchaseCost: roundMoney(params.purchaseCost),
    estimatedNetProfit: roundMoney(estimatedNetProfit),
    roi: roundMoney(roi),
    maxBuyPrice: roundMoney(maxBuyPrice),
    sellThroughRate: sellThrough,
    confidenceScore: params.identification.confidence,
    reasons: buildReasons(expectedResalePrice, estimatedNetProfit, roi, sellThrough, params.research)
  };
}

function chooseResalePrice(research: EbayResearch): number {
  return research.medianSoldPrice ?? research.averageSoldPrice ?? research.medianActivePrice ?? research.averageActivePrice ?? 0;
}

function scoreSellThrough(rate: number | null, source: EbayResearch["source"]): number {
  if (rate === null) return source === "ebay" ? 8 : 2;
  if (rate >= 0.5) return 22;
  if (rate >= 0.25) return 14;
  return 4;
}

function scoreResalePrice(price: number): number {
  if (price >= 30) return 20;
  if (price >= 15) return 13;
  return 4;
}

function scoreProfit(profit: number, minimumProfit: number): number {
  if (profit >= 15) return 22;
  if (profit >= minimumProfit) return 14;
  return 2;
}

function scoreRoi(roi: number, targetRoi: number): number {
  if (roi >= 3) return 18;
  if (roi >= targetRoi) return 12;
  return 2;
}

function conditionScore(notes: string): number {
  const text = notes.toLowerCase();
  if (text.includes("hole") || text.includes("stain") || text.includes("crack") || text.includes("broken")) return -8;
  if (text.includes("new") || text.includes("excellent")) return 5;
  return 0;
}

function buildReasons(price: number, profit: number, roi: number, sellThrough: number | null, research: EbayResearch): string[] {
  const reasons = [
    price >= 30 ? "Resale price looks strong." : price >= 15 ? "Resale price looks usable." : "Resale price looks low.",
    profit >= 15 ? "Estimated profit clears a strong target." : profit >= 8 ? "Estimated profit clears the minimum target." : "Estimated profit is thin.",
    roi >= 3 ? "ROI is strong for bins/thrift sourcing." : roi >= 2 ? "ROI is acceptable." : "ROI is below target."
  ];
  if (sellThrough === null) {
    reasons.push(research.soldDataNote);
  } else if (sellThrough >= 0.5) {
    reasons.push("Sell-through looks strong.");
  } else if (sellThrough >= 0.25) {
    reasons.push("Sell-through looks decent.");
  } else {
    reasons.push("Sell-through looks weak.");
  }
  reasons.push(research.confidenceNote);
  return reasons;
}
