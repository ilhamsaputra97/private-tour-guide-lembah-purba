"use client"

import { useState } from "react"
import { toast } from "sonner"
import { createPaymentTransaction } from "@/lib/api/client"
import { getErrorMessage } from "@/lib/errors"
import type { PaymentOption } from "@/lib/domain/booking"
import type { CreateBookingInput } from "@/lib/validation/booking"

type SnapCallbacks = {
  onSuccess?: () => void
  onPending?: () => void
  onError?: () => void
  onClose?: () => void
}

declare global {
  interface Window {
    snap?: {
      pay: (token: string, callbacks: SnapCallbacks) => void
    }
  }
}

interface PaymentButtonProps {
  formData: Omit<CreateBookingInput, "paymentOption">
  paymentOption: PaymentOption
}

export function PaymentButton({ formData, paymentOption }: PaymentButtonProps) {
  const [isLoading, setIsLoading] = useState(false)

  const handlePay = async () => {
    setIsLoading(true)

    try {
      const data = await createPaymentTransaction({
        ...formData,
        paymentOption,
      })

      localStorage.setItem("rae_pending_order_id", data.orderId)
      localStorage.setItem(`snap_token_${data.orderId}`, data.snapToken)

      if (!window.snap) {
        toast.error("Pembayaran belum siap. Muat ulang halaman lalu coba lagi.")
        setIsLoading(false)
        return
      }

      window.snap.pay(data.snapToken, {
        onSuccess: () => {
          localStorage.removeItem(`snap_token_${data.orderId}`)
          window.location.reload()
        },
        onPending: () => {
          window.location.reload()
        },
        onError: () => {
          toast.error("Pembayaran gagal, coba lagi ya.")
          setIsLoading(false)
        },
        onClose: () => {
          // Keep the pending order so the card can offer resume or cancel.
          setIsLoading(false)
        },
      })
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Terjadi kesalahan, coba lagi."))
      setIsLoading(false)
    }
  }

  return (
    <div className="mt-4 flex flex-col gap-3">
      <button
        onClick={handlePay}
        disabled={isLoading}
        className="w-full rounded-full bg-gold py-4 text-[16px] font-bold text-charcoal transition-transform hover:scale-[1.02] active:scale-[0.98] disabled:opacity-70 disabled:hover:scale-100"
      >
        {isLoading ? "Memproses..." : "Bayar Sekarang via Midtrans"}
      </button>
      <p className="text-center text-[12px] text-charcoal/50">
        Pembayaran diproses aman oleh Midtrans. Data kamu tidak disimpan di server kami selain untuk keperluan booking.
      </p>
    </div>
  )
}