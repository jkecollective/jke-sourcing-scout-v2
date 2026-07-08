import type { AiIdentification, ListingCopy, Platform, ScoutSettings } from "./types";
import { platformPrices } from "./pricing";

function cleanTitle(parts: string[]): string {
  return parts.filter(Boolean).join(" ").replace(/\s+/g, " ").slice(0, 80).trim();
}

function keywords(item: AiIdentification): string[] {
  return [item.brand, item.itemType, item.color, item.size, ...item.suggestedSearchTerms.join(" ").split(" ")]
    .map((word) => word.replace(/[^A-Za-z0-9]/g, ""))
    .filter((word, index, all) => word.length > 2 && all.indexOf(word) === index)
    .slice(0, 12);
}

export function generateListingCopy(item: AiIdentification): ListingCopy {
  const title = cleanTitle([item.brand, item.itemType, item.modelOrLine !== "Unknown" ? item.modelOrLine : "", item.size !== "Not applicable" ? item.size : "", item.color, item.material]);
  const keywordLine = keywords(item).join(", ");
  const depopHashtags = keywords(item).slice(0, 5).map((word) => "#" + word);
  const depopDescription = [title, "", item.conditionNotes, "Great for resale, casual wear, or styling depending on fit.", "", depopHashtags.join(" ")].join("\n").slice(0, 999);

  return {
    ebayTitle: title,
    ebayDescription: title + "\n\nCondition:\n" + item.conditionNotes + "\n\nDetails:\n- Category: " + item.itemCategory + "\n- Brand: " + item.brand + "\n- Model/Line: " + item.modelOrLine + "\n- Size: " + item.size + "\n- Color: " + item.color + "\n- Material: " + item.material + "\n- Type: " + item.itemType + "\n- Style/SKU: " + item.styleCodeOrSku + "\n\nFlaws:\nPlease review photos carefully for overall condition.\n\nShipping:\nShips within 1 business day.\n\nKeywords:\n" + keywordLine,
    depopDescription,
    depopHashtags,
    mercariTitle: title.slice(0, 80),
    mercariDescription: title + "\n\n" + item.conditionNotes + "\n\nBrand: " + item.brand + "\nSize: " + item.size + "\nColor: " + item.color + "\nPlease review photos for condition and fit.",
    poshmarkTitle: title.slice(0, 80),
    poshmarkDescription: title + "\n\n" + item.conditionNotes + "\n\nDetails: " + item.brand + " " + item.itemType + ", " + item.size + ", " + item.color + ". Photos show the exact item.",
    vintedTitle: title.slice(0, 80),
    vintedDescription: title + "\n\n" + item.conditionNotes + "\nSize: " + item.size + "\nColor: " + item.color
  };
}

export function priceByPlatform(basePrice: number, settings: ScoutSettings): Record<Platform, number> {
  return platformPrices(basePrice, settings);
}
