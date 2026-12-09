-- =====================================================================
-- Secret Santa di Famiglia — 007_spesa_divisa.sql
-- Inviti a "Chiedo una mano" su account scelti (da accettare) e lista
-- dei regali divisi con la propria quota. Va eseguito DOPO la 006.
-- Si può rieseguire senza danni.
-- =====================================================================
begin;

create table if not exists public.gift_invites (
  id          uuid primary key default gen_random_uuid(),
  item_id     uuid not null references public.wishlist_items(id) on delete cascade,
  inviter_id  uuid not null references public.profiles(id) on delete cascade,
  invitee_id  uuid not null references public.profiles(id) on delete cascade,
  status      text not null default 'pending' check (status in ('pending','accepted','declined')),
  created_at  timestamptz not null default now(),
  unique (item_id, invitee_id)
);
alter table public.gift_invites enable row level security;
-- nessuna policy: si scrive solo dal server, si legge con le funzioni qui sotto

-- Inviti in attesa per me (chi mi invita e per quale regalo)
create or replace function public.my_invites()
returns table (id uuid, item_id uuid, item_title text, price_chf numeric, owner_name text, inviter_name text)
language sql stable security definer set search_path = public
as $$
  select i.id, i.item_id, w.title, w.price_chf, po.display_name, pi.display_name
  from public.gift_invites i
  join public.wishlist_items w on w.id = i.item_id
  join public.profiles po on po.id = w.owner_id
  join public.profiles pi on pi.id = i.inviter_id
  where i.invitee_id = auth.uid() and i.status = 'pending'
  order by i.created_at desc;
$$;

-- Regali divisi a cui partecipo: la mia quota e i nomi degli altri partecipanti
create or replace function public.my_shares()
returns table (item_id uuid, item_title text, price_chf numeric, owner_name text, my_share numeric, co_givers text[])
language sql stable security definer set search_path = public
as $$
  select w.id, w.title, w.price_chf, po.display_name,
    (select pl.amount_chf from public.pledges pl where pl.item_id = w.id and pl.user_id = auth.uid()),
    array(
      select case when p2.anonymous then 'Anonimo' else pr.display_name end
      from public.pledges p2 join public.profiles pr on pr.id = p2.user_id
      where p2.item_id = w.id and p2.user_id <> auth.uid()
      order by pr.display_name)
  from public.wishlist_items w
  join public.profiles po on po.id = w.owner_id
  where w.kind = 'gift'
    and exists (select 1 from public.pledges pl where pl.item_id = w.id and pl.user_id = auth.uid())
  order by w.title;
$$;

revoke all on function public.my_invites() from public;
revoke all on function public.my_shares() from public;
grant execute on function public.my_invites() to authenticated;
grant execute on function public.my_shares() to authenticated;

commit;
