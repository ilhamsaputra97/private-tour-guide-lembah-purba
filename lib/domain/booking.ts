export type TripType = "private" | "open"
export type PaymentOption = "dp" | "full"
export type PaymentStatus = "pending" | "settlement" | "expire" | "cancel" | "deny"

export type BookingRow = {
  id: string
  order_id: string
  nama: string
  email: string | null
  wa_number: string
  tanggal_trekking: string
  jumlah_orang: number
  trip_type: TripType
  catatan: string | null
  total_estimasi: number
  payment_option: PaymentOption
  amount_to_pay: number
  payment_status: PaymentStatus
  midtrans_transaction_id: string | null
  created_at: string
  updated_at: string
  invoice_url: string | null
  guide_name: string | null
}

// Public projection and SQL select list share this tuple.
export const PUBLIC_BOOKING_FIELD_NAMES = [
  "order_id",
  "nama",
  "tanggal_trekking",
  "jumlah_orang",
  "trip_type",
  "total_estimasi",
  "amount_to_pay",
  "payment_option",
  "payment_status",
] as const

export type PublicBooking = Pick<
  BookingRow,
  (typeof PUBLIC_BOOKING_FIELD_NAMES)[number]
>

export const PUBLIC_BOOKING_FIELDS = PUBLIC_BOOKING_FIELD_NAMES.join(", ")

export const BOOKING_ROW_FIELD_NAMES = [
  "id",
  "order_id",
  "nama",
  "email",
  "wa_number",
  "tanggal_trekking",
  "jumlah_orang",
  "trip_type",
  "catatan",
  "total_estimasi",
  "payment_option",
  "amount_to_pay",
  "payment_status",
  "midtrans_transaction_id",
  "created_at",
  "updated_at",
  "invoice_url",
  "guide_name",
] as const

export const BOOKING_ROW_FIELDS = BOOKING_ROW_FIELD_NAMES.join(", ")