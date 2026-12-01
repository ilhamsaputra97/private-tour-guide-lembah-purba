import { NextRequest, NextResponse } from "next/server"
import { handleApiError } from "@/lib/api/errors"
import { handlePaymentNotification } from "@/lib/services/payment-service"

export async function POST(req: NextRequest) {
  try {
    const result = await handlePaymentNotification(await req.json())
    return NextResponse.json(result)
  } catch (error) {
    return handleApiError(error)
  }
}