import { NextRequest, NextResponse } from "next/server";
import { lookupPincode } from "@/data/pincodes";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const pincode = searchParams.get("pincode");

  if (!pincode) {
    return NextResponse.json(
      { success: false, error: { code: "MISSING_PINCODE", message: "PIN code is required" } },
      { status: 400 }
    );
  }

  const result = lookupPincode(pincode);

  if (!result) {
    return NextResponse.json(
      { success: false, error: { code: "NOT_FOUND", message: "Location not found for given PIN code" } },
      { status: 404 }
    );
  }

  return NextResponse.json({
    success: true,
    data: result,
  });
}
