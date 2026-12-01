import { test } from "node:test"
import assert from "node:assert/strict"
import {
  canApplyTransition,
  isFailed,
  isPaid,
  mapMidtransStatus,
  shouldGenerateInvoice,
} from "../lib/domain/payment-status"

test("Midtrans capture with accepted fraud status settles", () => {
  assert.equal(mapMidtransStatus("capture", "accept"), "settlement")
})

test("Midtrans capture without acceptance stays pending", () => {
  assert.equal(mapMidtransStatus("capture", "challenge"), "pending")
  assert.equal(mapMidtransStatus("capture"), "pending")
})

test("Midtrans statuses map to the stored statuses", () => {
  assert.equal(mapMidtransStatus("settlement"), "settlement")
  assert.equal(mapMidtransStatus("expire"), "expire")
  assert.equal(mapMidtransStatus("cancel"), "deny")
  assert.equal(mapMidtransStatus("deny"), "deny")
  assert.equal(mapMidtransStatus("pending"), "pending")
  assert.equal(mapMidtransStatus("unknown"), "pending")
})

test("paid and failed predicates", () => {
  assert.equal(isPaid("settlement"), true)
  assert.equal(isPaid("pending"), false)
  assert.equal(isFailed("expire"), true)
  assert.equal(isFailed("cancel"), true)
  assert.equal(isFailed("deny"), true)
  assert.equal(isFailed("settlement"), false)
})

test("a settled booking cannot be downgraded", () => {
  assert.equal(canApplyTransition("settlement", "pending"), false)
  assert.equal(canApplyTransition("settlement", "expire"), false)
  assert.equal(canApplyTransition("settlement", "settlement"), true)
  assert.equal(canApplyTransition("pending", "settlement"), true)
})

test("invoice is generated only on the transition to settlement", () => {
  assert.equal(shouldGenerateInvoice("pending", "settlement"), true)
  assert.equal(shouldGenerateInvoice("settlement", "settlement"), false)
  assert.equal(shouldGenerateInvoice("pending", "expire"), false)
})