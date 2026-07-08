import type { AiIdentification, EbayResearch } from "./types";
import { roundMoney } from "./utils";

export async function researchEbay(item: AiIdentification): Promise<EbayResearch> {
  const query = item.suggestedSearchTerms[0] || [item.brand, item.itemType, item.size].filter(Boolean).join(" ");

  if (!process.env.EBAY_CLIENT_ID || !process.env.EBAY_CLIENT_SECRET) {
    return {
      query,
      source: "unavailable",
      averageSoldPrice: null,
      medianSoldPrice: null,
      activeCompetition: null,
      suggestedListingPrice: null,
      confidenceNote: "eBay API keys are not configured. Sold/completed data is unavailable; enter manual comps."
    };
  }

  try {
    const token = await getEbayAppToken();
    const response = await fetch("https://api.ebay.com/buy/browse/v1/item_summary/search?q=" + encodeURIComponent(query) + "&limit=25", {
      headers: {
        Authorization: "Bearer " + token,
        "X-EBAY-C-MARKETPLACE-ID": "EBAY_US"
      }
    });

    if (!response.ok) throw new Error("eBay Browse API failed");
    const data = await response.json();
    const prices = (data.itemSummaries ?? [])
      .map((item: { price?: { value?: string } }) => Number(item.price?.value))
      .filter((value: number) => Number.isFinite(value) && value > 0)
      .sort((a: number, b: number) => a - b);

    const activeCompetition = Number(data.total ?? prices.length);
    const median = prices.length ? prices[Math.floor(prices.length / 2)] : null;
    const average = prices.length ? prices.reduce((sum: number, value: number) => sum + value, 0) / prices.length : null;

    return {
      query,
      source: "ebay",
      averageSoldPrice: null,
      medianSoldPrice: null,
      activeCompetition,
      suggestedListingPrice: median ? roundMoney(median) : average ? roundMoney(average) : null,
      confidenceNote: "Active eBay listings were fetched. Sold/completed data is not returned by this Browse API scaffold. Enter sold comps manually if needed."
    };
  } catch {
    return {
      query,
      source: "unavailable",
      averageSoldPrice: null,
      medianSoldPrice: null,
      activeCompetition: null,
      suggestedListingPrice: null,
      confidenceNote: "eBay research failed or credentials are not ready. Sold/completed data is unavailable; enter manual comps."
    };
  }
}

async function getEbayAppToken(): Promise<string> {
  const credentials = Buffer.from(process.env.EBAY_CLIENT_ID + ":" + process.env.EBAY_CLIENT_SECRET).toString("base64");
  const response = await fetch("https://api.ebay.com/identity/v1/oauth2/token", {
    method: "POST",
    headers: {
      Authorization: "Basic " + credentials,
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: new URLSearchParams({ grant_type: "client_credentials", scope: "https://api.ebay.com/oauth/api_scope" })
  });
  if (!response.ok) throw new Error("Unable to get eBay token");
  const data = await response.json();
  return data.access_token as string;
}
