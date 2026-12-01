import { NextRequest, NextResponse } from "next/server"
import { handleApiError } from "@/lib/api/errors"
import { requestOtp } from "@/lib/services/otp-service"

export async function POST(req: NextRequest) {
  try {
    const requestIp =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null
    const result = await requestOtp(await req.json(), requestIp)
    return NextResponse.json(result)
  } catch (error) {
    return handleApiError(error)
  }
}