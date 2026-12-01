import { renderToBuffer } from "@react-pdf/renderer"
import { InvoiceDocument } from "@/lib/invoice"
import { getSupabaseAdmin } from "@/lib/supabase"
import {
  INVOICE_BUCKET,
  invoiceFileName,
  getInvoiceSignedUrl,
} from "@/lib/invoice-storage"
import type { BookingRow } from "@/lib/domain/booking"

export async function generateAndStoreInvoice(
  booking: BookingRow
): Promise<string> {
  const buffer = await renderToBuffer(<InvoiceDocument booking={booking} />)

  const { error } = await getSupabaseAdmin()
    .storage.from(INVOICE_BUCKET)
    .upload(invoiceFileName(booking.order_id), buffer, {
      contentType: "application/pdf",
      upsert: true,
    })

  if (error) throw error

  const signedUrl = await getInvoiceSignedUrl(
    booking.order_id,
    60 * 60 * 24 * 30
  )
  if (!signedUrl) throw new Error("Gagal membuat signed URL invoice")

  return signedUrl
}