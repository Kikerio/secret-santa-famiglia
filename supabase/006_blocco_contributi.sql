-- =====================================================================
-- Secret Santa di Famiglia — 006_blocco_contributi.sql
-- 1) I contributi alle collette e alle spese divise si scrivono solo dal
--    server, che controlla il blocco "Chiedo una mano" per il Babbo Natale.
-- 2) Nei messaggi di gruppo chi li ha scritti vede "Scritto da te".
-- ESEGUIRLO SOLO DOPO che il sito è aggiornato (Vercel: deploy completato).
-- Si può rieseguire senza danni.
-- =====================================================================
begin;

drop policy if exists pledges_insert on public.pledges;
drop policy if exists pledges_update on public.pledges;
drop policy if exists pledges_delete on public.pledges;
revoke insert, update, delete on public.pledges from authenticated;

drop function if exists public.my_family_notes();
create or replace function public.my_family_notes()
returns table (id uuid, kind text, body text, created_at timestamptz, mine boolean)
language sql stable security definer set search_path = public
as $$
  select n.id, n.kind, n.body, n.created_at, (n.author_id = auth.uid())
  from public.family_notes n
  where n.recipient_id = auth.uid() or n.kind = 'group'
  order by n.created_at desc;
$$;
revoke all on function public.my_family_notes() from public;
grant execute on function public.my_family_notes() to authenticated;

commit;
