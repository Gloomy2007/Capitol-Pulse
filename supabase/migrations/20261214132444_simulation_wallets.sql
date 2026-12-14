-- Supabase Auth creates a zero-balance wallet per player.
-- From trusted simulation code only, call post_credits with a stable UUID
-- per event. Use positive whole credits for income and negative for costs.
-- Validate game rules server-side. Never send the service key to a browser.
create table public.wallets (
 user_id uuid primary key references auth.users(id) on delete cascade,
 balance bigint not null default 0 check(balance between 0 and 9007199254740991),
 created_at timestamptz not null default now()
);
create table public.wallet_transactions (
 id uuid primary key,
 user_id uuid not null references public.wallets(user_id) on delete cascade,
 amount bigint not null check(amount <> 0),
 reason text not null check(length(trim(reason)) between 1 and 200),
 balance_after bigint not null,
 created_at timestamptz not null default clock_timestamp()
);
create index wallet_history on public.wallet_transactions(user_id,created_at desc);
alter table public.wallets enable row level security;
alter table public.wallet_transactions enable row level security;
revoke all on public.wallets,public.wallet_transactions from public,anon,authenticated,service_role;
grant select on public.wallets,public.wallet_transactions to authenticated,service_role;
create policy own_wallet on public.wallets for select to authenticated using(user_id=(select auth.uid()));
create policy own_history on public.wallet_transactions for select to authenticated using(user_id=(select auth.uid()));
create schema if not exists private;
create function private.init_wallet() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.wallets(user_id) values(new.id);
 return new;
end $$;
revoke all on function private.init_wallet() from public,anon,authenticated;
create trigger init_wallet after insert on auth.users for each row execute function private.init_wallet();
insert into public.wallets(user_id) select id from auth.users on conflict do nothing;
create function public.post_credits(p_user_id uuid,p_event_id uuid,p_amount bigint,p_reason text)
returns bigint language plpgsql security definer set search_path='' as $$
declare current_balance bigint; prior public.wallet_transactions%rowtype;
begin
 select balance into strict current_balance from public.wallets where user_id=p_user_id for update;
 select * into prior from public.wallet_transactions where id=p_event_id;
 if found then
  if prior.user_id=p_user_id and prior.amount=p_amount and prior.reason=p_reason then return prior.balance_after; end if;
  raise exception 'Conflicting event ID';
 end if;
 current_balance := current_balance+p_amount;
 if current_balance<0 then raise exception 'Insufficient credits'; end if;
 update public.wallets set balance=current_balance where user_id=p_user_id;
 insert into public.wallet_transactions(id,user_id,amount,reason,balance_after) values(p_event_id,p_user_id,p_amount,p_reason,current_balance);
 return current_balance;
end $$;
revoke all on function public.post_credits(uuid,uuid,bigint,text) from public,anon,authenticated;
grant execute on function public.post_credits(uuid,uuid,bigint,text) to service_role;
