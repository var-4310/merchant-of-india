import { NextResponse } from "next/server";
import { SEED_CATEGORIES } from "@/data/categories";

export async function GET() {
  return NextResponse.json({
    success: true,
    data: SEED_CATEGORIES,
  });
}
