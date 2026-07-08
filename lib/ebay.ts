import type { AiIdentification, EbayComparable, EbayResearch } from "./types";
import { roundMoney } from "./utils";

export async function researchEbay(item: AiIdentification): Promise<EbayResearch> {
  const query = item.suggestedSearchTerms[0] || [item.brand, item.itemType, item.modelOrLine].filter(Boolean).join(" ");

  if (!process.env.EBAY_CLIENT_ID || !process.env.EBAY_CLIENT_SECRET) {
    return unavailable(query, "EBAY_CLIENT_ID and EBAY_CLIENT_SECRET are not configured on the server.");
  }

  try {
    const token = await getEbayAppToken();
    const response = await fetch(
      "https://api.ebay.com/buy/browse/v1/item_summary/search?q=" + encodeURIComponent(query) + "&limit=25",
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
    const median = calculateMedian(prices);
    const average = prices.length ? prices.reduce((sum, value) => sum + value, 0) / prices.length : null;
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
      label: "Active Market Data",
      activeListingCount: Number(data.total ?? prices.length),
      minimumActivePrice: prices.length ? roundMoney(prices[0]) : null,
      maximumActivePrice: prices.length ? roundMoney(prices[prices.length - 1]) : null,
      averageActivePrice: average === null ? null : roundMoney(average),
      medianActivePrice: median === null ? null : roundMoney(median),
      sampleListings,
      suggestedListingPrice: median === null ? (average === null ? null : roundMoney(average)) : roundMoney(median),
      soldDataNote: "Sold comps unavailable from current API route.",
      confidenceNote: prices.length
        ? "Based on current listings returned by eBay Browse API. Active asking prices do not prove sell-through."
        : "eBay returned no priced active listings for this query."
    };
  } catch (error) {
    return unavailable(query, error instanceof Error ? error.message : "Unknown eBay error.");
  }
}

function unavailable(query: string, error: string): EbayResearch {
  return {
    query,
    source: "unavailable",
    label: "Unavailable",
    activeListingCount: null,
    minimumActivePrice: null,
    maximumActivePrice: null,
    averageActivePrice: null,
    medianActivePrice: null,
    sampleListings: [],
    suggestedListingPrice: null,
    soldDataNote: "Sold comps unavailable from current API route.",
    confidenceNote: "eBay active market data is unavailable.",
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
