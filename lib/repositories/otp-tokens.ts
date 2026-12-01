import { getSupabaseAdmin } from "@/lib/supabase"
import { AppError } from "@/lib/errors"
import { OTP_MAX_ATTEMPTS } from "@/lib/domain/otp"

export type ActiveOtp = {
  id: string
  otp_hash: string
  attempts: number
}

export async function countRecentOtpByEmail(
  email: string,
  since: Date
): Promise<number> {
  const { count, error } = await getSupabaseAdmin()
    .from("otp_tokens")
    .select("id", { count: "exact", head: true })
    .eq("email", email)
    .gte("created_at", since.toISOString())

  if (error) throw new AppError("Gagal mengecek batas OTP.", 500)
  return count ?? 0
}

export async function countRecentOtpByIp(
  requestIp: string,
  since: Date
): Promise<number> {
  const { count, error } = await getSupabaseAdmin()
    .from("otp_tokens")
    .select("id", { count: "exact", head: true })
    .eq("request_ip", requestIp)
    .gte("created_at", since.toISOString())

  if (error) throw new AppError("Gagal mengecek batas OTP.", 500)
  return count ?? 0
}

export async function insertOtpToken(input: {
  email: string
  otpHash: string
  expiresAt: string
  requestIp: string | null
}): Promise<string> {
  const { data, error } = await getSupabaseAdmin()
    .from("otp_tokens")
    .insert({
      email: input.email,
      otp_hash: input.otpHash,
      expires_at: input.expiresAt,
      attempts: 0,
      request_ip: input.requestIp,
    })
    .select("id")
    .single()

  if (error || !data) {
    throw new AppError(
      "Terjadi masalah saat membuat OTP. Silakan coba lagi.",
      500
    )
  }
  return data.id as string
}

export async function findActiveOtp(
  email: string,
  now: Date
): Promise<ActiveOtp | null> {
  const { data, error } = await getSupabaseAdmin()
    .from("otp_tokens")
    .select("id, otp_hash, attempts")
    .eq("email", email)
    .gt("expires_at", now.toISOString())
    .not("otp_hash", "is", null)
    .lt("attempts", OTP_MAX_ATTEMPTS)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error) throw new AppError("Gagal memverifikasi OTP.", 500)
  return data as ActiveOtp | null
}

export async function incrementOtpAttempt(tokenId: string): Promise<number> {
  const { data, error } = await getSupabaseAdmin().rpc(
    "increment_otp_attempt",
    { p_token_id: tokenId }
  )

  if (error) throw new AppError("Gagal mencatat percobaan OTP.", 500)
  return typeof data === "number" ? data : 0
}

export async function deleteOtpToken(tokenId: string): Promise<void> {
  const { error } = await getSupabaseAdmin()
    .from("otp_tokens")
    .delete()
    .eq("id", tokenId)

  if (error) throw new AppError("Gagal menghapus token OTP.", 500)
}