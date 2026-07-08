import type { AiIdentification, BuyRecommendation, EbayResearch, OfferDecision, OfferResult, Platform, ScoutSettings } from "./types";
import { feePercentForPlatform } from "./settings";
import { clamp, roundMoney } from "./utils";

function brandStrength(brand: string): number {
  const strong = ["patagonia", "the north face", "nike", "carhartt", "rawgear", "lululemon", "arcteryx", "harley-davidson"];
  const decent = ["columbia", "levi's", "wrangler", "comfort colors", "adidas", "vans", "last call co", "kill crew"];
  const normalized = brand.toLowerCase();
  if (strong.some((item) => normalized.includes(item))) return 18;
  if (decent.some((item) => normalized.includes(item))) return 12;
  return 6;
}

function conditionAdjustment(notes: string): number {
  const text = notes.toLowerCase();
  if (text.includes("new") || text.includes("excellent")) return 10;
  if (text.includes("stain") || text.includes("hole") || text.includes("crack") || text.includes("flaw")) return -12;
  return 4;
}

export function platformPrices(basePrice: number, settings: ScoutSettings): Record<Platform, number> {
  return {
    eBay: roundMoney(basePrice * settings.platformMultipliers.eBay),
    Depop: roundMoney(basePrice * settings.platformMultipliers.Depop),
    Mercari: roundMoney(basePrice * settings.platformMultipliers.Mercari),
    Poshmark: roundMoney(basePrice * settings.platformMultipliers.Poshmark),
    Vinted: roundMoney(basePrice * settings.platformMultipliers.Vinted)
  };
}

export function makeBuyRecommendation(params: {
  identification: AiIdentification;
  research: EbayResearch;
  purchaseCost: number;
  shippingEstimate: number;
  settings: ScoutSettings;
}): BuyRecommendation {
  const resalePrice = params.research.medianActivePrice ?? params.research.averageActivePrice ?? params.research.suggestedListingPrice ?? 18;
  const feeRate = params.settings.ebayFeePercent / 100;
  const estimatedFees = resalePrice * feeRate;
  const estimatedProfit = resalePrice - estimatedFees - params.purchaseCost - params.shippingEstimate;
  const roi = params.purchaseCost > 0 ? estimatedProfit / params.purchaseCost : 0;

  let score = 0;
  score += resalePrice >= 30 ? 24 : resalePrice >= 15 ? 16 : 6;
  score += estimatedProfit >= 15 ? 24 : estimatedProfit >= params.settings.minimumProfit ? 16 : 6;
  score += roi >= 3 ? 22 : roi >= params.settings.targetRoi ? 15 : 5;
  score += brandStrength(params.identification.brand);
  score += conditionAdjustment(params.identification.conditionNotes);
  if (params.research.source === "unavailable") score -= 6;
  score = clamp(Math.round(score), 0, 100);

  const recommendation = score >= 75 ? "BUY" : score >= 50 ? "MAYBE" : "PASS";
  const maxBuyPrice = Math.max(0, resalePrice - estimatedFees - params.shippingEstimate - params.settings.minimumProfit);

  const reasons = [
    resalePrice >= 30 ? "Strong estimated resale price" : resalePrice >= 15 ? "Decent estimated resale price" : "Low estimated resale price",
    estimatedProfit >= 15 ? "Profit clears a strong target" : estimatedProfit >= params.settings.minimumProfit ? "Profit clears minimum target" : "Profit is thin",
    roi >= 3 ? "ROI is strong" : roi >= params.settings.targetRoi ? "ROI is acceptable" : "ROI is below target",
    params.research.source === "unavailable" ? "Market data unavailable; research comps before buying" : params.research.confidenceNote,
    params.research.soldDataNote
  ];

  return {
    recommendation,
    score,
    estimatedResalePrice: roundMoney(resalePrice),
    estimatedFees: roundMoney(estimatedFees),
    estimatedProfit: roundMoney(estimatedProfit),
    roi: roundMoney(roi),
    maxBuyPrice: roundMoney(maxBuyPrice),
    reasons
  };
}

export function evaluateOffer(input: {
  offerAmount: number;
  originalListingPrice: number;
  itemCost: number;
  daysListed: number;
  watcherCount: number;
  expectedShipping: number;
  platform: Platform;
  settings: ScoutSettings;
}): OfferResult {
  const feeRate = feePercentForPlatform(input.settings, input.platform) / 100;
  const estimatedFees = input.offerAmount * feeRate;
  const estimatedNet = input.offerAmount - estimatedFees - input.expectedShipping;
  const estimatedProfit = estimatedNet - input.itemCost;
  const minAcceptable = input.itemCost + input.expectedShipping + input.settings.minimumProfit;
  const urgency = input.daysListed >= 45 || input.watcherCount === 0;
  const goodOffer = estimatedProfit >= input.settings.minimumProfit && input.offerAmount >= input.originalListingPrice * 0.75;
  const lowOffer = estimatedNet < minAcceptable;
  const decision: OfferDecision = goodOffer || (urgency && !lowOffer) ? "ACCEPT" : lowOffer ? "DECLINE" : "COUNTER";
  const suggestedCounterPrice = decision === "COUNTER" ? roundMoney(Math.max(input.offerAmount + 3, input.originalListingPrice * 0.85)) : input.offerAmount;

  return {
    decision,
    suggestedCounterPrice,
    estimatedFees: roundMoney(estimatedFees),
    estimatedNet: roundMoney(estimatedNet),
    estimatedProfit: roundMoney(estimatedProfit),
    reasons: [
      estimatedProfit >= input.settings.minimumProfit ? "Offer meets minimum profit" : "Offer misses minimum profit",
      input.daysListed >= 45 ? "Item has been listed a while" : "Item is not stale yet",
      input.watcherCount > 3 ? "Watcher count suggests demand" : "Limited watcher pressure",
      "Fee estimate uses your saved platform setting"
    ]
  };
}
