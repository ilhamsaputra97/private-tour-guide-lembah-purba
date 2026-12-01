"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { PaymentStatusBadge } from "@/components/payment/PaymentStatusBadge"
import { fetchPublicBooking, cancelPaymentTransaction } from "@/lib/api/client"
import { isFailed, isPaid } from "@/lib/domain/payment-status"
import { getErrorMessage } from "@/lib/errors"
import { formatRupiah } from "@/lib/utils"
import { buildWaLink } from "@/lib/wa"
import type { PublicBooking } from "@/lib/domain/booking"
import { Clock, XCircle } from "lucide-react"
import { toast } from "sonner"

export function PendingPaymentCard({
  orderId,
  onResolved,
}: {
  orderId: string
  onResolved: () => void
}) {
  const router = useRouter()
  const [booking, setBooking] = useState<PublicBooking | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isCancelling, setIsCancelling] = useState(false)

  async function fetchStatus() {
    let data: PublicBooking | null = null
    try {
      data = await fetchPublicBooking(orderId)
    } catch {
      data = null
    }

    if (!data) {
      // Stale pending order: clear it so the card does not poll forever.
      localStorage.removeItem("rae_pending_order_id")
      onResolved()
      return
    }
    
    setBooking(data)
    setIsLoading(false)

    if (isPaid(data.payment_status)) {
      localStorage.removeItem("rae_pending_order_id")
      onResolved()
      router.push(`/booking/sukses?order_id=${orderId}`)
    }
  }

  useEffect(() => {
    const timeout = setTimeout(fetchStatus, 0)
    const interval = setInterval(() => {
      if (booking?.payment_status === "pending" || !booking) {
        fetchStatus()
      }
    }, 8000)
    return () => {
      clearTimeout(timeout)
      clearInterval(interval)
    }
  }, [booking?.payment_status, orderId])

  function handleNewBooking() {
    localStorage.removeItem("rae_pending_order_id")
    localStorage.removeItem(`snap_token_${orderId}`)
    onResolved()
  }

  async function handleCancel() {
    setIsCancelling(true)

    try {
      const { status } = await cancelPaymentTransaction(orderId)

      if (status === "settlement") {
        toast.error("Pembayaran sudah diterima dan tidak bisa dibatalkan.")
        await fetchStatus()
        return
      }

      handleNewBooking()
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Gagal membatalkan pembayaran."))
    } finally {
      setIsCancelling(false)
    }
  }

  if (isLoading || !booking) {
    return (
      <div className="flex w-full items-center justify-center rounded-[24px] bg-white p-8 text-center shadow-sm md:p-12">
        <Clock className="h-10 w-10 animate-spin text-charcoal/20" />
      </div>
    )
  }

  const status = booking.payment_status
  const paymentFailed = isFailed(status)

  const waLink = buildWaLink({
    nama: booking.nama,
    jumlah: booking.jumlah_orang,
    tanggal: booking.tanggal_trekking,
    paket: booking.trip_type === "private" ? "Private Trip" : "Open Trip",
    total: booking.total_estimasi,
    catatan: `Status Bayar: ${status.toUpperCase()}`,
  })

  return (
    <div className="w-full max-w-[600px] mx-auto rounded-[24px] bg-white p-8 text-center shadow-sm md:p-12">
      <div className="mb-6 flex justify-center">
        {status === "pending" && <Clock className="h-20 w-20 text-amber-500" strokeWidth={1.5} />}
        {paymentFailed && <XCircle className="h-20 w-20 text-red-500" strokeWidth={1.5} />}
      </div>

      <h1 className="mb-2 font-display text-3xl text-charcoal md:text-4xl">
        {status === "pending" ? "Menunggu Pembayaran" : "Pembayaran Gagal"}
      </h1>

      <p className="mb-6 text-[15px] text-charcoal/70">
        Order ID: <span className="font-mono font-bold text-charcoal">{orderId}</span>
      </p>

      <div className="mb-8 flex justify-center">
        <PaymentStatusBadge status={status} />
      </div>

      <div className="mb-8 rounded-[16px] border border-charcoal/10 bg-sand/50 p-6 text-left">
        <h3 className="mb-4 font-bold text-charcoal">Ringkasan Pesanan</h3>
        <div className="flex flex-col gap-3 text-[14px]">
          <div className="flex justify-between border-b border-charcoal/5 pb-2">
            <span className="text-charcoal/60">Nama</span>
            <span className="font-semibold text-charcoal">{booking.nama}</span>
          </div>
          <div className="flex justify-between border-b border-charcoal/5 pb-2">
            <span className="text-charcoal/60">Paket</span>
            <span className="font-semibold capitalize text-charcoal">{booking.trip_type} Trip</span>
          </div>
          <div className="flex justify-between border-b border-charcoal/5 pb-2">
            <span className="text-charcoal/60">Peserta</span>
            <span className="font-semibold text-charcoal">{booking.jumlah_orang} Orang</span>
          </div>
          <div className="flex justify-between border-b border-charcoal/5 pb-2">
            <span className="text-charcoal/60">Opsi Bayar</span>
            <span className="font-semibold uppercase text-charcoal">{booking.payment_option}</span>
          </div>
          <div className="flex justify-between pt-2 text-[16px]">
            <span className="font-bold text-charcoal">Nominal Dibayar</span>
            <span className="font-bold text-gold">{formatRupiah(booking.amount_to_pay)}</span>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        {status === "pending" && (
          <>
            <button
              onClick={() => {
                const token = localStorage.getItem(`snap_token_${orderId}`)
                if (token && window.snap) {
                  window.snap.pay(token, {
                    onSuccess: () => {
                      localStorage.removeItem(`snap_token_${orderId}`)
                      fetchStatus()
                    },
                    onPending: () => fetchStatus(),
                    onError: () => toast.error("Pembayaran gagal, silakan coba lagi.")
                  })
                } else {
                  toast.error("Sesi pembayaran telah kedaluwarsa. Silakan cek email Anda untuk instruksi pembayaran dari Midtrans, atau chat admin.")
                }
              }}
              className="w-full rounded-full bg-charcoal py-4 font-semibold text-sand transition-transform hover:scale-[1.02] active:scale-[0.98]"
            >
              Lanjutkan Pembayaran
            </button>
            <button
              onClick={fetchStatus}
              className="w-full rounded-full border border-charcoal/20 py-4 font-semibold text-charcoal transition-colors hover:bg-charcoal/5"
            >
              Cek Status Sekarang
            </button>
          </>
        )}
        <a
          href={waLink}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full rounded-full bg-gold py-4 font-semibold text-charcoal transition-transform hover:scale-[1.02] active:scale-[0.98] inline-block text-center"
        >
          Chat Admin
        </a>
        {paymentFailed ? (
          <button
            onClick={handleNewBooking}
            className="w-full rounded-full bg-charcoal py-4 font-semibold text-sand transition-transform hover:scale-[1.02] active:scale-[0.98]"
          >
            Buat Booking Baru
          </button>
        ) : (
          <button
            onClick={handleCancel}
            disabled={isCancelling}
            className="w-full rounded-full border border-red-500 py-4 font-semibold text-red-500 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isCancelling ? "Membatalkan..." : "Batal & Buat Booking Baru"}
          </button>
        )}
      </div>
    </div>
  )
}
