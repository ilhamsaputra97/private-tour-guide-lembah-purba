import type { PaymentOption, TripType } from "./booking"

export const PRICE = {
  ticketPerOrang: 350000,
  privateGuideFee: 300000,
  smallGroupCharge: 100000,
} as const

export const SMALL_GROUP_THRESHOLD = 4
export const DP_RATE = 0.3

export type PriceInput = {
  jumlah: number
  tripType: TripType
}

export type PriceBreakdown = {
  ticketTotal: number
  guideFee: number
  smallGroupCharge: number
  total: number
}

export function computePriceBreakdown(input: PriceInput): PriceBreakdown {
  const ticketTotal = PRICE.ticketPerOrang * input.jumlah
  const guideFee = input.tripType === "private" ? PRICE.privateGuideFee : 0
  const smallGroupCharge =
    input.tripType === "private" && input.jumlah < SMALL_GROUP_THRESHOLD
      ? PRICE.smallGroupCharge
      : 0

  return {
    ticketTotal,
    guideFee,
    smallGroupCharge,
    total: ticketTotal + guideFee + smallGroupCharge,
  }
}

export function computeTotal(input: PriceInput): number {
  return computePriceBreakdown(input).total
}

export function computeAmountToPay(total: number, option: PaymentOption): number {
  return option === "dp" ? Math.round(total * DP_RATE) : total
}