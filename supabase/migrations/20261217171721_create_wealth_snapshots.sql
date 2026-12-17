-- Total portfolio market value on a date. Gains are derived and are not stored.

create table public.wealth_snapshots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  amount numeric(15, 2) not null,
  contribution numeric(15, 2) not null default 0,
  withdrawal numeric(15, 2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint wealth_snapshots_amount_non_negative check (amount >= 0),
  constraint wealth_snapshots_contribution_non_negative check (contribution >= 0),
  constraint wealth_snapshots_withdrawal_non_negative check (withdrawal >= 0),
  constraint wealth_snapshots_user_id_date_key unique (user_id, date)
);

comment on table public.wealth_snapshots is
  'One total portfolio value per user and date. Contributions and withdrawals belong to the interval since the previous snapshot.';

create function public.set_wealth_snapshot_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger wealth_snapshots_set_updated_at
before update on public.wealth_snapshots
for each row
execute function public.set_wealth_snapshot_updated_at();

alter table public.wealth_snapshots enable row level security;

create policy "Users can read their own wealth snapshots"
on public.wealth_snapshots
for select
to authenticated
using ((select auth.uid()) = user_id);

create policy "Users can insert their own wealth snapshots"
on public.wealth_snapshots
for insert
to authenticated
with check ((select auth.uid()) = user_id);

create policy "Users can update their own wealth snapshots"
on public.wealth_snapshots
for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "Users can delete their own wealth snapshots"
on public.wealth_snapshots
for delete
to authenticated
using ((select auth.uid()) = user_id);

revoke all on table public.wealth_snapshots from public, anon;
grant select, insert, update, delete on table public.wealth_snapshots to authenticated;

revoke all on function public.set_wealth_snapshot_updated_at() from public, anon;
grant execute on function public.set_wealth_snapshot_updated_at() to authenticated;
