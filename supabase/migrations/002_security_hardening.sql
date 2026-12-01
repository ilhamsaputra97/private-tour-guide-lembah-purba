-- Bookings: service-role access only.
alter table bookings enable row level security;

do $$
declare p record;
begin
  for p in select policyname from pg_policies
    where schemaname = 'public' and tablename = 'bookings'
  loop
    execute format('drop policy %I on public.bookings', p.policyname);
  end loop;
end $$;

-- Columns used by the app.
alter table bookings add column if not exists email text;
alter table bookings add column if not exists invoice_url text;
alter table bookings add column if not exists guide_name text;

-- Legacy columns; not written by the app.
alter table bookings drop column if exists nationality;
alter table bookings drop column if exists day_type;

-- OTP tokens: hashes only, no public policies.
create table if not exists otp_tokens (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  otp_hash text not null,
  expires_at timestamptz not null,
  attempts int not null default 0,
  request_ip text,
  created_at timestamptz not null default now()
);

alter table otp_tokens add column if not exists attempts int not null default 0;
alter table otp_tokens add column if not exists request_ip text;
alter table otp_tokens add column if not exists otp_hash text;

-- Migrate away from plaintext OTP codes.
alter table otp_tokens drop column if exists otp_code;
delete from otp_tokens where otp_hash is null;

create index if not exists otp_tokens_email_created_idx
  on otp_tokens (email, created_at desc);

alter table otp_tokens enable row level security;

do $$
declare p record;
begin
  for p in select policyname from pg_policies
    where schemaname = 'public' and tablename = 'otp_tokens'
  loop
    execute format('drop policy %I on public.otp_tokens', p.policyname);
  end loop;
end $$;

-- Atomic increment prevents parallel guesses from bypassing the lockout.
create or replace function increment_otp_attempt(p_token_id uuid)
returns int
language plpgsql
as $$
declare
  v_attempts int;
begin
  update otp_tokens
     set attempts = attempts + 1
   where id = p_token_id
  returning attempts into v_attempts;
  return coalesce(v_attempts, 0);
end;
$$;

revoke all on function increment_otp_attempt(uuid) from public, anon, authenticated;
grant execute on function increment_otp_attempt(uuid) to service_role;

-- Invoices: private bucket, signed URLs only.
insert into storage.buckets (id, name, public)
values ('invoices', 'invoices', false)
on conflict (id) do update set public = false;

do $$
declare p record;
begin
  for p in
    select policyname
    from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and (
        coalesce(qual, '') like '%invoices%'
        or coalesce(with_check, '') like '%invoices%'
      )
  loop
    execute format('drop policy %I on storage.objects', p.policyname);
  end loop;
end $$;