export type Recommendation = "BUY" | "MAYBE" | "PASS";

export type ScoutSettings = {
  defaultPurchaseCost: number;
  targetRoi: number;
  minimumProfit: number;
  marketplaceFeePercent: number;
  defaultShippingEstimate: number;
  buyerPaysShipping: boolean;
  aiEnabled: boolean;
  compMode: "activeOnly" | "manualSold";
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
  confidence: number;
  suggestedSearchTerms: string[];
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
  source: "ebay" | "manual" | "unavailable";
  label: "Active Market Data" | "Manual Sold Comps" | "Unavailable";
  activeListingCount: number | null;
  soldListingCount: number | null;
  sellThroughRate: number | null;
  averageSoldPrice: number | null;
  medianSoldPrice: number | null;
  lowSoldPrice: number | null;
  highSoldPrice: number | null;
  averageActivePrice: number | null;
  medianActivePrice: number | null;
  lowActivePrice: number | null;
  highActivePrice: number | null;
  sampleListings: EbayComparable[];
  manualSoldComps: ManualSoldComp[];
  soldDataNote: string;
  confidenceNote: string;
  error?: string;
};

export type ManualSoldComp = {
  price: number;
  condition: string;
  notes: string;
};

export type BuyRecommendation = {
  recommendation: Recommendation;
  score: number;
  expectedResalePrice: number;
  estimatedFees: number;
  estimatedShipping: number;
  purchaseCost: number;
  estimatedNetProfit: number;
  roi: number;
  maxBuyPrice: number;
  sellThroughRate: number | null;
  confidenceScore: number;
  reasons: string[];
};

export type AnalyzeResponse = {
  identification: AiIdentification;
  ebayResearch: EbayResearch;
  recommendation: BuyRecommendation;
};

export type SavedScan = {
  id: string;
  photos: string[];
  dateScanned: string;
  brand: string;
  itemName: string;
  itemCategory: string;
  itemType: string;
  purchaseCost: number;
  decision: Recommendation;
  expectedProfit: number;
  expectedResalePrice: number;
  searchTerms: string[];
  notes: string;
  purchased: boolean;
  analysis: AnalyzeResponse;
};

export type ManualCompInput = {
  query: string;
  purchaseCost: number;
  activeListingCount?: number | null;
  soldListingCount?: number | null;
  averageSoldPrice?: number | null;
  medianSoldPrice?: number | null;
  manualSoldComps?: ManualSoldComp[];
};

export type Platform = "eBay" | "Depop" | "Mercari" | "Poshmark" | "Vinted";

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
