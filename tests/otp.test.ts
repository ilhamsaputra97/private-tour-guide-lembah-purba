import { test } from "node:test"
import assert from "node:assert/strict"
import {
  getOtpExpiry,
  isOtpExpired,
  isOtpLocked,
  isValidOtpFormat,
  OTP_MAX_ATTEMPTS,
  OTP_TTL_MS,
} from "../lib/domain/otp"

test("OTP lives for 10 minutes", () => {
  const now = new Date("2026-12-01T10:00:00.000Z")
  assert.equal(OTP_TTL_MS, 600000)
  assert.equal(getOtpExpiry(now).toISOString(), "2026-12-01T10:10:00.000Z")
})

test("OTP expires at the boundary", () => {
  const expiresAt = "2026-12-01T10:10:00.000Z"
  assert.equal(isOtpExpired(expiresAt, new Date("2026-12-01T10:09:59.999Z")), false)
  assert.equal(isOtpExpired(expiresAt, new Date("2026-12-01T10:10:00.000Z")), true)
  assert.equal(isOtpExpired(expiresAt, new Date("2026-12-01T10:10:00.001Z")), true)
})

test("OTP locks at the maximum attempt count", () => {
  assert.equal(isOtpLocked(OTP_MAX_ATTEMPTS - 1), false)
  assert.equal(isOtpLocked(OTP_MAX_ATTEMPTS), true)
  assert.equal(isOtpLocked(OTP_MAX_ATTEMPTS + 1), true)
})

test("OTP format is exactly six digits", () => {
  assert.equal(isValidOtpFormat("123456"), true)
  assert.equal(isValidOtpFormat("12345"), false)
  assert.equal(isValidOtpFormat("1234567"), false)
  assert.equal(isValidOtpFormat("12345a"), false)
})