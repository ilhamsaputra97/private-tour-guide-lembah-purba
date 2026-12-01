import {
  createPaymentResponseSchema,
  publicBookingSchema,
  type CreateBookingInput,
} from "@/lib/validation/booking"
import { cancelPaymentResponseSchema } from "@/lib/validation/guest"
import type { PaymentStatus, PublicBooking } from "@/lib/domain/booking"

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number
  ) {
    super(message)
    this.name = "ApiError"
  }
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json()
  } catch {
    return null
  }
}

function readErrorMessage(json: unknown, fallback: string): string {
  if (
    json &&
    typeof json === "object" &&
    "error" in json &&
    typeof (json as { error: unknown }).error === "string"
  ) {
    return (json as { error: string }).error
  }
  return fallback
}

export async function fetchPublicBooking(
  orderId: string
): Promise<PublicBooking> {
  const response = await fetch(
    `/api/guest/status?order_id=${encodeURIComponent(orderId)}`,
    { cache: "no-store" }
  )
  const json = await readJson(response)

  if (!response.ok) {
    throw new ApiError(
      readErrorMessage(json, "Gagal memuat pesanan."),
      response.status
    )
  }

  const parsed = publicBookingSchema.safeParse(
    json && typeof json === "object" && "data" in json
      ? (json as { data: unknown }).data
      : null
  )
  if (!parsed.success) {
    throw new ApiError("Respons server tidak valid.", 500)
  }

  return parsed.data
}

export async function requestOtp(email: string): Promise<void> {
  const response = await fetch("/api/guest/send-otp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  })
  const json = await readJson(response)

  if (!response.ok) {
    throw new ApiError(
      readErrorMessage(json, "Gagal mengirim kode OTP."),
      response.status
    )
  }
}

export async function verifyOtp(
  email: string,
  otp: string
): Promise<PublicBooking> {
  const response = await fetch("/api/guest/verify-otp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, otp }),
  })
  const json = await readJson(response)

  if (!response.ok) {
    throw new ApiError(
      readErrorMessage(json, "Kode OTP salah atau sudah kedaluwarsa."),
      response.status
    )
  }

  const parsed = publicBookingSchema.safeParse(
    json && typeof json === "object" && "data" in json
      ? (json as { data: unknown }).data
      : null
  )
  if (!parsed.success) {
    throw new ApiError("Respons server tidak valid.", 500)
  }

  return parsed.data
}

export async function createPaymentTransaction(
  input: CreateBookingInput
): Promise<{ orderId: string; snapToken: string }> {
  const response = await fetch("/api/payment/create-transaction", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  })
  const json = await readJson(response)

  if (!response.ok) {
    throw new ApiError(
      readErrorMessage(json, "Gagal membuat transaksi pembayaran."),
      response.status
    )
  }

  const parsed = createPaymentResponseSchema.safeParse(json)
  if (!parsed.success) {
    throw new ApiError("Respons server tidak valid.", 500)
  }

  return parsed.data
}

export async function cancelPaymentTransaction(
  orderId: string
): Promise<{ status: PaymentStatus }> {
  const response = await fetch("/api/payment/cancel", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ orderId }),
  })
  const json = await readJson(response)

  if (!response.ok) {
    throw new ApiError(
      readErrorMessage(json, "Gagal membatalkan pembayaran."),
      response.status
    )
  }

  const parsed = cancelPaymentResponseSchema.safeParse(json)
  if (!parsed.success) {
    throw new ApiError("Respons server tidak valid.", 500)
  }

  return parsed.data
}