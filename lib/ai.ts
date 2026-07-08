import type { AiIdentification, Recommendation } from "./types";

export async function analyzeWithOpenAiVision(imageBase64: string | null, manualNote: string): Promise<AiIdentification> {
  if (!process.env.OPENAI_API_KEY) throw new Error("OPENAI_API_KEY is not configured on the server.");
  if (!imageBase64) throw new Error("A photo is required for analysis.");

  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + process.env.OPENAI_API_KEY,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: "gpt-4.1-mini",
      input: [{
        role: "user",
        content: [
          {
            type: "input_text",
            text: `You are a general thrift and resale item identification expert. Analyze the actual image, not its filename. The item may be clothing, shoes, a hat, bag, accessory, drinkware/tumbler, electronics, headphones/earbuds, sporting goods, golf gear, toy, home good, or another miscellaneous resale item.

Never default to clothing or "T-Shirt." Examples: an Owala tumbler is Drinkware / Tumbler; Powerbeats Pro are Electronics / Wireless Earbuds; Vans shoes are Shoes / Sneakers. If the item is not apparel, department and size should be "Not applicable." When uncertain, use "Unknown" instead of guessing clothing.

Return only JSON with: itemCategory, itemType, brand, modelOrLine, department, size, color, material, visibleText, styleCodeOrSku, conditionNotes, authenticityNotes, resaleNotes, confidence (integer 0-100), suggestedSearchTerms (3-5 precise eBay queries), and buyRecommendation containing recommendation (BUY, MAYBE, or PASS) plus reasons (2-4 short bullets).

Only report details supported by the image or reseller note. Mention visible wear and limitations honestly. Do not claim authenticity from one image.

Reseller note: ${manualNote || "None provided."}`
          },
          { type: "input_image", image_url: imageBase64 }
        ]
      }],
      text: { format: { type: "json_object" } }
    })
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error("OpenAI Vision request failed (" + response.status + "): " + detail.slice(0, 300));
  }

  const data = await response.json();
  const raw = data.output_text ?? data.output?.[0]?.content?.[0]?.text;
  if (!raw) throw new Error("OpenAI returned no analysis.");

  try {
    const parsed = JSON.parse(raw) as Partial<AiIdentification>;
    const recommendation = parsed.buyRecommendation?.recommendation;
    return {
      itemCategory: clean(parsed.itemCategory),
      itemType: clean(parsed.itemType),
      brand: clean(parsed.brand),
      modelOrLine: clean(parsed.modelOrLine),
      department: clean(parsed.department),
      size: clean(parsed.size),
      color: clean(parsed.color),
      material: clean(parsed.material),
      visibleText: clean(parsed.visibleText),
      styleCodeOrSku: clean(parsed.styleCodeOrSku),
      conditionNotes: parsed.conditionNotes || "Please inspect condition manually.",
      authenticityNotes: parsed.authenticityNotes || "Authenticity cannot be confirmed from the supplied image alone.",
      resaleNotes: parsed.resaleNotes || "Research comparable listings before buying.",
      confidence: Math.max(0, Math.min(100, Number(parsed.confidence ?? 0))),
      suggestedSearchTerms: Array.isArray(parsed.suggestedSearchTerms)
        ? parsed.suggestedSearchTerms.map(String).filter(Boolean).slice(0, 5)
        : [],
      buyRecommendation: {
        recommendation: isRecommendation(recommendation) ? recommendation : "MAYBE",
        reasons: Array.isArray(parsed.buyRecommendation?.reasons)
          ? parsed.buyRecommendation.reasons.map(String).slice(0, 4)
          : ["Research market demand and condition before purchasing."]
      }
    };
  } catch {
    throw new Error("OpenAI returned an invalid structured analysis.");
  }
}

function clean(value: unknown): string {
  return typeof value === "string" && value.trim() ? value.trim() : "Unknown";
}

function isRecommendation(value: unknown): value is Recommendation {
  return value === "BUY" || value === "MAYBE" || value === "PASS";
}
