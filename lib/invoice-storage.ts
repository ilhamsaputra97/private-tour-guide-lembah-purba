import { getSupabaseAdmin } from "@/lib/supabase"

export const INVOICE_BUCKET = "invoices"
export const invoiceFileName = (orderId: string) => `invoice-${orderId}.pdf`

// Signed URLs expire; the success page regenerates them.
export async function getInvoiceSignedUrl(orderId: string, expiresIn = 60 * 60 * 24 * 7) {
  const supabaseAdmin = getSupabaseAdmin()
  const { data, error } = await supabaseAdmin.storage
    .from(INVOICE_BUCKET)
    .createSignedUrl(invoiceFileName(orderId), expiresIn)

  if (error || !data) return null
  return data.signedUrl
}