alter table public.expenses
  add column if not exists entry_type text not null default 'expense'
  check (entry_type in ('expense', 'income'));
