# Lembah Purba Expedition — Booking System

A booking and payment flow for a private tour guide business in Situ Gunung,
Sukabumi. Guests can calculate a trip price, reserve a slot, pay through
Midtrans, receive a PDF invoice, and check their order status with an email OTP.

The project is built as a small, modular monolith. The architecture and its
trade-offs are documented in [docs/architecture.md](docs/architecture.md).

## Features

- Trip cost calculator with private/open trip pricing and small-group fee.
- Server-side price recomputation; the client cannot choose the amount.
- Guest booking form with shared Zod validation.
- Midtrans Snap checkout and Core API webhook verification.
- Idempotent payment status transitions; settled bookings are never downgraded.
- PDF invoice generation and private Supabase Storage with signed URLs.
- Invoice email after a successful settlement update.
- Email OTP for order lookup: bcrypt hash, 10-minute expiry, five attempts,
  per-email and per-IP throttles.
- Public status endpoint that exposes only whitelisted fields.
- WhatsApp confirmation links.
- Responsive landing pages and booking UI.

## Stack

- Next.js 16.3.4 (App Router, Route Handlers, Server Components)
- React 19 and TypeScript
- Tailwind CSS 4
- Supabase Postgres, Storage, and RLS
- Midtrans Snap and Core API
- Nodemailer with Gmail SMTP
- Zod 4, react-hook-form, sonner, @react-pdf/renderer

## Getting started

### 1. Install

```bash
npm install
```

### 2. Create `.env.local`

Create the file in the project root. Do not commit it.

```dotenv
NEXT_PUBLIC_SUPABASE_URL=
SUPABASE_SECRET_KEY=
MIDTRANS_SERVER_KEY=
NEXT_PUBLIC_MIDTRANS_CLIENT_KEY=
MIDTRANS_IS_PRODUCTION=false
EMAIL_USER=
EMAIL_APP_PASSWORD=
NEXT_PUBLIC_WA_ADMIN_NUMBER=
```

- `SUPABASE_SECRET_KEY` is the service-role key. It must stay server-side.
- `MIDTRANS_SERVER_KEY` and `NEXT_PUBLIC_MIDTRANS_CLIENT_KEY` come from the
  Midtrans dashboard. Use the sandbox values while developing.
- `EMAIL_APP_PASSWORD` is a Gmail app password, not the account password.
- `NEXT_PUBLIC_WA_ADMIN_NUMBER` is the WhatsApp number used by the contact
  links.

### 3. Run the database migrations

Open the Supabase SQL Editor and run, in order:

1. `supabase/migrations/001_create_bookings.sql`
2. `supabase/migrations/002_security_hardening.sql`

With the Supabase CLI:

```bash
supabase db push
```

The second migration enables RLS hardening, creates the OTP token table and
atomic attempt function, and makes the invoice bucket private. It depends on
the first migration.

### 4. Start the app

```bash
npm run dev
```

Open `http://localhost:3000`.

For the payment webhook, expose the app through a public tunnel or deploy it,
then set the Midtrans notification URL to:

```text
https://<your-host>/api/payment/notification
```

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Production build |
| `npm start` | Start the production server |
| `npm run lint` | Run ESLint |
| `npm test` | Compile and run unit tests with Node's test runner |

`npm test` requires Node 20 or newer. It compiles `lib/domain`,
`lib/validation`, and `tests` to `.test-dist`, then runs the test files. The
tests do not call Supabase, Midtrans, or email.

## Project structure

```text
app/
  api/
    guest/              # send-otp, verify-otp, status
    payment/            # create-transaction, notification
  booking/              # booking page and success page
  status-pesanan/       # guest order lookup
components/
  home/                 # calculator, reservation form, booking section
  payment/              # payment method, button, status, pending card
lib/
  api/                  # typed browser client + HTTP error mapping
  domain/               # pure types, pricing, payment status, OTP, order ID
  validation/           # shared Zod contracts
  repositories/         # Supabase queries
  services/             # use-case orchestration
  invoice.tsx           # PDF render only
  invoice-storage.ts    # private bucket + signed URL
  mailer.ts             # OTP and invoice email
docs/
  architecture.md
tests/
  *.test.ts
```

The domain layer has no Next.js, Supabase, React, or mail imports. Route
handlers stay thin; services own the flow.

## Security notes

- The Supabase service-role key and Midtrans server key are server-only.
- Public booking responses use a field whitelist; email, WhatsApp, notes, and
  transaction IDs are not returned.
- Order IDs are 64-bit random capabilities, not timestamps.
- OTP codes are stored as bcrypt hashes and are single-use.
- Payment webhooks are verified through Midtrans Core API before any write.
- Payment status updates are conditional on the previous status; the invoice
  email is sent only by the update that wins.
- Invoice files live in a private bucket and are shared through signed URLs.
- Guest names, order IDs, and invoice URLs are HTML-escaped in email templates.

## Known limitations

The system is designed for a small operator. It does not include an admin
dashboard, date-capacity locking, an outbox/queue for invoice email, historical
price snapshots, or integration/E2E tests. These are documented with their
consequences and a scaling path in
[docs/architecture.md](docs/architecture.md#8-failure-modes-and-deliberate-trade-offs).

## Deployment

1. Set the environment variables in the hosting provider.
2. Run both Supabase migrations.
3. Build and deploy the Next.js app.
4. Set the Midtrans notification URL to `/api/payment/notification`.
5. Set `MIDTRANS_IS_PRODUCTION=true` only after sandbox verification.
6. Smoke-test booking, OTP, webhook settlement, invoice download, and status
   lookup before opening the site.

## License

Private project. All rights reserved.