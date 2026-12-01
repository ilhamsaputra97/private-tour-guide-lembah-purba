import { z } from "zod"

export const tripTypeSchema = z.enum(["private", "open"])
export const paymentOptionSchema = z.enum(["dp", "full"])
export const paymentStatusSchema = z.enum([
  "pending",
  "settlement",
  "expire",
  "cancel",
  "deny",
])

export const emailSchema = z
  .string()
  .trim()
  .pipe(z.email("Format email tidak valid"))
export const phoneSchema = z
  .string()
  .trim()
  .min(9, "Nomor WhatsApp tidak valid")
  .max(20, "Nomor WhatsApp terlalu panjang")

function isValidDateString(value: string): boolean {
  const [year, month, day] = value.split("-").map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  )
}

const dateStringSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal tidak valid")
  .refine(isValidDateString, "Tanggal tidak valid")

export const createBookingSchema = z.object({
  nama: z.string().trim().min(2, "Nama minimal 2 karakter").max(100),
  email: emailSchema,
  wa: phoneSchema,
  tanggal: dateStringSchema,
  jumlah: z.coerce.number().int().min(1).max(30),
  tripType: tripTypeSchema,
  catatan: z.string().trim().max(500).optional().nullable(),
  paymentOption: paymentOptionSchema,
})

export type CreateBookingInput = z.infer<typeof createBookingSchema>

export const reservationFormSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(100),
  email: emailSchema,
  whatsapp: phoneSchema,
  date: z.string().min(1, "Pilih tanggal trekking"),
  jumlah: z.number().int().min(1).max(30),
  notes: z.string().trim().max(500).optional(),
})

export type ReservationFormData = z.infer<typeof reservationFormSchema>

export const publicBookingSchema = z.object({
  order_id: z.string(),
  nama: z.string(),
  tanggal_trekking: z.string(),
  jumlah_orang: z.number(),
  trip_type: tripTypeSchema,
  total_estimasi: z.number(),
  amount_to_pay: z.number(),
  payment_option: paymentOptionSchema,
  payment_status: paymentStatusSchema,
})

export const createPaymentResponseSchema = z.object({
  orderId: z.string(),
  snapToken: z.string(),
})