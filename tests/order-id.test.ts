import { test } from "node:test"
import assert from "node:assert/strict"
import {
  createOrderId,
  ORDER_ID_PREFIX,
  ORDER_ID_RANDOM_LENGTH,
} from "../lib/domain/order-id"

test("order ID has the expected prefix, length, and alphabet", () => {
  const orderId = createOrderId()
  assert.equal(orderId.length, ORDER_ID_PREFIX.length + ORDER_ID_RANDOM_LENGTH)
  assert.match(orderId, /^IPTGLPE-[0-9a-z]{13}$/)
})

test("order ID is random across a sample", () => {
  const ids = new Set(Array.from({ length: 5000 }, () => createOrderId()))
  assert.equal(ids.size, 5000)
})