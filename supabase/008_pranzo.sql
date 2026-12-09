-- =====================================================================
-- Secret Santa di Famiglia — 008_pranzo.sql
-- Informazioni del pranzo di Natale: quando, dove e note.
-- Si può rieseguire senza danni.
-- =====================================================================
begin;
alter table public.events add column if not exists lunch_at timestamptz;
alter table public.events add column if not exists lunch_location text check (lunch_location is null or char_length(lunch_location) <= 160);
alter table public.events add column if not exists lunch_notes text check (lunch_notes is null or char_length(lunch_notes) <= 300);
commit;
