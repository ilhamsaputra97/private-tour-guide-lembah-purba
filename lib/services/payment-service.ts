import { coreApi } from "@/lib/midtrans"
import { AppError } from "@/lib/errors"
import {
  canApplyTransition,
  mapMidtransStatus,
  shouldGenerateInvoice,
} from "@/lib/domain/payment-status"
import {
  findBookingByOrderId,
  updatePaymentStatusIfCurrent,
} from "@/lib/repositories/bookings"
import { generateAndStoreInvoice } from "@/lib/services/invoice-service"
import { sendInvoiceEmail } from "@/lib/mailer"
import type { PaymentStatus } from "@/lib/domain/booking"

type MidtransStatusResponse = {
  order_id?: string
  transaction_status: string
  fraud_status?: string | null
  transaction_id?: string
}

// midtrans-client ships incomplete typings for Core API transaction methods.
type MidtransTransactionClient = {
  cancel(orderId: string): Promise<MidtransStatusResponse>
  status(orderId: string): Promise<MidtransStatusResponse>
}

const transactionClient =
  coreApi.transaction as unknown as MidtransTransactionClient

export async function handlePaymentNotification(
  notification: unknown
): Promise<{ received: true }> {
  // Core API verifies the signature; the raw body is untrusted.
  const statusResponse = (await coreApi.transaction.notification(
    notification
  )) as MidtransStatusResponse
  const { order_id, transaction_status, fraud_status, transaction_id } =
    statusResponse

  if (!order_id) {
    throw new AppError("Order ID tidak ditemukan pada notifikasi.", 500)
  }

  const paymentStatus = mapMidtransStatus(transaction_status, fraud_status)
  const existingBooking = await findBookingByOrderId(order_id)

  if (!existingBooking) {
    console.error("Booking not found for notification:", order_id)
    throw new AppError("Booking tidak ditemukan.", 500)
  }

  if (!canApplyTransition(existingBooking.payment_status, paymentStatus)) {
    return { received: true }
  }

  let invoiceUrl: string | undefined
  if (
    shouldGenerateInvoice(existingBooking.payment_status, paymentStatus)
  ) {
    try {
      invoiceUrl = await generateAndStoreInvoice(existingBooking)
    } catch (error) {
      console.error("Failed to generate invoice:", error)
    }
  }

  // CAS makes the invoice email at-most-once.
  const booking = await updatePaymentStatusIfCurrent(
    order_id,
    existingBooking.payment_status,
    {
      payment_status: paymentStatus,
      midtrans_transaction_id: transaction_id ?? null,
      ...(invoiceUrl ? { invoice_url: invoiceUrl } : {}),
      updated_at: new Date().toISOString(),
    }
  )

  if (!booking) return { received: true }

  if (paymentStatus === "settlement" && invoiceUrl && booking.email) {
    await sendInvoiceEmail(booking.email, booking.nama, order_id, invoiceUrl)
  }

  return { received: true }
}

async function readMidtransStatus(
  orderId: string
): Promise<MidtransStatusResponse | null> {
  try {
    return (await transactionClient.status(
      orderId
    )) as MidtransStatusResponse
  } catch (error) {
    console.error("Midtrans status failed:", error)
    return null
  }
}

async function applyCancellationStatus(
  orderId: string,
  statusResponse: MidtransStatusResponse
): Promise<{ status: PaymentStatus }> {
  const paymentStatus = mapMidtransStatus(
    statusResponse.transaction_status,
    statusResponse.fraud_status
  )

  if (paymentStatus === "settlement") {
    throw new AppError(
      "Pembayaran sudah diterima dan tidak bisa dibatalkan.",
      409
    )
  }

  if (paymentStatus === "pending") {
    throw new AppError("Pembayaran masih aktif. Coba lagi.", 502)
  }

  const updated = await updatePaymentStatusIfCurrent(orderId, "pending", {
    payment_status: paymentStatus,
    midtrans_transaction_id: statusResponse.transaction_id ?? null,
    updated_at: new Date().toISOString(),
  })

  if (!updated) {
    const latest = await findBookingByOrderId(orderId)
    if (latest?.payment_status === "settlement") {
      throw new AppError(
        "Pembayaran sudah diterima dan tidak bisa dibatalkan.",
        409
      )
    }
    return { status: latest?.payment_status ?? paymentStatus }
  }

  return { status: updated.payment_status }
}

export async function cancelPendingPayment(
  orderId: string
): Promise<{ status: PaymentStatus }> {
  const booking = await findBookingByOrderId(orderId)
  if (!booking) throw new AppError("Pesanan tidak ditemukan.", 404)

  if (booking.payment_status === "settlement") {
    throw new AppError(
      "Pembayaran sudah diterima dan tidak bisa dibatalkan.",
      409
    )
  }

  if (booking.payment_status !== "pending") {
    return { status: booking.payment_status }
  }

  let statusResponse: MidtransStatusResponse
  try {
    statusResponse = (await transactionClient.cancel(
      orderId
    )) as MidtransStatusResponse
  } catch (error) {
    console.error("Midtrans cancel failed:", error)
    const current = await readMidtransStatus(orderId)
    if (current) return applyCancellationStatus(orderId, current)
    throw new AppError(
      "Gagal membatalkan pembayaran. Coba lagi atau hubungi admin.",
      502
    )
  }

  return applyCancellationStatus(orderId, statusResponse)
}