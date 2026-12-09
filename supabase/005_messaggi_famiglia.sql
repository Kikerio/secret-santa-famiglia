-- =====================================================================
-- Secret Santa di Famiglia — 005_messaggi_famiglia.sql
-- Messaggi anonimi:
--  • 'partner': visibile solo al partner di un partecipante (rel. "partner")
--  • 'group'  : visibile a tutti gli account collegati, sempre anonimo
-- Nessun nome dell'autore è mai leggibile dagli altri: niente colonna visibile,
-- lettura solo tramite la funzione my_family_notes().
-- Va eseguito DOPO la 004. Si può rieseguire senza danni.
-- =====================================================================
begin;

create table if not exists public.family_notes (
  id           uuid primary key default gen_random_uuid(),
  author_id    uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid references public.profiles(id) on delete cascade,
  kind         text not null check (kind in ('partner','group')),
  body         text not null check (char_length(btrim(body)) between 1 and 500),
  created_at   timestamptz not null default now(),
  check ((kind = 'partner' and recipient_id is not null) or (kind = 'group' and recipient_id is null))
);
create index if not exists family_notes_recipient on public.family_notes (recipient_id, created_at);

alter table public.family_notes enable row level security;
-- nessuna policy: nessuno legge o scrive direttamente; passa dal server e dalla funzione qui sotto

create or replace function public.my_family_notes()
returns table (id uuid, kind text, body text, created_at timestamptz)
language sql stable security definer set search_path = public
as $$
  select n.id, n.kind, n.body, n.created_at
  from public.family_notes n
  where n.recipient_id = auth.uid() or n.kind = 'group'
  order by n.created_at desc;
$$;
revoke all on function public.my_family_notes() from public;
grant execute on function public.my_family_notes() to authenticated;

commit;
