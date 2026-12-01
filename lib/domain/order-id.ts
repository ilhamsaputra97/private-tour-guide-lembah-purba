import { randomBytes } from "node:crypto"

export const ORDER_ID_PREFIX = "IPTGLPE-"
export const ORDER_ID_RANDOM_LENGTH = 13

// Random capability: timestamps would let guests enumerate orders.
export function createOrderId(): string {
  const random = randomBytes(8)
    .readBigUInt64BE()
    .toString(36)
    .padStart(ORDER_ID_RANDOM_LENGTH, "0")

  return `${ORDER_ID_PREFIX}${random}`
}