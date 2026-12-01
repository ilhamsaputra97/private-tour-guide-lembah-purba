# Architecture

This document describes the design of the Lembah Purba Expedition booking
system: the boundaries, the main flows, the trade-offs, and the parts that are
deliberately small.

## 1. Context and load

The system is a booking and payment flow for a small private-tour operator in
Situ Gunung, Sukabumi. A guest chooses a trip, submits reservation details, pays
through Midtrans, receives a PDF invoice by email, and can later open the order
status page with an email OTP.

Assumed load: **tens of bookings per day**, with short bursts around payment
time. The design optimizes for correctness, low operational cost, and a small
code surface. It is a modular monolith, not a distributed system.

External services:

- **Supabase Postgres** for bookings, OTP tokens, and the private invoice bucket.
- **Midtrans Snap** for payment UI and **Midtrans Core API** for webhook
  verification.
- **Gmail SMTP** through Nodemailer for OTP and invoice email.
- **Next.js** as the HTTP server and rendering layer.

## 2. System context

```mermaid
flowchart LR
  Guest[Guest browser] -->|HTTPS| Next[Next.js App Router]
  Next -->|service-role queries| DB[(Supabase Postgres)]
  Next -->|private bucket + signed URL| Storage[(Supabase Storage)]
  Next -->|Snap create transaction| Midtrans[Midtrans Snap]
  Midtrans -->|payment webhook| Next
  Next -->|Core API verification| Midtrans
  Next -->|SMTP| Mail[Gmail]
  Guest -->|Snap.js| Midtrans
```

## 3. Layers and dependency direction

```mermaid
flowchart TD
  UI[app pages + components] --> Client[lib/api/client]
  Client --> Routes[app/api route handlers]
  Routes --> Services[lib/services]
  Services --> Domain[lib/domain]
  Services --> Repos[lib/repositories]
  Services --> External[Midtrans, mailer, invoice storage]
  Repos --> Supabase[Supabase]
  Services --> Validation[lib/validation]
  Client --> Validation
```

The rule is that dependencies point **inward**:

- `lib/domain` contains pure rules and types. It imports no Next.js, Supabase,
  React, or mail code.
- `lib/validation` contains Zod contracts shared by browser and server.
- `lib/repositories` knows Supabase queries and row shapes. It does not decide
  prices, payment status, or OTP policy.
- `lib/services` orchestrates use cases: validate, call domain rules, call
  repositories and external services, and return a result.
- `app/api` is an HTTP adapter. It parses the request, calls one service, and
  maps errors to HTTP.
- `lib/api/client.ts` is the typed browser adapter. Components do not hand-roll
  `fetch` calls or trust unvalidated JSON.

`lib/errors.ts` is isomorphic. `lib/api/errors.ts` is server-only by convention.

## 4. Main flows

### 4.1 Booking and Snap transaction

```mermaid
sequenceDiagram
  participant B as Browser
  participant R as POST /api/payment/create-transaction
  participant S as booking-service
  participant DB as Supabase
  participant M as Midtrans Snap

  B->>R: reservation data
  R->>S: createBooking(raw body)
  S->>S: Zod validation + price recomputation
  S->>S: createOrderId()
  S->>DB: insert booking (pending)
  S->>M: createTransaction(order_id, amount)
  M-->>S: snap token
  S-->>R: { orderId, snapToken }
  R-->>B: { orderId, snapToken }
  B->>M: window.snap.pay(token)
```

Design notes:

- The client never sets the price. The server recomputes the total from the
  selected trip type and participant count.
- The order ID is a 64-bit random value encoded in base36 with the
  `IPTGLPE-` prefix. It is a capability used by the status page, so a timestamp
  or sequential ID would let someone walk nearby orders.
- The booking is inserted before the Snap call. If Snap fails, the booking
  remains pending and the API returns an upstream error; a retry policy for
  abandoned bookings is a future concern, not part of this design.

### 4.2 OTP and status lookup

```mermaid
sequenceDiagram
  participant B as Browser
  participant O as OTP service
  participant DB as Supabase
  participant E as Gmail
  participant P as Status endpoint

  B->>O: POST send-otp { email }
  O->>DB: find latest booking by email
  alt no booking or rate-limited
    O-->>B: same generic success message
  else eligible
    O->>DB: insert bcrypt(OTP), expires_at
    O->>E: send 6-digit OTP
    O-->>B: generic success message
  end
  B->>O: POST verify-otp { email, otp }
  O->>DB: find active token under attempt limit
  O->>O: bcrypt.compare
  alt wrong
    O->>DB: atomic increment attempt
    O-->>B: 400 OTP salah
  else correct
    O->>DB: delete token
    O->>DB: read public booking fields
    O-->>B: PublicBooking
  end
  B->>P: GET status?order_id=...
  P->>DB: select whitelisted public fields
  P-->>B: PublicBooking or 404
```

Design notes:

- `send-otp` returns the same success response for "not found" and
  "rate-limited". This prevents customer enumeration.
- OTP codes are stored as bcrypt hashes, expire after 10 minutes, and are
  limited to five attempts. The attempt counter is incremented through an
  atomic Postgres function so parallel guesses cannot bypass the lockout.
- The status endpoint returns only `PUBLIC_BOOKING_FIELD_NAMES`. Email, WhatsApp,
  notes, and internal transaction fields are never part of the response.
- The browser receives a `PublicBooking` contract validated with Zod. The same
  type is derived from the full `BookingRow` with `Pick`, so the public
  projection cannot silently drift from the table type.

### 4.3 Webhook, invoice, and email

```mermaid
sequenceDiagram
  participant M as Midtrans
  participant W as POST /api/payment/notification
  participant S as payment-service
  participant DB as Supabase
  participant ST as Storage
  participant E as Gmail

  M->>W: notification body
  W->>S: handlePaymentNotification(body)
  S->>M: Core API verification
  M-->>S: canonical status
  S->>DB: find booking
  S->>S: map status + guard downgrade
  alt transition to settlement
    S->>ST: render + upload invoice PDF
    ST-->>S: signed URL
  end
  S->>DB: conditional update WHERE old status
  alt update won
    S->>E: send invoice email
  end
  S-->>W: { received: true }
```

Design notes:

- The raw webhook body is never trusted. Midtrans Core API verifies the
  notification and returns the canonical status.
- A settled booking cannot be downgraded by a late or out-of-order webhook.
- The conditional update compares the old status. If another delivery already
  changed the row, the update returns no row, so the invoice email is not sent
  twice.
- Invoice rendering (`lib/invoice.tsx`) is separate from storage upload
  (`lib/services/invoice-service.tsx`). The PDF is uploaded to a private bucket
  and the client receives a signed URL with an expiry.
- Email is sent after the update succeeds. `sendInvoiceEmail` logs and swallows
  delivery errors, so a mail outage does not make the webhook fail or cause
  Midtrans to retry a successful status update.

## 5. SOLID mapping

This is a pragmatic application of SOLID, not a full clean-architecture
framework.

| Principle | Where it appears | What it buys |
| --- | --- | --- |
| Single Responsibility | Route handlers parse HTTP only; services orchestrate; repositories query; domain rules are pure; invoice rendering is separate from upload | Each change has one place to go, and the pure parts are testable without Next.js or Supabase |
| Open/Closed | `computePriceBreakdown` and the status policy in `lib/domain` | New pricing components or status rules extend the domain instead of editing every UI and route |
| Liskov Substitution | `PublicBooking = Pick<BookingRow, ...>` | A public projection can be used wherever the public contract is expected without adding fields it must not expose |
| Interface Segregation | `PublicBooking` for guest responses; full `BookingRow` only inside server services | Components cannot accidentally depend on email, WhatsApp, or internal transaction fields |
| Dependency Inversion | Services depend on repository modules and domain types, not on Next.js or raw query code | The dependency direction is inward and the database adapter can be replaced without rewriting business rules |

There are no repository interfaces or dependency-injection containers. There is
exactly one database adapter (Supabase) and one implementation of each service.
Adding an interface with one implementation would add indirection without
buying a second implementation. That is a deliberate YAGNI decision, not an
oversight.

## 6. Data contracts

The public booking fields are defined once:

```ts
PUBLIC_BOOKING_FIELD_NAMES = [
  "order_id",
  "nama",
  "tanggal_trekking",
  "jumlah_orang",
  "trip_type",
  "total_estimasi",
  "amount_to_pay",
  "payment_option",
  "payment_status",
] as const
```

The Supabase select string and the TypeScript type are both derived from that
tuple. Adding a field to the public response requires adding it to the tuple,
which updates the query and the type together.

Zod schemas in `lib/validation` are used by:

- `ReservationForm` for client-side validation.
- `createBookingSchema` in the server before any database write.
- `sendOtpSchema`, `verifyOtpSchema`, and `orderIdSchema` at the guest API
  boundary.
- `lib/api/client.ts` to validate responses before components use them.

## 7. Trust boundaries and security

- **Browser input is untrusted.** Every server write goes through Zod. The server
  recomputes prices; it does not accept a client total.
- **Supabase service role key is server-only.** `getSupabaseAdmin()` is used only
  from server modules. RLS is enabled by the migration; the service role bypasses
  RLS, so route-level field whitelisting is the public-data control.
- **Order ID is a capability.** Possession of `order_id` grants access to the
  public booking fields. It is random, not sequential, and the status endpoint
  exposes no personal contact data.
- **OTP is short-lived and rate-limited.** Hashes only, 10-minute TTL, five
  attempts, per-email and per-IP throttles, atomic increment.
- **Webhook authenticity is verified.** The body is passed to Midtrans Core API;
  the returned status is the source of truth.
- **Invoice files are private.** The bucket is private; guests receive signed
  URLs. The success page regenerates a signed URL for paid bookings.
- **Email HTML is escaped.** Guest names, order IDs, and invoice URLs are
  escaped before interpolation into HTML.
- **Secrets live in environment variables.** `.env.local` is ignored by git.

## 8. Failure modes and deliberate trade-offs

These are known limits, not hidden assumptions.

1. **Invoice and email are inline in the webhook.** If invoice generation fails,
   the error is logged and the booking can still move to settlement without an
   invoice. If email fails, the webhook still succeeds. A production system with
   higher reliability requirements should use an outbox or queue, retry invoice
   generation, and alert on persistent failures. This is the first scaling step.
2. **Prices are current, not historical.** The invoice breakdown is computed from
   the current price configuration, while the total and amount paid come from the
   booking row. If prices change, a historical invoice's line items can disagree
   with its total. The correct long-term fix is to snapshot price components on
   the booking row.
3. **OTP counter failure is logged, not fatal.** The original endpoint behavior is
   preserved: if the atomic counter RPC fails, the request returns "wrong OTP"
   and the token remains. A stricter design would delete the token or fail
   closed on counter errors.
4. **No idempotency key on booking creation.** A double submission can create two
   pending bookings. The client disables the button while loading, but the API
   itself does not deduplicate. A unique request key is the next step if this
   becomes a real problem.
5. **No capacity or date locking.** Two guests can book the same date; there is no
   inventory model. The operator confirms manually. This is acceptable for the
   current scale but would need a capacity table and a transaction if the
   business starts selling out.
6. **Status page polls every 8 seconds.** This is fine for a small operator and
   avoids websockets. Polling should stop when the tab is hidden if load grows.
7. **`server-only` is not enforced by a package.** The project does not have the
   `server-only` dependency. Server modules are separated by folder and import
   discipline. Adding the package would turn an accidental client import into a
   build error.
8. **Tests are unit tests only.** Pricing, payment status, OTP policy, order ID,
   and schema validation are covered. Database queries, Midtrans sandbox flows,
   and email delivery require integration or manual smoke tests.

## 9. Scaling path

The current design is intentionally a monolith. If load or reliability
requirements grow, the order of changes is:

1. Move invoice generation and email delivery to a background job with retries
   and an outbox table.
2. Add an idempotency key or unique constraint for booking creation.
3. Add a capacity/availability table and a transaction that reserves a date.
4. Add observability around webhook failures, invoice failures, and email
   failures.
5. Add an admin surface for manual reconciliation, with authentication and
   role-based access.
6. Only then consider splitting services. The domain and repository boundaries
   already make that split mechanical.

## 10. Testing

```bash
npm test
npx tsc --noEmit
npm run build
npm run lint
```

`npm test` compiles the pure modules and tests to `.test-dist` and runs Node's
built-in test runner. The tests do not touch Supabase, Midtrans, or email.

Manual smoke checks before deployment:

- Booking sandbox: new order ID format, `bookings.email` populated.
- OTP: send, verify, status page opens with `?order_id=`.
- Wrong OTP five times: token locks.
- Webhook sandbox to settlement: invoice exists, email arrives, signed URL works.
- `GET /api/guest/status` does not return email, WhatsApp, or notes.
- A deleted endpoint returns 404 (no abandoned-payment cleanup route).