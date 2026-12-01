import type { PaymentStatus } from "./booking"

export function mapMidtransStatus(
  transactionStatus: string,
  fraudStatus?: string | null
): PaymentStatus {
  if (transactionStatus === "capture" && fraudStatus === "accept") {
    return "settlement"
  }
  if (transactionStatus === "settlement") {
    return "settlement"
  }
  if (transactionStatus === "expire") {
    return "expire"
  }
  if (transactionStatus === "cancel" || transactionStatus === "deny") {
    return "deny"
  }
  return "pending"
}

export function isPaid(status: PaymentStatus): boolean {
  return status === "settlement"
}

export function isFailed(status: PaymentStatus): boolean {
  return status === "expire" || status === "cancel" || status === "deny"
}

// Late or out-of-order webhooks must not downgrade a settled booking.
export function canApplyTransition(
  current: PaymentStatus,
  next: PaymentStatus
): boolean {
  return !(current === "settlement" && next !== "settlement")
}

export function shouldGenerateInvoice(
  current: PaymentStatus,
  next: PaymentStatus
): boolean {
  return next === "settlement" && current !== "settlement"
}