import { z } from "zod"
import { emailSchema, paymentStatusSchema } from "./booking"

export const sendOtpSchema = z.object({
  email: emailSchema,
})

export const verifyOtpSchema = z.object({
  email: emailSchema,
  otp: z.string().trim().regex(/^\d{6}$/, "Kode OTP harus 6 digit"),
})

export const orderIdSchema = z
  .string()
  .trim()
  .min(1, "Order ID wajib disertakan")
  .max(64, "Order ID tidak valid")

export const cancelPaymentSchema = z.object({
  orderId: orderIdSchema,
})

export const cancelPaymentResponseSchema = z.object({
  status: paymentStatusSchema,
})