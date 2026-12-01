export const OTP_TTL_MS = 10 * 60 * 1000
export const OTP_MAX_ATTEMPTS = 5
export const OTP_CODE_PATTERN = /^\d{6}$/

export const OTP_RATE_LIMITS = {
  perMinute: 1,
  perHour: 5,
  perIpPerHour: 20,
} as const

export function getOtpExpiry(now = new Date()): Date {
  return new Date(now.getTime() + OTP_TTL_MS)
}

export function isOtpExpired(expiresAt: string | Date, now = new Date()): boolean {
  return new Date(expiresAt).getTime() <= now.getTime()
}

export function isOtpLocked(attempts: number): boolean {
  return attempts >= OTP_MAX_ATTEMPTS
}

export function isValidOtpFormat(value: string): boolean {
  return OTP_CODE_PATTERN.test(value)
}