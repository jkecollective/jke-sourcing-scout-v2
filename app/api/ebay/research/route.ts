import { NextResponse } from "next/server";
import { researchEbay } from "@/lib/ebay";
import type { AiIdentification } from "@/lib/types";

export async function POST(request: Request) {
  const item = (await request.json()) as AiIdentification;
  const research = await researchEbay(item);
  return NextResponse.json(research);
}
