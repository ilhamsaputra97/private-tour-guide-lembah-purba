import { NextRequest, NextResponse } from "next/server"
import { handleApiError } from "@/lib/api/errors"
import { createBooking } from "@/lib/services/booking-service"

export async function POST(req: NextRequest) {
  try {
    const result = await createBooking(await req.json())
    return NextResponse.json(result)
  } catch (error) {
    return handleApiError(error)
  }
}