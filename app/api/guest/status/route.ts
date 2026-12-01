import { NextRequest, NextResponse } from "next/server"
import { AppError } from "@/lib/errors"
import { handleApiError } from "@/lib/api/errors"
import { getPublicBooking } from "@/lib/services/booking-service"
import { orderIdSchema } from "@/lib/validation/guest"

export async function GET(req: NextRequest) {
  try {
    const orderId = new URL(req.url).searchParams.get("order_id")
    if (!orderId) throw new AppError("Order ID wajib disertakan.", 400)

    const booking = await getPublicBooking(orderIdSchema.parse(orderId))
    if (!booking) throw new AppError("Pesanan tidak ditemukan.", 404)

    return NextResponse.json({ success: true, data: booking })
  } catch (error) {
    return handleApiError(error)
  }
}