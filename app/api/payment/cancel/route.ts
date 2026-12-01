import { NextRequest, NextResponse } from "next/server"
import { handleApiError } from "@/lib/api/errors"
import { cancelPendingPayment } from "@/lib/services/payment-service"
import { cancelPaymentSchema } from "@/lib/validation/guest"

export async function POST(req: NextRequest) {
  try {
    const { orderId } = cancelPaymentSchema.parse(await req.json())
    const result = await cancelPendingPayment(orderId)
    return NextResponse.json(result)
  } catch (error) {
    return handleApiError(error)
  }
}