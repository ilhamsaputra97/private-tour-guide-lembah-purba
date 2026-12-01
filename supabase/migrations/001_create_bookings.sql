create table bookings (
  id uuid primary key default gen_random_uuid(),
  order_id text unique not null,          -- Midtrans order_id
  nama text not null,
  wa_number text not null,
  tanggal_trekking date not null,
  jumlah_orang int not null,
  trip_type text not null check (trip_type in ('private', 'open')),
  nationality text not null check (nationality in ('wni', 'wna')),
  day_type text check (day_type in ('weekday', 'weekend')),
  catatan text,
  total_estimasi bigint not null,         -- before payment option
  payment_option text not null check (payment_option in ('dp', 'full')),
  amount_to_pay bigint not null,          -- charged by Midtrans
  payment_status text not null default 'pending'
    check (payment_status in ('pending', 'settlement', 'expire', 'cancel', 'deny')),
  midtrans_transaction_id text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table bookings enable row level security;
-- Service-role writes only. 002 removes the temporary public read below.
create policy "Public can read own booking by order_id"
  on bookings for select using (true);
