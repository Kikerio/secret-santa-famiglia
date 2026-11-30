-- =====================================================================
-- Secret Santa di Famiglia — 002_regali_contanti_famiglie.sql
-- Prenotazioni anonime, "Preferisco contanti", sottofamiglie,
-- relazioni dedotte e foto dei regali.
-- Non cancella nessun dato. Si può rieseguire senza danni.
-- Come usarlo: Supabase → SQL Editor → New query → incolla tutto → Run.
-- =====================================================================
begin;

-- ---------------------------------------------------------------------
-- 1) PRENOTAZIONI: anonimato
-- ---------------------------------------------------------------------
alter table public.claims add column if not exists anonymous boolean not null default false;

-- Il proprietario non legge nulla. Gli altri leggono la riga solo se non è
-- anonima. Le righe anonime le legge solo chi ha prenotato.
drop policy if exists claims_select on public.claims;
create policy claims_select on public.claims
  for select to authenticated
  using (public.item_owner(item_id) is distinct from auth.uid()
         and (claimer_id = auth.uid() or not anonymous));

-- Stato dei regali di una persona, per chi guarda la sua lista.
-- Per il proprietario non restituisce niente. Con l'anonimato il nome
-- e l'identificativo di chi ha prenotato non escono dal database.
create or replace function public.wishlist_claims(p_owner uuid)
returns table (item_id uuid, status text, anonymous boolean, mine boolean, claimer_name text)
language sql stable security definer set search_path = public as $$
  select c.item_id, c.status, c.anonymous,
         (c.claimer_id = auth.uid()),
         case when c.anonymous and c.claimer_id <> auth.uid() then null else p.display_name end
  from public.claims c
  join public.wishlist_items w on w.id = c.item_id
  join public.profiles p on p.id = c.claimer_id
  where w.owner_id = p_owner
    and auth.uid() is not null
    and w.owner_id <> auth.uid()
$$;
revoke all on function public.wishlist_claims(uuid) from public, anon;
grant execute on function public.wishlist_claims(uuid) to authenticated;

-- Gli eventi di cancellazione in tempo reale non rispettano le regole RLS:
-- le prenotazioni escono dal tempo reale (l'app aggiorna da sola ogni pochi secondi).
do $$ begin
  alter publication supabase_realtime drop table public.claims;
exception when undefined_object then null; when undefined_table then null; end $$;

-- ---------------------------------------------------------------------
-- 2) "PREFERISCO CONTANTI": una riga speciale nella lista
-- ---------------------------------------------------------------------
alter table public.wishlist_items add column if not exists kind text not null default 'gift';
alter table public.wishlist_items add column if not exists cash_only boolean not null default false;
alter table public.wishlist_items drop constraint if exists wishlist_kind_check;
alter table public.wishlist_items add constraint wishlist_kind_check check (kind in ('gift','cash'));
create unique index if not exists wishlist_one_cash on public.wishlist_items (owner_id) where kind = 'cash';

-- ---------------------------------------------------------------------
-- 3) SOTTOFAMIGLIE
-- ---------------------------------------------------------------------
create table if not exists public.family_groups (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(btrim(name)) between 1 and 40),
  created_by  uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now()
);
create unique index if not exists family_groups_name on public.family_groups (lower(btrim(name)));

create table if not exists public.family_group_members (
  group_id   uuid not null references public.family_groups(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

alter table public.family_groups        enable row level security;
alter table public.family_group_members enable row level security;

drop policy if exists fg_select on public.family_groups;
create policy fg_select on public.family_groups for select to authenticated using (true);
drop policy if exists fg_insert on public.family_groups;
create policy fg_insert on public.family_groups for insert to authenticated with check (created_by = auth.uid());
drop policy if exists fg_update on public.family_groups;
create policy fg_update on public.family_groups for update to authenticated
  using (created_by = auth.uid() or public.is_admin()) with check (created_by = auth.uid() or public.is_admin());
drop policy if exists fg_delete on public.family_groups;
create policy fg_delete on public.family_groups for delete to authenticated
  using (created_by = auth.uid() or public.is_admin());

-- Ognuno indica la propria appartenenza; l'organizzatore può correggere tutti.
drop policy if exists fgm_select on public.family_group_members;
create policy fgm_select on public.family_group_members for select to authenticated using (true);
drop policy if exists fgm_insert on public.family_group_members;
create policy fgm_insert on public.family_group_members for insert to authenticated
  with check (user_id = auth.uid() or public.is_admin());
drop policy if exists fgm_delete on public.family_group_members;
create policy fgm_delete on public.family_group_members for delete to authenticated
  using (user_id = auth.uid() or public.is_admin());

revoke all on public.family_groups, public.family_group_members from anon;
grant select, insert, update, delete on public.family_groups to authenticated;
grant select, insert, delete on public.family_group_members to authenticated;

-- ---------------------------------------------------------------------
-- 4) RELAZIONI DEDOTTE ELIMINATE (non vanno più riproposte)
-- Scritta e letta solo dal server.
-- ---------------------------------------------------------------------
create table if not exists public.relationship_blocks (
  user_a      uuid not null references public.profiles(id) on delete cascade,
  user_b      uuid not null references public.profiles(id) on delete cascade,
  created_by  uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now(),
  primary key (user_a, user_b),
  check (user_a < user_b)
);
alter table public.relationship_blocks enable row level security;
revoke all on public.relationship_blocks from anon, authenticated;
grant all on public.relationship_blocks to service_role;

-- ---------------------------------------------------------------------
-- 5) FOTO DEI REGALI (caricamento solo dal server)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('gifts', 'gifts', true, 2097152, array['image/webp','image/jpeg','image/png'])
on conflict (id) do update set public = true, file_size_limit = 2097152;

commit;

select '✅ Migrazione 002 eseguita' as risultato;
