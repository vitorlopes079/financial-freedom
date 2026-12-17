-- One financial goal per user. Planning rates and calculated capital are not stored.

create table public.financial_goals (
  user_id uuid primary key references auth.users (id) on delete cascade,
  base_date date not null,
  monthly_income numeric(15, 2) not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint financial_goals_monthly_income_positive check (monthly_income > 0)
);

comment on table public.financial_goals is
  'Single financial-independence goal per user, in base-date purchasing power.';

create function public.set_financial_goal_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger financial_goals_set_updated_at
before update on public.financial_goals
for each row
execute function public.set_financial_goal_updated_at();

alter table public.financial_goals enable row level security;

create policy "Users can read their own financial goal"
on public.financial_goals
for select
to authenticated
using ((select auth.uid()) = user_id);

create policy "Users can insert their own financial goal"
on public.financial_goals
for insert
to authenticated
with check ((select auth.uid()) = user_id);

create policy "Users can update their own financial goal"
on public.financial_goals
for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

revoke all on table public.financial_goals from public, anon;
grant select, insert, update on table public.financial_goals to authenticated;

revoke all on function public.set_financial_goal_updated_at() from public, anon;
grant execute on function public.set_financial_goal_updated_at() to authenticated;
