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
  itemCategory: string;
  itemType: string;
  brand: string;
  modelOrLine: string;
  department: string;
  size: string;
  color: string;
  material: string;
  visibleText: string;
  styleCodeOrSku: string;
  conditionNotes: string;
  authenticityNotes: string;
  resaleNotes: string;
  confidence: number;
  suggestedSearchTerms: string[];
  buyRecommendation: {
    recommendation: Recommendation;
    reasons: string[];
  };
};

export type EbayComparable = {
  title: string;
  price: number;
  condition: string;
  itemUrl: string;
  imageUrl: string;
};

export type EbayResearch = {
  query: string;
  source: "ebay" | "mock" | "unavailable";
  label: "Active Market Data" | "Unavailable";
  activeListingCount: number | null;
  minimumActivePrice: number | null;
  maximumActivePrice: number | null;
  averageActivePrice: number | null;
  medianActivePrice: number | null;
  sampleListings: EbayComparable[];
  suggestedListingPrice: number | null;
  soldDataNote: "Sold comps unavailable from current API route.";
  confidenceNote: string;
  error?: string;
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
  itemCategory?: string;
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
