import { test } from "node:test"
import assert from "node:assert/strict"
import {
  createBookingSchema,
  createPaymentResponseSchema,
  publicBookingSchema,
  reservationFormSchema,
} from "../lib/validation/booking"
import {
  orderIdSchema,
  sendOtpSchema,
  verifyOtpSchema,
} from "../lib/validation/guest"

const validBooking = {
  nama: "Budi Santoso",
  email: "budi@example.com",
  wa: "08123456789",
  tanggal: "2026-12-02",
  jumlah: 2,
  tripType: "private",
  catatan: "",
  paymentOption: "full",
}

test("a valid booking passes server validation", () => {
  assert.equal(createBookingSchema.safeParse(validBooking).success, true)
})

test("invalid booking fields are rejected", () => {
  assert.equal(
    createBookingSchema.safeParse({ ...validBooking, email: "not-an-email" })
      .success,
    false
  )
  assert.equal(
    createBookingSchema.safeParse({ ...validBooking, jumlah: 0 }).success,
    false
  )
  assert.equal(
    createBookingSchema.safeParse({ ...validBooking, jumlah: 31 }).success,
    false
  )
  assert.equal(
    createBookingSchema.safeParse({ ...validBooking, tripType: "group" })
      .success,
    false
  )
  assert.equal(
    createBookingSchema.safeParse({ ...validBooking, paymentOption: "half" })
      .success,
    false
  )
  assert.equal(
    createBookingSchema.safeParse({ ...validBooking, tanggal: "2026-02-31" })
      .success,
    false
  )
})

test("reservation form uses the same shared contract", () => {
  assert.equal(
    reservationFormSchema.safeParse({
      name: "Budi Santoso",
      email: "budi@example.com",
      whatsapp: "08123456789",
      date: "2026-12-02",
      jumlah: 2,
      notes: "",
    }).success,
    true
  )
})

test("OTP payloads require a valid email and six digits", () => {
  assert.equal(sendOtpSchema.safeParse({ email: "budi@example.com" }).success, true)
  assert.equal(sendOtpSchema.safeParse({ email: "budi" }).success, false)
  assert.equal(
    verifyOtpSchema.safeParse({ email: "budi@example.com", otp: "123456" })
      .success,
    true
  )
  assert.equal(
    verifyOtpSchema.safeParse({ email: "budi@example.com", otp: "12345" })
      .success,
    false
  )
})

test("order ID is capped at the status endpoint limit", () => {
  assert.equal(orderIdSchema.safeParse("IPTGLPE-abc123").success, true)
  assert.equal(orderIdSchema.safeParse("x".repeat(65)).success, false)
})

test("public booking and payment response contracts parse", () => {
  assert.equal(
    publicBookingSchema.safeParse({
      order_id: "IPTGLPE-abc123",
      nama: "Budi",
      tanggal_trekking: "2026-12-02",
      jumlah_orang: 2,
      trip_type: "private",
      total_estimasi: 1100000,
      amount_to_pay: 1100000,
      payment_option: "full",
      payment_status: "pending",
    }).success,
    true
  )
  assert.equal(
    createPaymentResponseSchema.safeParse({
      orderId: "IPTGLPE-abc123",
      snapToken: "token",
    }).success,
    true
  )
})