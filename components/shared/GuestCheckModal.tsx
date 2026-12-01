"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { ButtonRA } from "@/components/shared/ButtonRA"
import { Label } from "@/components/ui/label"
import { requestOtp, verifyOtp } from "@/lib/api/client"
import { getErrorMessage } from "@/lib/errors"

export function GuestCheckModal({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const [step, setStep] = useState<1 | 2>(1)
  const [email, setEmail] = useState("")
  const [otp, setOtp] = useState("")
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState("")
  const router = useRouter()

  const handleSendOTP = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email) return

    setLoading(true)
    setErrorMsg("")

    try {
      await requestOtp(email)
      setStep(2)
    } catch (error: unknown) {
      setErrorMsg(getErrorMessage(error, "Gagal mengirim kode OTP."))
    } finally {
      setLoading(false)
    }
  }

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault()
    if (otp.length !== 6) return

    setLoading(true)
    setErrorMsg("")

    try {
      const booking = await verifyOtp(email, otp)

      sessionStorage.setItem("guest_booking_data", JSON.stringify(booking))

      setOpen(false)
      setTimeout(() => {
        setStep(1)
        setOtp("")
        setEmail("")
        setErrorMsg("")
      }, 300)
      router.push(`/status-pesanan?order_id=${encodeURIComponent(booking.order_id)}`)
    } catch (error: unknown) {
      setErrorMsg(getErrorMessage(error, "Gagal verifikasi OTP."))
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(val) => {
        setOpen(val)
        if (!val) {
          setTimeout(() => {
            setStep(1)
            setOtp("")
            setEmail("")
            setErrorMsg("")
          }, 300)
        }
      }}
    >
      <DialogTrigger render={<button type="button" className="inline-block" />}>
        {children}
      </DialogTrigger>

      <DialogContent className="bg-sand border-charcoal/10 rounded-[14px] sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="font-display text-charcoal text-2xl tracking-tight">
            {step === 1 ? "Cek Status Pesanan" : "Verifikasi OTP"}
          </DialogTitle>
          <DialogDescription className="text-charcoal/70">
            {step === 1
              ? "Masukkan alamat email yang Anda gunakan saat pemesanan."
              : `Jika ${email} terdaftar, kami sudah mengirim kode 6 digit. Cek inbox atau folder spam.`
            }
          </DialogDescription>
        </DialogHeader>

        {errorMsg && (
          <div className="mx-6 mt-4 p-3 rounded-md bg-red-50 border border-red-200 text-red-600 text-sm">
            {errorMsg}
          </div>
        )}

        {step === 1 ? (
          <form onSubmit={handleSendOTP} className="space-y-4 pt-4">
            <div className="space-y-2">
              <Label htmlFor="email" className="text-charcoal font-medium">Alamat Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                className="border-charcoal/20 focus:border-gold focus:ring-gold bg-white"
                required
              />
            </div>
            <div className="pt-2">
              <ButtonRA type="submit" variant="primary" className="w-full justify-center" disabled={loading}>
                {loading ? "Mengirim..." : "Kirim Kode OTP"}
              </ButtonRA>
            </div>
          </form>
        ) : (
          <form onSubmit={handleVerify} className="space-y-4 pt-4">
            <div className="space-y-4">
              <Label className="text-charcoal font-medium block text-center">Kode OTP (6 digit)</Label>
              <div className="flex gap-2 justify-center" onPaste={(e) => {
                e.preventDefault()
                const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6)
                if (pasted) {
                  setOtp(pasted)
                  const nextIndex = Math.min(pasted.length, 5)
                  document.getElementById(`otp-${nextIndex}`)?.focus()
                }
              }}>
                {[0, 1, 2, 3, 4, 5].map((index) => {
                  const val = otp[index] || ""
                  return (
                    <input
                      key={index}
                      id={`otp-${index}`}
                      type="text"
                      inputMode="numeric"
                      maxLength={1}
                      value={val}
                      className="w-12 h-14 text-center text-2xl font-bold bg-white border-2 border-charcoal/10 rounded-xl focus:border-gold focus:ring-4 focus:ring-gold/20 outline-none transition-all text-charcoal shadow-sm"
                      onChange={(e) => {
                        const char = e.target.value.replace(/\D/g, "")
                        if (!char && !e.target.value) return
                        
                        const newOtp = otp.split("")
                        newOtp[index] = char.slice(-1)
                        setOtp(newOtp.join("").slice(0, 6))
                        
                        if (char && index < 5) {
                          document.getElementById(`otp-${index + 1}`)?.focus()
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Backspace") {
                          const newOtp = otp.split("")
                          if (newOtp[index]) {
                            newOtp[index] = ""
                            setOtp(newOtp.join(""))
                          } else if (index > 0) {
                            newOtp[index - 1] = ""
                            setOtp(newOtp.join(""))
                            document.getElementById(`otp-${index - 1}`)?.focus()
                          }
                        } else if (e.key === "ArrowLeft" && index > 0) {
                          document.getElementById(`otp-${index - 1}`)?.focus()
                        } else if (e.key === "ArrowRight" && index < 5) {
                          document.getElementById(`otp-${index + 1}`)?.focus()
                        }
                      }}
                    />
                  )
                })}
              </div>
            </div>
            <div className="pt-2">
              <ButtonRA type="submit" variant="primary" className="w-full justify-center" disabled={loading}>
                {loading ? "Memverifikasi..." : "Verifikasi & Lihat Pesanan"}
              </ButtonRA>
            </div>
            <div className="text-center">
              <button
                type="button"
                onClick={() => {
                  setStep(1)
                  setErrorMsg("")
                }}
                className="text-sm text-charcoal/60 hover:text-charcoal underline"
              >
                Kembali ke pengisian email
              </button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
