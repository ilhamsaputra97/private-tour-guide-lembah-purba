import { createClient } from "@supabase/supabase-js"

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!

// Service-role client. Server-only.
export const getSupabaseAdmin = () => {
  if (!process.env.SUPABASE_SECRET_KEY) {
    throw new Error("Missing SUPABASE_SECRET_KEY environment variable")
  }
  return createClient(supabaseUrl, process.env.SUPABASE_SECRET_KEY)
}