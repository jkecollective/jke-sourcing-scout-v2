export type Recommendation = "BUY" | "MAYBE" | "PASS";
export type ListingStatus = "Draft" | "Ready" | "Listed" | "Sold";
export type Platform = "eBay" | "Depop" | "Mercari" | "Poshmark" | "Vinted";
export type OfferDecision = "ACCEPT" | "COUNTER" | "DECLINE";

export type ScoutSettings = {
  defaultPurchaseCost: number;
  targetRoi: number;
  minimumProfit: number;
  ebayFeePercent: number;
  depopFeePercent: number;
  mercariFeePercent: number;
  poshmarkFeePercent: number;
  vintedFeePercent: number;
  defaultShippingEstimate: number;
  platformMultipliers: Record<Platform, number>;
};

export type AiIdentification = {
  brand: string;
  itemType: string;
  department: string;
  size: string;
  color: string;
  material: string;
  modelLine: string;
  conditionNotes: string;
  authenticityNotes: string;
  resaleNotes: string;
  confidenceScore: number;
  suggestedSearchTerms: string[];
};

export type EbayResearch = {
  query: string;
  source: "ebay" | "mock" | "unavailable";
  averageSoldPrice: number | null;
  medianSoldPrice: number | null;
  activeCompetition: number | null;
  suggestedListingPrice: number | null;
  confidenceNote: string;
};

export type BuyRecommendation = {
  recommendation: Recommendation;
  score: number;
  estimatedResalePrice: number;
  estimatedFees: number;
  estimatedProfit: number;
  roi: number;
  maxBuyPrice: number;
  reasons: string[];
};

export type ListingCopy = {
  ebayTitle: string;
  ebayDescription: string;
  depopDescription: string;
  depopHashtags: string[];
  mercariTitle: string;
  mercariDescription: string;
  poshmarkTitle: string;
  poshmarkDescription: string;
  vintedTitle: string;
  vintedDescription: string;
};

export type ClosetItem = {
  id: string;
  photos: string[];
  dateAdded: string;
  sku: string;
  brand: string;
  itemName: string;
  itemType: string;
  department: string;
  size: string;
  color: string;
  material: string;
  condition: string;
  purchaseCost: number;
  suggestedPrice: number;
  platformPrices: Record<Platform, number>;
  listingStatus: ListingStatus;
  platformsListedOn: Platform[];
  generatedListingCopy: ListingCopy;
  notes: string;
};

export type AnalyzeResponse = {
  identification: AiIdentification;
  ebayResearch: EbayResearch;
  recommendation: BuyRecommendation;
  listingCopy: ListingCopy;
  platformPrices: Record<Platform, number>;
};

export type OfferInput = {
  offerAmount: number;
  originalListingPrice: number;
  itemCost: number;
  daysListed: number;
  watcherCount: number;
  expectedShipping: number;
  platform: Platform;
};

export type OfferResult = {
  decision: OfferDecision;
  suggestedCounterPrice: number;
  estimatedFees: number;
  estimatedNet: number;
  estimatedProfit: number;
  reasons: string[];
};
