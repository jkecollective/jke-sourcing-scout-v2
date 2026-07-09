import type { AiIdentification } from "./types";

export function identifyFromManualText(manualText: string): AiIdentification {
  const text = manualText.trim();
  const words = text.split(/\s+/).filter(Boolean);
  const brand = words.slice(0, 2).join(" ") || "Unknown";
  return {
    itemCategory: "Manual search",
    itemType: text || "Unknown",
    brand,
    modelOrLine: "Unknown",
    department: "Unknown",
    size: extractSize(text),
    color: "Unknown",
    material: "Unknown",
    visibleText: text || "Unknown",
    styleCodeOrSku: "Unknown",
    conditionNotes: "Manual search only. Inspect condition before buying.",
    confidence: text ? 55 : 0,
    suggestedSearchTerms: buildManualQueries(text)
  };
}

export async function analyzeWithOpenAiVision(imageBase64List: string[], manualNote: string): Promise<AiIdentification> {
  if (!process.env.OPENAI_API_KEY) throw new Error("OPENAI_API_KEY is not configured on the server.");
  if (!imageBase64List.length) throw new Error("A photo is required for AI analysis.");

  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + process.env.OPENAI_API_KEY,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: process.env.OPENAI_VISION_MODEL || "gpt-4.1-mini",
      input: [{
        role: "user",
        content: [
          {
            type: "input_text",
            text: `You are a cost-conscious thrift sourcing assistant for a clothing and hard-goods reseller. Identify the resale item from the supplied photo(s) and manual note. The item may be clothing, shoes, hats, bags, accessories, drinkware/tumblers, electronics, headphones/earbuds, sporting goods, golf gear, toys, home goods, or miscellaneous thrift finds.

Do not default to "t-shirt" or clothing. If unknown, say "Unknown." If an item is not apparel, department and size may be "Not applicable." Read visible brand tags, logos, labels, model numbers, RN numbers, SKU/style codes, size tags, and visible printed text.

Return only JSON with these exact fields:
itemCategory, itemType, brand, modelOrLine, department, size, color, material, visibleText, styleCodeOrSku, conditionNotes, confidence, suggestedSearchTerms.

Rules:
- suggestedSearchTerms must be 3 to 5 strong eBay search queries.
- Include brand + item type + model/line + size/color only when visible or supplied.
- Use the manual note to improve the search, but do not invent details.
- Mention visible flaws or uncertainty in conditionNotes.
- confidence must be an integer from 0 to 100.

Manual note/search text: ${manualNote || "None provided."}`
          },
          ...imageBase64List.map((image) => ({ type: "input_image" as const, image_url: image }))
        ]
      }],
      text: { format: { type: "json_object" } }
    })
  });

  if (!response.ok) {
    const detail = await response.text();
    if (response.status === 429 && detail.toLowerCase().includes("insufficient_quota")) {
      throw new Error("OpenAI quota is out. Add API billing/credits in OpenAI Platform, or turn off AI in Settings and use manual search.");
    }
    throw new Error("OpenAI Vision request failed (" + response.status + "): " + detail.slice(0, 300));
  }

  const data = await response.json();
  const raw = data.output_text ?? data.output?.[0]?.content?.[0]?.text;
  if (!raw) throw new Error("OpenAI returned no analysis.");

  try {
    const parsed = JSON.parse(raw) as Partial<AiIdentification>;
    const suggestedSearchTerms = Array.isArray(parsed.suggestedSearchTerms)
      ? parsed.suggestedSearchTerms.map(String).filter(Boolean).slice(0, 5)
      : [];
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
      confidence: Math.max(0, Math.min(100, Number(parsed.confidence ?? 0))),
      suggestedSearchTerms: suggestedSearchTerms.length ? suggestedSearchTerms : buildManualQueries(manualNote)
    };
  } catch {
    throw new Error("OpenAI returned an invalid structured analysis.");
  }
}

function clean(value: unknown): string {
  return typeof value === "string" && value.trim() ? value.trim() : "Unknown";
}

function buildManualQueries(text: string): string[] {
  const cleaned = text.trim();
  if (!cleaned) return ["thrift resale item"];
  return Array.from(new Set([
    cleaned,
    cleaned + " used",
    cleaned + " preowned",
    cleaned + " mens womens",
    cleaned.replace(/\b(size|sz)\b/gi, "").trim()
  ].filter(Boolean))).slice(0, 5);
}

function extractSize(text: string): string {
  const match = text.match(/\b(XXXL|XXL|XL|L|M|S|XS|\d{1,2}(?:\.\d)?|\d{2}x\d{2})\b/i);
  return match ? match[0].toUpperCase() : "Unknown";
}
