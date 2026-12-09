-- =====================================================================
-- Secret Santa di Famiglia — 004_relazioni_regali.sql
-- 1) Tipo di relazione personalizzato (es. "suocera") per "altro".
-- 2) Lista regali privata di chi regala: più destinatari, prezzi, stato.
-- Non cancella nessun dato. Si può rieseguire senza danni.
-- Come usarlo: Supabase → SQL Editor → New query → incolla tutto → Run.
-- =====================================================================
begin;

-- 1) Nome personalizzato per il legame "altro"
alter table public.relationships add column if not exists custom_label text
  check (custom_label is null or char_length(btrim(custom_label)) between 1 and 30);

-- 2) Regali di chi regala: visibili solo a lui/lei (RLS), mai agli altri
create table if not exists public.gift_plans (
  id                 uuid primary key default gen_random_uuid(),
  giver_id           uuid not null references public.profiles(id) on delete cascade,
  receiver_id        uuid references public.profiles(id) on delete set null,
  receiver_name      text not null check (char_length(btrim(receiver_name)) between 1 and 40),
  title              text not null check (char_length(btrim(title)) between 1 and 80),
  price_chf          numeric(8,2) not null default 0 check (price_chf >= 0),
  status             text not null default 'da_comprare' check (status in ('da_comprare','comprato','consegnato')),
  delivered_in_person boolean not null default false,
  created_at         timestamptz not null default now()
);
create index if not exists gift_plans_giver on public.gift_plans (giver_id);

alter table public.gift_plans enable row level security;

drop policy if exists gp_own on public.gift_plans;
create policy gp_own on public.gift_plans for all to authenticated
  using (giver_id = auth.uid())
  with check (giver_id = auth.uid());

commit;
