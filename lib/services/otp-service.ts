import { randomInt } from "node:crypto"
import bcrypt from "bcryptjs"
import { AppError } from "@/lib/errors"
import {
  getOtpExpiry,
  OTP_MAX_ATTEMPTS,
  OTP_RATE_LIMITS,
} from "@/lib/domain/otp"
import { sendOtpSchema, verifyOtpSchema } from "@/lib/validation/guest"
import {
  findLatestBookingByEmail,
  findLatestPublicBookingByEmail,
} from "@/lib/repositories/bookings"
import {
  countRecentOtpByEmail,
  countRecentOtpByIp,
  deleteOtpToken,
  findActiveOtp,
  incrementOtpAttempt,
  insertOtpToken,
} from "@/lib/repositories/otp-tokens"
import { sendOTP } from "@/lib/mailer"
import type { PublicBooking } from "@/lib/domain/booking"

const ACCEPTED = {
  success: true,
  message:
    "Jika email tersebut terdaftar, kode OTP sudah dikirim. Silakan cek inbox Anda.",
}

export async function requestOtp(
  raw: unknown,
  requestIp: string | null
): Promise<typeof ACCEPTED> {
  const { email } = sendOtpSchema.parse(raw)
  const booking = await findLatestBookingByEmail(email)

  // Same response for missing and throttled emails prevents enumeration.
  if (!booking) return ACCEPTED

  const now = new Date()
  const hourAgo = new Date(now.getTime() - 3_600_000)
  const minuteAgo = new Date(now.getTime() - 60_000)

  const [lastMinute, lastHour, lastHourFromIp] = await Promise.all([
    countRecentOtpByEmail(email, minuteAgo),
    countRecentOtpByEmail(email, hourAgo),
    requestIp ? countRecentOtpByIp(requestIp, hourAgo) : Promise.resolve(0),
  ])

  if (
    lastMinute > 0 ||
    lastHour >= OTP_RATE_LIMITS.perHour ||
    lastHourFromIp >= OTP_RATE_LIMITS.perIpPerHour
  ) {
    return ACCEPTED
  }

  const otpCode = randomInt(100000, 1000000).toString()
  const otpHash = await bcrypt.hash(otpCode, 10)
  const tokenId = await insertOtpToken({
    email,
    otpHash,
    expiresAt: getOtpExpiry(now).toISOString(),
    requestIp,
  })

  try {
    await sendOTP(email, otpCode, booking.nama)
  } catch (mailError) {
    console.error("Gagal mengirim OTP via email:", mailError)
    await deleteOtpToken(tokenId).catch((cleanupError) =>
      console.error("Gagal menghapus OTP setelah email gagal:", cleanupError)
    )
    throw new AppError(
      "Gagal mengirim email OTP. Pastikan email aktif atau coba beberapa saat lagi.",
      500
    )
  }

  return ACCEPTED
}

export async function verifyOtp(raw: unknown): Promise<PublicBooking> {
  const { email, otp } = verifyOtpSchema.parse(raw)
  const token = await findActiveOtp(email, new Date())

  if (!token) {
    throw new AppError("Kode OTP salah atau sudah kedaluwarsa.", 400)
  }

  const isMatch = await bcrypt.compare(otp, token.otp_hash)
  if (!isMatch) {
    try {
      const attempts = await incrementOtpAttempt(token.id)
      if (attempts >= OTP_MAX_ATTEMPTS) {
        await deleteOtpToken(token.id).catch((error) =>
          console.error("Gagal menghapus OTP yang terkunci:", error)
        )
      }
    } catch (error) {
      // Keep wrong-OTP behavior stable if the counter RPC fails.
      console.error("Gagal mencatat percobaan OTP:", error)
    }

    throw new AppError("Kode OTP salah.", 400)
  }

  // Single-use token.
  await deleteOtpToken(token.id)

  const booking = await findLatestPublicBookingByEmail(email)
  if (!booking) {
    throw new AppError("Gagal mengambil detail pesanan.", 500)
  }

  return booking
}