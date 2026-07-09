import type { AiIdentification, EbayComparable, EbayResearch } from "./types";
import { roundMoney } from "./utils";

export async function researchEbay(item: AiIdentification | string): Promise<EbayResearch> {
  const query = typeof item === "string" ? item : bestQuery(item);

  if (!process.env.EBAY_CLIENT_ID || !process.env.EBAY_CLIENT_SECRET) {
    return unavailable(query, "EBAY_CLIENT_ID and EBAY_CLIENT_SECRET are not configured on the server.");
  }

  try {
    const token = await getEbayAppToken();
    const active = await fetchActiveListings(query, token);
    return active;
  } catch (error) {
    return unavailable(query, error instanceof Error ? error.message : "Unknown eBay error.");
  }
}

function bestQuery(item: AiIdentification): string {
  return item.suggestedSearchTerms[0] || [item.brand, item.modelOrLine, item.itemType, item.size, item.color]
    .filter((part) => part && part !== "Unknown" && part !== "Not applicable")
    .join(" ");
}

async function fetchActiveListings(query: string, token: string): Promise<EbayResearch> {
  const response = await fetch(
    "https://api.ebay.com/buy/browse/v1/item_summary/search?q=" + encodeURIComponent(query) + "&limit=50",
    {
      headers: {
        Authorization: "Bearer " + token,
        "X-EBAY-C-MARKETPLACE-ID": "EBAY_US"
      },
      cache: "no-store"
    }
  );

  if (!response.ok) {
    const detail = await response.text();
    throw new Error("eBay Browse API failed (" + response.status + "): " + detail.slice(0, 250));
  }

  const data = await response.json();
  const summaries = (data.itemSummaries ?? []) as EbayItemSummary[];
  const prices = summaries
    .map((summary) => Number(summary.price?.value))
    .filter((value) => Number.isFinite(value) && value > 0)
    .sort((a, b) => a - b);
  const average = prices.length ? prices.reduce((sum, value) => sum + value, 0) / prices.length : null;
  const median = calculateMedian(prices);
  const sampleListings: EbayComparable[] = summaries.slice(0, 8).map((summary) => ({
    title: summary.title || "Untitled eBay listing",
    price: roundMoney(Number(summary.price?.value ?? 0)),
    condition: summary.condition || "Not specified",
    itemUrl: summary.itemWebUrl || "",
    imageUrl: summary.image?.imageUrl || summary.thumbnailImages?.[0]?.imageUrl || ""
  }));

  return {
    query,
    source: "ebay",
    label: "Active listings",
    activeListingCount: Number(data.total ?? prices.length),
    soldListingCount: null,
    sellThroughRate: null,
    averageSoldPrice: null,
    medianSoldPrice: null,
    lowSoldPrice: null,
    highSoldPrice: null,
    averageActivePrice: average === null ? null : roundMoney(average),
    medianActivePrice: median === null ? null : roundMoney(median),
    lowActivePrice: prices.length ? roundMoney(prices[0]) : null,
    highActivePrice: prices.length ? roundMoney(prices[prices.length - 1]) : null,
    sampleListings,
    soldDataNote: "Sold comps unavailable from current API route.",
    confidenceNote: prices.length
      ? "Active listing data came from eBay Browse API. Active prices are asking prices, not sold comps."
      : "No active priced eBay listings were found for this query."
  };
}

export function researchFromManualComps(params: {
  query: string;
  activeListingCount?: number | null;
  soldListingCount?: number | null;
  averageSoldPrice?: number | null;
  medianSoldPrice?: number | null;
}): EbayResearch {
  const active = nullableNumber(params.activeListingCount);
  const sold = nullableNumber(params.soldListingCount);
  const averageSold = nullableNumber(params.averageSoldPrice);
  const medianSold = nullableNumber(params.medianSoldPrice);
  return {
    query: params.query,
    source: "unavailable",
    label: "Unavailable",
    activeListingCount: active,
    soldListingCount: sold,
    sellThroughRate: active && sold !== null ? sold / active : null,
    averageSoldPrice: averageSold,
    medianSoldPrice: medianSold,
    lowSoldPrice: null,
    highSoldPrice: null,
    averageActivePrice: null,
    medianActivePrice: null,
    lowActivePrice: null,
    highActivePrice: null,
    sampleListings: [],
    soldDataNote: sold === null ? "Sold comps unavailable from current API route." : "Sold comps entered manually.",
    confidenceNote: "Manual comp fields were used for the sourcing decision."
  };
}

function unavailable(query: string, error: string): EbayResearch {
  return {
    query,
    source: "unavailable",
    label: "Unavailable",
    activeListingCount: null,
    soldListingCount: null,
    sellThroughRate: null,
    averageSoldPrice: null,
    medianSoldPrice: null,
    lowSoldPrice: null,
    highSoldPrice: null,
    averageActivePrice: null,
    medianActivePrice: null,
    lowActivePrice: null,
    highActivePrice: null,
    sampleListings: [],
    soldDataNote: "Sold comps unavailable from current API route.",
    confidenceNote: "eBay market data is unavailable.",
    error
  };
}

async function getEbayAppToken(): Promise<string> {
  const credentials = Buffer.from(process.env.EBAY_CLIENT_ID + ":" + process.env.EBAY_CLIENT_SECRET).toString("base64");
  const response = await fetch("https://api.ebay.com/identity/v1/oauth2/token", {
    method: "POST",
    headers: {
      Authorization: "Basic " + credentials,
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      scope: "https://api.ebay.com/oauth/api_scope"
    }),
    cache: "no-store"
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error("eBay OAuth failed (" + response.status + "): " + detail.slice(0, 250));
  }
  const data = await response.json();
  if (!data.access_token) throw new Error("eBay OAuth returned no access token.");
  return data.access_token as string;
}

type EbayItemSummary = {
  title?: string;
  price?: { value?: string };
  condition?: string;
  itemWebUrl?: string;
  image?: { imageUrl?: string };
  thumbnailImages?: Array<{ imageUrl?: string }>;
};

function calculateMedian(values: number[]): number | null {
  if (!values.length) return null;
  const middle = Math.floor(values.length / 2);
  return values.length % 2 ? values[middle] : (values[middle - 1] + values[middle]) / 2;
}

function nullableNumber(value: unknown): number | null {
  const next = Number(value);
  return Number.isFinite(next) ? next : null;
}
