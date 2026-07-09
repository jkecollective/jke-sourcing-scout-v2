import { NextResponse } from "next/server";
import { analyzeWithOpenAiVision, identifyFromManualText } from "@/lib/ai";
import { researchEbay } from "@/lib/ebay";
import { makeBuyRecommendation } from "@/lib/pricing";
import { defaultSettings } from "@/lib/settings";
import type { ScoutSettings } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const note = String(formData.get("note") ?? "");
    const purchaseCost = Number(formData.get("purchaseCost") ?? defaultSettings.defaultPurchaseCost);
    const settings = parseSettings(String(formData.get("settings") ?? ""));
    const files = formData.getAll("photos").filter((file): file is File => file instanceof File && file.size > 0);

    if (!settings.aiEnabled && !note.trim()) {
      return NextResponse.json({ error: "AI is off. Type a manual search like Nike golf polo XL blue." }, { status: 400 });
    }

    if (settings.aiEnabled && !files.length && !note.trim()) {
      return NextResponse.json({ error: "Take/upload a photo or type manual search text first." }, { status: 400 });
    }

    const identification = settings.aiEnabled && files.length
      ? await analyzeWithOpenAiVision(await filesToDataUrls(files), note)
      : identifyFromManualText(note);

    const ebayResearch = await researchEbay(identification);
    const recommendation = makeBuyRecommendation({
      identification,
      research: ebayResearch,
      purchaseCost,
      settings
    });

    return NextResponse.json({ identification, ebayResearch, recommendation });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Analysis failed." }, { status: 500 });
  }
}

async function filesToDataUrls(files: File[]): Promise<string[]> {
  const usable = files.slice(0, 4);
  const urls: string[] = [];
  for (const file of usable) {
    if (!file.type.startsWith("image/")) throw new Error("Every uploaded file must be an image.");
    if (file.size > 8 * 1024 * 1024) throw new Error("One image is too large. Please use photos under 8 MB.");
    const bytes = Buffer.from(await file.arrayBuffer());
    urls.push("data:" + file.type + ";base64," + bytes.toString("base64"));
  }
  return urls;
}

function parseSettings(raw: string): ScoutSettings {
  if (!raw) return defaultSettings;
  try {
    return { ...defaultSettings, ...(JSON.parse(raw) as Partial<ScoutSettings>) };
  } catch {
    return defaultSettings;
  }
}
