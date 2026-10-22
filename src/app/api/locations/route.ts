import { NextResponse } from "next/server";
import { INDIAN_STATES_AND_UTS } from "@/data/locations";

export async function GET() {
  return NextResponse.json({
    success: true,
    data: INDIAN_STATES_AND_UTS,
  });
}
