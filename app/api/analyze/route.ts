import { NextResponse } from "next/server";
import { analyzeWithOpenAiVision } from "@/lib/ai";
import { researchEbay } from "@/lib/ebay";
import { generateListingCopy, priceByPlatform } from "@/lib/listings";
import { makeBuyRecommendation } from "@/lib/pricing";
import { defaultSettings } from "@/lib/settings";

export async function POST(request: Request) {
  const formData = await request.formData();
  const note = String(formData.get("note") ?? "");
  const purchaseCost = Number(formData.get("purchaseCost") ?? defaultSettings.defaultPurchaseCost);
  const file = formData.get("photo");
  let imageBase64: string | null = null;

  if (file instanceof File && file.size > 0) {
    const bytes = Buffer.from(await file.arrayBuffer());
    imageBase64 = "data:" + file.type + ";base64," + bytes.toString("base64");
  }

  const identification = await analyzeWithOpenAiVision(imageBase64, note);
  const ebayResearch = await researchEbay(identification);
  const recommendation = makeBuyRecommendation({
    identification,
    research: ebayResearch,
    purchaseCost,
    shippingEstimate: defaultSettings.defaultShippingEstimate,
    settings: defaultSettings
  });
  const listingCopy = generateListingCopy(identification);
  const platformPrices = priceByPlatform(recommendation.estimatedResalePrice, defaultSettings);

  return NextResponse.json({ identification, ebayResearch, recommendation, listingCopy, platformPrices });
}
