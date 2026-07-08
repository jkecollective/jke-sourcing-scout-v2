import { NextResponse } from "next/server";
import { analyzeWithOpenAiVision } from "@/lib/ai";
import { researchEbay } from "@/lib/ebay";
import { generateListingCopy, priceByPlatform } from "@/lib/listings";
import { makeBuyRecommendation } from "@/lib/pricing";
import { defaultSettings } from "@/lib/settings";

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const note = String(formData.get("note") ?? "");
    const purchaseCost = Number(formData.get("purchaseCost") ?? defaultSettings.defaultPurchaseCost);
    const file = formData.get("photo");
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ error: "Please take or upload a photo before analyzing." }, { status: 400 });
    }
    if (!file.type.startsWith("image/")) {
      return NextResponse.json({ error: "The uploaded file must be an image." }, { status: 400 });
    }
    if (file.size > 8 * 1024 * 1024) {
      return NextResponse.json({ error: "The image is too large. Please use a photo under 8 MB." }, { status: 413 });
    }
    const bytes = Buffer.from(await file.arrayBuffer());
    const imageBase64 = "data:" + file.type + ";base64," + bytes.toString("base64");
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
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Analysis failed." }, { status: 500 });
  }
}
