import { NextRequest, NextResponse } from "next/server"
import { handleApiError } from "@/lib/api/errors"
import { verifyOtp } from "@/lib/services/otp-service"

export async function POST(req: NextRequest) {
  try {
    const booking = await verifyOtp(await req.json())
    return NextResponse.json({ success: true, data: booking })
  } catch (error) {
    return handleApiError(error)
  }
}