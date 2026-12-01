import { test } from "node:test"
import assert from "node:assert/strict"
import {
  computeAmountToPay,
  computePriceBreakdown,
  computeTotal,
} from "../lib/domain/pricing"

test("private trip for 2 people includes guide and small-group fees", () => {
  assert.deepEqual(computePriceBreakdown({ jumlah: 2, tripType: "private" }), {
    ticketTotal: 700000,
    guideFee: 300000,
    smallGroupCharge: 100000,
    total: 1100000,
  })
})

test("private trip for 4 people has no small-group charge", () => {
  assert.deepEqual(computePriceBreakdown({ jumlah: 4, tripType: "private" }), {
    ticketTotal: 1400000,
    guideFee: 300000,
    smallGroupCharge: 0,
    total: 1700000,
  })
})

test("open trip has no private fees", () => {
  assert.deepEqual(computePriceBreakdown({ jumlah: 2, tripType: "open" }), {
    ticketTotal: 700000,
    guideFee: 0,
    smallGroupCharge: 0,
    total: 700000,
  })
})

test("computeTotal returns the breakdown total", () => {
  assert.equal(computeTotal({ jumlah: 3, tripType: "private" }), 1450000)
})

test("DP is 30% rounded to the nearest rupiah", () => {
  assert.equal(computeAmountToPay(1100000, "dp"), 330000)
  assert.equal(computeAmountToPay(1000001, "dp"), 300000)
  assert.equal(computeAmountToPay(1000005, "dp"), 300002)
})

test("full payment is the full total", () => {
  assert.equal(computeAmountToPay(1100000, "full"), 1100000)
})