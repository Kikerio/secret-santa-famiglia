-- =====================================================================
-- Secret Santa di Famiglia — 009_pranzo_note.sql
-- Le note del pranzo possono contenere il programma completo
-- (quota, menu, pagamento, dolce). Limite portato da 300 a 2000 caratteri.
-- Si può rieseguire senza danni.
-- =====================================================================
begin;
alter table public.events drop constraint if exists events_lunch_notes_check;
alter table public.events add constraint events_lunch_notes_check
  check (lunch_notes is null or char_length(lunch_notes) <= 2000);
commit;
