import { snap } from "@/lib/midtrans"
import { AppError } from "@/lib/errors"
import {
  computeAmountToPay,
  computePriceBreakdown,
} from "@/lib/domain/pricing"
import { createOrderId } from "@/lib/domain/order-id"
import { isPaid } from "@/lib/domain/payment-status"
import { createBookingSchema } from "@/lib/validation/booking"
import {
  findBookingByOrderId,
  findPublicBookingByOrderId,
  insertBooking,
} from "@/lib/repositories/bookings"
import { getInvoiceSignedUrl } from "@/lib/invoice-storage"
import type { BookingRow, PublicBooking } from "@/lib/domain/booking"

export async function createBooking(
  raw: unknown
): Promise<{ orderId: string; snapToken: string }> {
  const input = createBookingSchema.parse(raw)
  const breakdown = computePriceBreakdown(input)
  const amountToPay = computeAmountToPay(breakdown.total, input.paymentOption)
  const orderId = createOrderId()

  await insertBooking({
    order_id: orderId,
    nama: input.nama,
    email: input.email,
    wa_number: input.wa,
    tanggal_trekking: input.tanggal,
    jumlah_orang: input.jumlah,
    trip_type: input.tripType,
    catatan: input.catatan ?? null,
    total_estimasi: breakdown.total,
    payment_option: input.paymentOption,
    amount_to_pay: amountToPay,
    payment_status: "pending",
  })

  try {
    const transaction = await snap.createTransaction({
      transaction_details: {
        order_id: orderId,
        gross_amount: amountToPay,
      },
      customer_details: {
        first_name: input.nama,
        email: input.email,
        phone: input.wa,
      },
      item_details: [
        {
          id: input.tripType,
          price: amountToPay,
          quantity: 1,
          name: `${input.tripType === "private" ? "Private" : "Open"} Trip - ${input.jumlah} orang (${input.paymentOption === "dp" ? "DP 30%" : "Lunas"})`,
        },
      ],
    })

    return { snapToken: transaction.token, orderId }
  } catch (error) {
    console.error("Snap createTransaction failed:", error)
    throw new AppError("Gagal membuat transaksi pembayaran.", 502)
  }
}

export async function getPublicBooking(
  orderId: string
): Promise<PublicBooking | null> {
  return findPublicBookingByOrderId(orderId)
}

export async function getBookingForSuccessPage(
  orderId: string
): Promise<{ booking: BookingRow; invoiceUrl: string | null } | null> {
  const booking = await findBookingByOrderId(orderId)
  if (!booking) return null

  const invoiceUrl = isPaid(booking.payment_status)
    ? await getInvoiceSignedUrl(orderId)
    : null

  return { booking, invoiceUrl }
}