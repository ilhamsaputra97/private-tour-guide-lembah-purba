import { getSupabaseAdmin } from "@/lib/supabase"
import { AppError } from "@/lib/errors"
import {
  BOOKING_ROW_FIELDS,
  PUBLIC_BOOKING_FIELDS,
  type BookingRow,
  type PaymentOption,
  type PaymentStatus,
  type PublicBooking,
  type TripType,
} from "@/lib/domain/booking"

export type NewBooking = {
  order_id: string
  nama: string
  email: string
  wa_number: string
  tanggal_trekking: string
  jumlah_orang: number
  trip_type: TripType
  catatan: string | null
  total_estimasi: number
  payment_option: PaymentOption
  amount_to_pay: number
  payment_status: PaymentStatus
}

export type PaymentStatusPatch = {
  payment_status: PaymentStatus
  midtrans_transaction_id: string | null
  invoice_url?: string
  updated_at: string
}

export async function findLatestBookingByEmail(
  email: string
): Promise<{ id: string; nama: string } | null> {
  const { data, error } = await getSupabaseAdmin()
    .from("bookings")
    .select("id, nama")
    .eq("email", email)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error) throw new AppError("Gagal mengecek database.", 500)
  return data as { id: string; nama: string } | null
}

export async function findBookingByOrderId(
  orderId: string
): Promise<BookingRow | null> {
  const { data, error } = await getSupabaseAdmin()
    .from("bookings")
    .select(BOOKING_ROW_FIELDS)
    .eq("order_id", orderId)
    .maybeSingle()

  if (error) throw new AppError("Gagal mengambil data booking.", 500)
  return data as BookingRow | null
}

export async function findPublicBookingByOrderId(
  orderId: string
): Promise<PublicBooking | null> {
  const { data, error } = await getSupabaseAdmin()
    .from("bookings")
    .select(PUBLIC_BOOKING_FIELDS)
    .eq("order_id", orderId)
    .maybeSingle()

  if (error) throw new AppError("Gagal mengambil detail pesanan.", 500)
  return data as PublicBooking | null
}

export async function findLatestPublicBookingByEmail(
  email: string
): Promise<PublicBooking | null> {
  const { data, error } = await getSupabaseAdmin()
    .from("bookings")
    .select(PUBLIC_BOOKING_FIELDS)
    .eq("email", email)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error) throw new AppError("Gagal mengambil detail pesanan.", 500)
  return data as PublicBooking | null
}

export async function insertBooking(booking: NewBooking): Promise<void> {
  const { error } = await getSupabaseAdmin().from("bookings").insert(booking)
  if (error) throw new AppError("Gagal menyimpan data booking.", 500)
}

// CAS prevents concurrent webhooks from double-sending invoices.
export async function updatePaymentStatusIfCurrent(
  orderId: string,
  currentStatus: PaymentStatus,
  patch: PaymentStatusPatch
): Promise<BookingRow | null> {
  const { data, error } = await getSupabaseAdmin()
    .from("bookings")
    .update(patch)
    .eq("order_id", orderId)
    .eq("payment_status", currentStatus)
    .select(BOOKING_ROW_FIELDS)
    .maybeSingle()

  if (error) throw new AppError("Gagal update status booking.", 500)
  return data as BookingRow | null
}