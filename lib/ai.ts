import type { AiIdentification } from "./types";

const fallbackBrands = [
  "Nike", "Adidas", "Carhartt", "Columbia", "Patagonia", "The North Face", "Rawgear", "Comfort Colors",
  "Assholes Live Forever", "Last Call Co", "Kill Crew", "Levi's", "Wrangler", "Harley-Davidson", "Lululemon"
];

export function mockAnalyzeImage(manualNote: string): AiIdentification {
  const text = manualNote.toLowerCase();
  const brand = fallbackBrands.find((item) => text.includes(item.toLowerCase())) ?? guessBrand(manualNote);
  const itemType = text.includes("short") ? "Shorts" : text.includes("hoodie") ? "Hoodie" : text.includes("shoe") ? "Shoes" : text.includes("jean") ? "Jeans" : text.includes("jacket") ? "Jacket" : "T-Shirt";
  const size = manualNote.match(/\b(XXL|XL|L|M|S|XS|\d{2}x\d{2}|\d{2})\b/i)?.[1]?.toUpperCase() ?? "Not visible";
  const color = inferColor(text);
  const department = text.includes("women") ? "Women" : text.includes("kids") ? "Kids" : text.includes("unisex") ? "Unisex Adults" : "Men / Unisex";
  const material = text.includes("wool") ? "Wool" : text.includes("linen") ? "Linen" : text.includes("poly") ? "Polyester" : text.includes("cotton") ? "Cotton" : "Not visible";
  const terms = makeTerms({ brand, itemType, size, color, manualNote });

  return {
    brand,
    itemType,
    department,
    size,
    color,
    material,
    modelLine: manualNote.match(/["']([^"']{3,70})["']/)?.[1] ?? "Not visible",
    conditionNotes: text.includes("new") ? "Looks or was described as near-new; verify tags and wear." : "Condition not fully verified from mock mode; inspect stains, holes, pilling, odors, and graphic cracking.",
    authenticityNotes: "Mock mode: verify tags, stitching, fabric quality, logo placement, RN/style numbers, and any suspicious misspellings.",
    resaleNotes: "Use the generated queries for comps and enter manual sold data if eBay sold/completed data is unavailable.",
    confidenceScore: manualNote.trim() ? 74 : 48,
    suggestedSearchTerms: terms
  };
}

export async function analyzeWithOpenAiVision(imageBase64: string | null, manualNote: string): Promise<AiIdentification> {
  if (!process.env.OPENAI_API_KEY || !imageBase64) return mockAnalyzeImage(manualNote);

  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + process.env.OPENAI_API_KEY,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: "gpt-4.1-mini",
      input: [
        {
          role: "user",
          content: [
            {
              type: "input_text",
              text: "Identify this clothing resale item. Return compact JSON with brand, itemType, department, size, color, material, modelLine, conditionNotes, authenticityNotes, resaleNotes, confidenceScore, suggestedSearchTerms array. Do not invent details; say Not visible when unsure. Note from reseller: " + manualNote
            },
            { type: "input_image", image_url: imageBase64 }
          ]
        }
      ],
      text: { format: { type: "json_object" } }
    })
  });

  if (!response.ok) return mockAnalyzeImage(manualNote);
  const data = await response.json();
  const raw = data.output_text ?? data.output?.[0]?.content?.[0]?.text;
  if (!raw) return mockAnalyzeImage(manualNote);

  try {
    const parsed = JSON.parse(raw) as Partial<AiIdentification>;
    return {
      brand: parsed.brand || "Unknown Brand",
      itemType: parsed.itemType || "Unknown Item",
      department: parsed.department || "Not visible",
      size: parsed.size || "Not visible",
      color: parsed.color || "Not visible",
      material: parsed.material || "Not visible",
      modelLine: parsed.modelLine || "Not visible",
      conditionNotes: parsed.conditionNotes || "Please inspect condition manually.",
      authenticityNotes: parsed.authenticityNotes || "No authenticity concerns visible from image alone.",
      resaleNotes: parsed.resaleNotes || "Run comps before buying.",
      confidenceScore: Number(parsed.confidenceScore ?? 70),
      suggestedSearchTerms: Array.isArray(parsed.suggestedSearchTerms) ? parsed.suggestedSearchTerms.slice(0, 5) : makeTerms({ brand: parsed.brand || "Unknown", itemType: parsed.itemType || "Item", size: parsed.size || "", color: parsed.color || "", manualNote })
    };
  } catch {
    return mockAnalyzeImage(manualNote);
  }
}

function guessBrand(note: string): string {
  const words = note.trim().split(/\s+/).slice(0, 3).join(" ");
  return words || "Unknown Brand";
}

function inferColor(text: string): string {
  const colors = ["black", "white", "gray", "grey", "blue", "navy", "red", "green", "olive", "khaki", "tan", "brown", "yellow", "purple", "pink", "orange", "cream"];
  const found = colors.find((color) => text.includes(color));
  return found ? (found === "grey" ? "Gray" : found.charAt(0).toUpperCase() + found.slice(1)) : "Not visible";
}

function makeTerms(input: { brand: string; itemType: string; size: string; color: string; manualNote: string }): string[] {
  const base = [input.brand, input.itemType, input.size, input.color].filter(Boolean).join(" ");
  return [base, [input.brand, input.itemType, "resale"].join(" "), [input.brand, input.color, input.itemType].filter(Boolean).join(" "), input.manualNote.slice(0, 90)]
    .filter((term, index, all) => term.trim() && all.indexOf(term) === index)
    .slice(0, 5);
}
