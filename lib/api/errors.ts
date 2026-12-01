import { NextResponse } from "next/server"
import { ZodError } from "zod"
import { AppError } from "@/lib/errors"

export function handleApiError(error: unknown): NextResponse {
  if (error instanceof ZodError) {
    return NextResponse.json(
      { error: error.issues[0]?.message ?? "Input tidak valid." },
      { status: 400 }
    )
  }

  if (error instanceof AppError) {
    return NextResponse.json({ error: error.message }, { status: error.status })
  }

  console.error("Unhandled API error:", error)
  return NextResponse.json(
    { error: "Terjadi kesalahan server." },
    { status: 500 }
  )
}