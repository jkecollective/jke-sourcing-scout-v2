import { NextResponse } from "next/server";
import { identifyFromManualText } from "@/lib/ai";
import { researchEbay, researchFromManualComps } from "@/lib/ebay";
import { makeBuyRecommendation } from "@/lib/pricing";
import { defaultSettings } from "@/lib/settings";
import type { AiIdentification, EbayResearch, ManualCompInput, ScoutSettings } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as ManualCompInput & {
      settings?: Partial<ScoutSettings>;
      identification?: AiIdentification;
      currentResearch?: EbayResearch;
    };
    const settings = { ...defaultSettings, ...(body.settings ?? {}) };
    const query = String(body.query ?? "").trim();
    if (!query) {
      return NextResponse.json({ error: "Type a search first, like Nike golf polo XL blue." }, { status: 400 });
    }

    const identification = body.identification ?? identifyFromManualText(query);
    const hasManualSold = Boolean(body.manualSoldComps?.length) || body.soldListingCount !== undefined || body.averageSoldPrice !== undefined || body.medianSoldPrice !== undefined;
    const ebayResearch = hasManualSold ? researchFromManualComps({ ...body, currentResearch: body.currentResearch }) : await researchEbay(query);
    const recommendation = makeBuyRecommendation({
      identification,
      research: ebayResearch,
      purchaseCost: Number(body.purchaseCost ?? settings.defaultPurchaseCost),
      settings
    });

    return NextResponse.json({ identification, ebayResearch, recommendation });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "eBay research failed." }, { status: 500 });
  }
}
