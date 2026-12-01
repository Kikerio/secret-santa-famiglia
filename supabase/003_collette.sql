-- =====================================================================
-- Secret Santa di Famiglia — 003_collette.sql
-- Card "colletta" (es. la moto: totale, quanto si ha già, quanto promettono
-- gli altri) e regali da dividere in più persone ("Chiedo una mano").
-- Il proprietario della lista non vede mai i contributi.
-- L'app tiene solo il conto: nessun pagamento passa da qui.
-- Richiede la 002. Non cancella nessun dato. Si può rieseguire.
-- Come usarlo: Supabase → SQL Editor → New query → incolla tutto → Run.
-- =====================================================================
begin;

do $$ begin
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'wishlist_items' and column_name = 'kind') then
    raise exception 'Esegui prima 002_regali_contanti_famiglie.sql';
  end if;
end $$;

-- La colletta è una riga della lista: price_chf = totale da raggiungere.
alter table public.wishlist_items add column if not exists saved_chf numeric(10,2) not null default 0;
alter table public.wishlist_items drop constraint if exists wishlist_kind_check;
alter table public.wishlist_items add constraint wishlist_kind_check check (kind in ('gift','cash','pot'));
alter table public.wishlist_items drop constraint if exists wishlist_saved_check;
alter table public.wishlist_items add constraint wishlist_saved_check check (saved_chf >= 0);
alter table public.wishlist_items drop constraint if exists wishlist_pot_check;
alter table public.wishlist_items add constraint wishlist_pot_check
  check (kind <> 'pot' or (price_chf is not null and price_chf > 0));

-- Un contributo per persona su ogni colletta o regalo diviso (modificabile).
create table if not exists public.pledges (
  item_id     uuid not null references public.wishlist_items(id) on delete cascade,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  amount_chf  numeric(10,2) not null check (amount_chf > 0 and amount_chf < 100000),
  anonymous   boolean not null default false,
  created_at  timestamptz not null default now(),
  primary key (item_id, user_id)
);

alter table public.pledges enable row level security;

-- Si può contribuire: a una colletta, oppure a un regalo che non ha ancora
-- nessuno, che ho prenotato io, o che si sta già dividendo.
-- Per il proprietario risponde sempre "no" (così non scopre nulla).
create or replace function public.item_can_pledge(p_item uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((
    select w.owner_id <> auth.uid() and (
      w.kind = 'pot'
      or (w.kind = 'gift' and (
        not exists (select 1 from public.claims c where c.item_id = w.id and c.claimer_id <> auth.uid())
        or exists (select 1 from public.pledges pl where pl.item_id = w.id))))
    from public.wishlist_items w where w.id = p_item and auth.uid() is not null), false)
$$;
revoke all on function public.item_can_pledge(uuid) from public, anon;
grant execute on function public.item_can_pledge(uuid) to authenticated;

-- Nella tabella ognuno legge e modifica solo il PROPRIO contributo.
drop policy if exists pledges_select on public.pledges;
create policy pledges_select on public.pledges for select to authenticated
  using (user_id = auth.uid() and public.item_owner(item_id) is distinct from auth.uid());
drop policy if exists pledges_insert on public.pledges;
create policy pledges_insert on public.pledges for insert to authenticated
  with check (user_id = auth.uid() and public.item_can_pledge(item_id));
drop policy if exists pledges_update on public.pledges;
create policy pledges_update on public.pledges for update to authenticated
  using (user_id = auth.uid() and public.item_owner(item_id) is distinct from auth.uid())
  with check (user_id = auth.uid() and public.item_can_pledge(item_id));
drop policy if exists pledges_delete on public.pledges;
create policy pledges_delete on public.pledges for delete to authenticated
  using (user_id = auth.uid());

revoke all on public.pledges from anon;
grant select, insert, update, delete on public.pledges to authenticated;
grant all on public.pledges to service_role;

-- I contributi di tutti, per chi guarda la lista di un'altra persona.
-- Per il proprietario non restituisce niente. Se anonimo, il nome non esce.
create or replace function public.wishlist_pledges(p_owner uuid)
returns table (item_id uuid, amount_chf numeric, anonymous boolean, mine boolean, name text)
language sql stable security definer set search_path = public as $$
  select pl.item_id, pl.amount_chf, pl.anonymous,
         (pl.user_id = auth.uid()),
         case when pl.anonymous and pl.user_id <> auth.uid() then null else p.display_name end
  from public.pledges pl
  join public.wishlist_items w on w.id = pl.item_id
  join public.profiles p on p.id = pl.user_id
  where w.owner_id = p_owner and w.kind in ('pot','gift')
    and auth.uid() is not null
    and w.owner_id <> auth.uid()
  order by pl.created_at
$$;
revoke all on function public.wishlist_pledges(uuid) from public, anon;
grant execute on function public.wishlist_pledges(uuid) to authenticated;

commit;

select '✅ Migrazione 003 eseguita' as risultato;
