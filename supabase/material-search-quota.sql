-- One-time quota: 20 successful SerpApi searches per Assemblai account.
-- Apply in Supabase SQL Editor before enabling /api/market-search.
create table if not exists public.material_search_usage (
  user_id uuid primary key references public.app_users(id) on delete cascade,
  searches_used integer not null default 0 check (searches_used between 0 and 20),
  updated_at timestamptz not null default now()
);

alter table public.material_search_usage enable row level security;
revoke all on public.material_search_usage from public, anon, authenticated;
grant all on public.material_search_usage to service_role;

create or replace function public.reserve_material_search(p_user_id uuid)
returns table(allowed boolean, searches_used integer)
language plpgsql
security definer
set search_path = public
as $$
declare current_count integer;
begin
  insert into public.material_search_usage(user_id) values (p_user_id)
  on conflict (user_id) do nothing;
  select usage.searches_used into current_count
  from public.material_search_usage as usage
  where usage.user_id = p_user_id
  for update;
  if current_count >= 20 then
    return query select false, current_count;
  else
    update public.material_search_usage as usage
    set searches_used = current_count + 1, updated_at = now()
    where usage.user_id = p_user_id;
    return query select true, current_count + 1;
  end if;
end;
$$;

create or replace function public.refund_material_search(p_user_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.material_search_usage
  set searches_used = greatest(0, searches_used - 1), updated_at = now()
  where user_id = p_user_id;
$$;

revoke all on function public.reserve_material_search(uuid) from public, anon, authenticated;
revoke all on function public.refund_material_search(uuid) from public, anon, authenticated;
grant execute on function public.reserve_material_search(uuid) to service_role;
grant execute on function public.refund_material_search(uuid) to service_role;
