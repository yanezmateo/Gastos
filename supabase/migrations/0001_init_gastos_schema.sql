create extension if not exists pgcrypto with schema extensions;

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  timezone text not null default 'America/Montevideo',
  salary_pay_day smallint not null default 1 check (salary_pay_day between 1 and 28),
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.salary_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  amount numeric(12, 2) not null check (amount >= 0),
  currency text not null default 'UYU' check (currency in ('UYU', 'USD')),
  effective_from date not null,
  created_at timestamptz not null default now(),
  unique (user_id, currency, effective_from)
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  slug text not null,
  name text not null,
  color text not null,
  icon text not null default 'tag',
  is_unnecessary boolean not null default false,
  sort_order integer not null default 0,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, slug)
);

create table public.recurring_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  amount numeric(12, 2) not null check (amount > 0),
  currency text not null check (currency in ('UYU', 'USD')),
  category_id uuid references public.categories(id) on delete set null,
  day_of_month smallint not null default 1 check (day_of_month between 1 and 28),
  start_month date not null,
  end_month date,
  is_active boolean not null default true,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid references public.categories(id) on delete set null,
  recurring_rule_id uuid references public.recurring_rules(id) on delete set null,
  amount numeric(12, 2) not null check (amount > 0),
  currency text not null check (currency in ('UYU', 'USD')),
  merchant_raw text,
  merchant_clean text not null,
  normalized_merchant text,
  source text not null check (source in ('apple_pay', 'manual', 'recurring')),
  card_name text,
  notes text,
  occurred_at timestamptz not null default now(),
  month_key date not null,
  idempotency_key text,
  raw_payload jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.merchant_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  normalized_merchant text not null,
  display_name text,
  category_id uuid not null references public.categories(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, normalized_merchant)
);

create table public.webhook_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  label text not null default 'iPhone Principal',
  token_hash text not null unique,
  token_prefix text not null,
  last_used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index salary_history_user_month_idx
  on public.salary_history (user_id, currency, effective_from desc);

create index categories_user_order_idx
  on public.categories (user_id, is_archived, sort_order);

create index recurring_rules_user_active_idx
  on public.recurring_rules (user_id, is_active, start_month);

create index expenses_user_month_occurred_idx
  on public.expenses (user_id, month_key desc, occurred_at desc);

create index expenses_user_uncategorized_idx
  on public.expenses (user_id, month_key)
  where category_id is null;

create unique index expenses_recurring_month_uidx
  on public.expenses (user_id, recurring_rule_id, month_key)
  where recurring_rule_id is not null;

create unique index expenses_idempotency_uidx
  on public.expenses (user_id, idempotency_key)
  where idempotency_key is not null;

create index merchant_rules_user_idx
  on public.merchant_rules (user_id, normalized_merchant);

create index webhook_tokens_user_idx
  on public.webhook_tokens (user_id)
  where revoked_at is null;

alter table public.profiles enable row level security;
alter table public.salary_history enable row level security;
alter table public.categories enable row level security;
alter table public.recurring_rules enable row level security;
alter table public.expenses enable row level security;
alter table public.merchant_rules enable row level security;
alter table public.webhook_tokens enable row level security;

create policy "profiles_select_own" on public.profiles for select to authenticated using ((select auth.uid()) = user_id);
create policy "profiles_insert_own" on public.profiles for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "profiles_update_own" on public.profiles for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "salary_select_own" on public.salary_history for select to authenticated using ((select auth.uid()) = user_id);
create policy "salary_insert_own" on public.salary_history for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "salary_update_own" on public.salary_history for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "salary_delete_own" on public.salary_history for delete to authenticated using ((select auth.uid()) = user_id);

create policy "categories_select_own" on public.categories for select to authenticated using ((select auth.uid()) = user_id);
create policy "categories_insert_own" on public.categories for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "categories_update_own" on public.categories for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "categories_delete_own" on public.categories for delete to authenticated using ((select auth.uid()) = user_id);

create policy "recurring_select_own" on public.recurring_rules for select to authenticated using ((select auth.uid()) = user_id);
create policy "recurring_insert_own" on public.recurring_rules for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "recurring_update_own" on public.recurring_rules for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "recurring_delete_own" on public.recurring_rules for delete to authenticated using ((select auth.uid()) = user_id);

create policy "expenses_select_own" on public.expenses for select to authenticated using ((select auth.uid()) = user_id);
create policy "expenses_insert_own" on public.expenses for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "expenses_update_own" on public.expenses for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "expenses_delete_own" on public.expenses for delete to authenticated using ((select auth.uid()) = user_id);

create policy "merchant_rules_select_own" on public.merchant_rules for select to authenticated using ((select auth.uid()) = user_id);
create policy "merchant_rules_insert_own" on public.merchant_rules for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "merchant_rules_update_own" on public.merchant_rules for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "merchant_rules_delete_own" on public.merchant_rules for delete to authenticated using ((select auth.uid()) = user_id);

create policy "webhook_tokens_select_own" on public.webhook_tokens for select to authenticated using ((select auth.uid()) = user_id);
create policy "webhook_tokens_insert_own" on public.webhook_tokens for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "webhook_tokens_update_own" on public.webhook_tokens for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)))
  on conflict (user_id) do nothing;

  insert into public.categories (user_id, slug, name, color, icon, is_unnecessary, sort_order)
  values
    (new.id, 'supermercado', 'Supermercado', '#5b8c85', 'shopping-cart', false, 1),
    (new.id, 'comida', 'Comida y salidas', '#d98a5f', 'utensils', false, 2),
    (new.id, 'transporte', 'Transporte', '#7a8ea3', 'car', false, 3),
    (new.id, 'hogar', 'Hogar y servicios', '#816729', 'home', false, 4),
    (new.id, 'suscripciones', 'Suscripciones', '#9a8ec2', 'repeat', false, 5),
    (new.id, 'salud', 'Salud', '#6fa89b', 'heart-pulse', false, 6),
    (new.id, 'compras', 'Compras personales', '#c49ba6', 'shopping-bag', false, 7),
    (new.id, 'innecesario', 'Innecesario', '#ff682c', 'sparkles', true, 8),
    (new.id, 'otros', 'Otros', '#868784', 'tag', false, 9)
  on conflict (user_id, slug) do nothing;

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.ingest_apple_pay_expense(
  p_raw_token text,
  p_amount numeric,
  p_currency text,
  p_merchant_raw text,
  p_merchant_clean text,
  p_normalized_merchant text,
  p_card_name text,
  p_occurred_at timestamptz,
  p_month_key date,
  p_idempotency_key text,
  p_raw_payload jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hash text;
  v_token_id uuid;
  v_user_id uuid;
  v_existing_id uuid;
  v_category_id uuid;
  v_rule_display text;
  v_occurred timestamptz;
  v_new_id uuid;
begin
  if p_raw_token is null or length(trim(p_raw_token)) < 16 then
    return jsonb_build_object('ok', false, 'status', 'unauthorized');
  end if;

  if p_amount is null or p_amount <= 0 or p_currency not in ('UYU', 'USD') then
    return jsonb_build_object('ok', false, 'status', 'invalid_payload');
  end if;

  v_hash := encode(extensions.digest(convert_to(trim(p_raw_token), 'utf8'), 'sha256'), 'hex');

  select id, user_id
    into v_token_id, v_user_id
  from public.webhook_tokens
  where token_hash = v_hash
    and revoked_at is null
  limit 1;

  if v_user_id is null then
    return jsonb_build_object('ok', false, 'status', 'unauthorized');
  end if;

  update public.webhook_tokens
  set last_used_at = now()
  where id = v_token_id;

  v_occurred := coalesce(p_occurred_at, now());

  if p_idempotency_key is not null and length(trim(p_idempotency_key)) > 0 then
    select id into v_existing_id
    from public.expenses
    where user_id = v_user_id
      and idempotency_key = p_idempotency_key
    limit 1;

    if v_existing_id is not null then
      return jsonb_build_object('ok', true, 'status', 'duplicate_ignored', 'id', v_existing_id);
    end if;
  end if;

  if p_normalized_merchant is not null and length(p_normalized_merchant) > 0 then
    select id into v_existing_id
    from public.expenses
    where user_id = v_user_id
      and amount = p_amount
      and currency = p_currency
      and normalized_merchant = p_normalized_merchant
      and occurred_at between (v_occurred - interval '90 seconds') and (v_occurred + interval '90 seconds')
    limit 1;

    if v_existing_id is not null then
      return jsonb_build_object('ok', true, 'status', 'duplicate_ignored', 'id', v_existing_id);
    end if;

    select category_id, display_name
      into v_category_id, v_rule_display
    from public.merchant_rules
    where user_id = v_user_id
      and normalized_merchant = p_normalized_merchant
    limit 1;
  end if;

  insert into public.expenses (
    user_id,
    category_id,
    amount,
    currency,
    merchant_raw,
    merchant_clean,
    normalized_merchant,
    source,
    card_name,
    occurred_at,
    month_key,
    idempotency_key,
    raw_payload
  ) values (
    v_user_id,
    v_category_id,
    p_amount,
    p_currency,
    p_merchant_raw,
    coalesce(nullif(trim(v_rule_display), ''), nullif(trim(p_merchant_clean), ''), 'Pago Apple Pay'),
    nullif(trim(p_normalized_merchant), ''),
    'apple_pay',
    nullif(trim(p_card_name), ''),
    v_occurred,
    p_month_key,
    nullif(trim(p_idempotency_key), ''),
    p_raw_payload
  )
  returning id into v_new_id;

  return jsonb_build_object(
    'ok', true,
    'status', 'created',
    'id', v_new_id,
    'category_id', v_category_id
  );
end;
$$;

revoke all on function public.ingest_apple_pay_expense(text, numeric, text, text, text, text, text, timestamptz, date, text, jsonb) from public;
grant execute on function public.ingest_apple_pay_expense(text, numeric, text, text, text, text, text, timestamptz, date, text, jsonb) to anon, authenticated;
