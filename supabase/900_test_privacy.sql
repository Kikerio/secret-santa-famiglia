-- =====================================================================
-- 900_test_privacy.sql — VERIFICA DELLA PRIVACY (facoltativo, sicuro)
--
-- Crea 3 utenti finti dentro una transazione, simula le loro sessioni
-- e verifica le regole. Alla fine fa ROLLBACK: NON lascia nessun dato.
--
-- Come usarlo: SQL Editor di Supabase → incolla tutto → Run.
--   ✅ Se non compare nessun errore rosso, tutti i test sono superati.
--   ❌ Se un test fallisce compare un errore "TEST FALLITO (...)".
-- =====================================================================
begin;

-- Utenti di prova: Anna (A), Bruno (B), Carla (C)
insert into auth.users (id, aud, role, email) values
  ('00000000-0000-4000-8000-00000000000a', 'authenticated', 'authenticated', 'test-a@famiglia.secretsanta.app'),
  ('00000000-0000-4000-8000-00000000000b', 'authenticated', 'authenticated', 'test-b@famiglia.secretsanta.app'),
  ('00000000-0000-4000-8000-00000000000c', 'authenticated', 'authenticated', 'test-c@famiglia.secretsanta.app');
insert into public.profiles (id, username, display_name) values
  ('00000000-0000-4000-8000-00000000000a', 'zz_test_a', 'Test Anna'),
  ('00000000-0000-4000-8000-00000000000b', 'zz_test_b', 'Test Bruno'),
  ('00000000-0000-4000-8000-00000000000c', 'zz_test_c', 'Test Carla');

-- Anna ha un desiderio; Bruno lo prenota
insert into public.wishlist_items (id, owner_id, title) values
  ('00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-00000000000a', 'Sciarpa di prova');
insert into public.claims (item_id, claimer_id, status) values
  ('00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-00000000000b', 'reserved');

-- Estrazione finta (destinatario cifrato) e Santa Mail:
-- Bruno è il Babbo Natale di Anna. Bruno scrive ad Anna.
insert into public.events (id, year, is_active)
  select '00000000-0000-4000-8000-0000000000e1', 1999, false;
insert into public.draws (event_id, giver_id, receiver_enc) values
  ('00000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-00000000000b', 'CIFRATO.CIFRATO.CIFRATO');
insert into public.messages (event_id, owner_id, box, sender_role, body) values
  ('00000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-00000000000b', 'giftee', 'santa', 'Ciao! Che taglia porti?'),
  ('00000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-00000000000a', 'santa',  'santa', 'Ciao! Che taglia porti?');

-- ---------------------------------------------------------------
-- (a) La proprietaria (Anna) NON vede le prenotazioni sui suoi oggetti
-- ---------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
do $$ declare n int; begin
  select count(*) into n from public.claims where item_id = '00000000-0000-4000-8000-0000000000f1';
  if n <> 0 then raise exception 'TEST FALLITO (a): la proprietaria vede % prenotazioni', n; end if;
  -- non può nemmeno crearne o cancellarne sul proprio oggetto
  begin
    insert into public.claims (item_id, claimer_id) values ('00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-00000000000a');
    raise exception 'TEST FALLITO (a): la proprietaria ha potuto prenotare il proprio oggetto';
  exception when insufficient_privilege or unique_violation or check_violation then null;
  end;
end $$;
reset role;

-- Carla (visitatrice) invece la vede
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000c","role":"authenticated"}', true);
do $$ declare n int; begin
  select count(*) into n from public.claims where item_id = '00000000-0000-4000-8000-0000000000f1';
  if n <> 1 then raise exception 'TEST FALLITO (a): la visitatrice dovrebbe vedere la prenotazione'; end if;
end $$;

-- ---------------------------------------------------------------
-- (b) Nessun utente può leggere la tabella draws (né la propria né le altrui)
-- ---------------------------------------------------------------
do $$ declare n int; begin
  begin
    select count(*) into n from public.draws;
    raise exception 'TEST FALLITO (b): un utente ha letto % righe di draws', n;
  exception when insufficient_privilege then null; -- atteso: permesso negato
  end;
  begin
    insert into public.draws (event_id, giver_id, receiver_enc) values ('00000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-00000000000c', 'x');
    raise exception 'TEST FALLITO (b): un utente ha scritto in draws';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- ---------------------------------------------------------------
-- (c) Santa Mail: Anna legge solo la sua copia e non c'è alcun ID del mittente
-- ---------------------------------------------------------------
do $$ declare n int; begin
  select count(*) into n from information_schema.columns
   where table_schema = 'public' and table_name = 'messages'
     and column_name in ('sender_id', 'from_id', 'author_id', 'user_id');
  if n <> 0 then raise exception 'TEST FALLITO (c): la tabella messages ha una colonna mittente'; end if;
end $$;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
do $$ declare n int; others int; begin
  select count(*) into n from public.messages;
  select count(*) into others from public.messages where owner_id <> '00000000-0000-4000-8000-00000000000a';
  if n <> 1 or others <> 0 then raise exception 'TEST FALLITO (c): Anna vede % messaggi (% non suoi)', n, others; end if;
  -- e non può scoprire chi è il suo Babbo Natale scrivendo messaggi a mano
  begin
    insert into public.messages (event_id, owner_id, box, sender_role, body)
    values ('00000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-00000000000b', 'giftee', 'recipient', 'hack');
    raise exception 'TEST FALLITO (c): un utente ha scritto direttamente in messages';
  exception when insufficient_privilege then null;
  end;
  -- non può darsi il ruolo di organizzatore
  begin
    update public.profiles set is_admin = true where id = '00000000-0000-4000-8000-00000000000a';
    raise exception 'TEST FALLITO: un utente ha modificato il proprio profilo/is_admin';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- ---------------------------------------------------------------
-- (d) Migrazione 002: stati dei regali, anonimato, gruppi, blocchi
-- (richiede 002_regali_contanti_famiglie.sql già eseguito)
-- ---------------------------------------------------------------
set local role authenticated;
-- Anna (proprietaria): la funzione non le restituisce nulla sulla sua lista
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
do $$ declare n int; begin
  select count(*) into n from public.wishlist_claims('00000000-0000-4000-8000-00000000000a');
  if n <> 0 then raise exception 'TEST FALLITO (d): la proprietaria legge % stati della sua lista', n; end if;
  begin
    select count(*) into n from public.relationship_blocks;
    raise exception 'TEST FALLITO (d): un utente legge relationship_blocks';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.family_group_members (group_id, user_id)
    values (gen_random_uuid(), '00000000-0000-4000-8000-00000000000b');
    raise exception 'TEST FALLITO (d): un utente ha iscritto un altro a un gruppo';
  exception when insufficient_privilege then null;
  end;
end $$;
-- Bruno rende anonima la sua prenotazione
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);
update public.claims set anonymous = true where item_id = '00000000-0000-4000-8000-0000000000f1';
do $$ declare r record; begin
  select * into r from public.wishlist_claims('00000000-0000-4000-8000-00000000000a');
  if r.claimer_name is distinct from 'Test Bruno' or not r.mine then raise exception 'TEST FALLITO (d): Bruno non vede la propria prenotazione'; end if;
end $$;
-- Carla vede che è preso, ma non da chi, né leggendo la tabella
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000c","role":"authenticated"}', true);
do $$ declare n int; r record; begin
  select count(*) into n from public.claims where item_id = '00000000-0000-4000-8000-0000000000f1';
  if n <> 0 then raise exception 'TEST FALLITO (d): Carla legge la riga di una prenotazione anonima'; end if;
  select * into r from public.wishlist_claims('00000000-0000-4000-8000-00000000000a');
  if r.item_id is null then raise exception 'TEST FALLITO (d): Carla dovrebbe vedere che il regalo è preso'; end if;
  if r.claimer_name is not null or r.mine then raise exception 'TEST FALLITO (d): Carla scopre chi ha prenotato in anonimo'; end if;
  update public.claims set status = 'purchased' where item_id = '00000000-0000-4000-8000-0000000000f1';
  delete from public.claims where item_id = '00000000-0000-4000-8000-0000000000f1';
end $$;
-- e le sue modifiche non hanno toccato nulla
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);
do $$ declare n int; begin
  select count(*) into n from public.claims where status = 'reserved' and item_id = '00000000-0000-4000-8000-0000000000f1';
  if n <> 1 then raise exception 'TEST FALLITO (d): un altro utente ha cambiato la prenotazione'; end if;
end $$;
reset role;

-- ---------------------------------------------------------------
-- (e) Migrazione 003: collette e regali divisi
-- (richiede 003_collette.sql già eseguito)
-- ---------------------------------------------------------------
insert into public.wishlist_items (id, owner_id, title, kind, price_chf, saved_chf) values
  ('00000000-0000-4000-8000-0000000000f2', '00000000-0000-4000-8000-00000000000a', 'Moto di prova', 'pot', 5000, 1000);
set local role authenticated;
-- Bruno contribuisce in anonimo
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);
insert into public.pledges (item_id, user_id, amount_chf, anonymous) values
  ('00000000-0000-4000-8000-0000000000f2', '00000000-0000-4000-8000-00000000000b', 50, true);
do $$ begin
  begin -- né a nome di un altro
    insert into public.pledges (item_id, user_id, amount_chf)
    values ('00000000-0000-4000-8000-0000000000f2', '00000000-0000-4000-8000-00000000000c', 10);
    raise exception 'TEST FALLITO (e): contributo a nome di un altro';
  exception when insufficient_privilege then null;
  end;
end $$;
-- Carla non può "dividere" un regalo che Bruno ha prenotato da solo
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000c","role":"authenticated"}', true);
do $$ begin
  begin
    insert into public.pledges (item_id, user_id, amount_chf)
    values ('00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-00000000000c', 10);
    raise exception 'TEST FALLITO (e): contributo su un regalo prenotato da un altro';
  exception when insufficient_privilege then null;
  end;
end $$;
-- Bruno (che l'ha prenotato) chiede una mano; poi Carla si unisce
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);
insert into public.pledges (item_id, user_id, amount_chf, anonymous) values
  ('00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-00000000000b', 100, true);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000c","role":"authenticated"}', true);
insert into public.pledges (item_id, user_id, amount_chf) values
  ('00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-00000000000c', 100);
delete from public.pledges where item_id = '00000000-0000-4000-8000-0000000000f1';
-- Anna (proprietaria) non vede nulla e non può contribuire
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
do $$ declare n int; begin
  select count(*) into n from public.pledges;
  if n <> 0 then raise exception 'TEST FALLITO (e): la proprietaria legge % contributi', n; end if;
  select count(*) into n from public.wishlist_pledges('00000000-0000-4000-8000-00000000000a');
  if n <> 0 then raise exception 'TEST FALLITO (e): la funzione dà % contributi alla proprietaria', n; end if;
  begin
    insert into public.pledges (item_id, user_id, amount_chf)
    values ('00000000-0000-4000-8000-0000000000f2', '00000000-0000-4000-8000-00000000000a', 10);
    raise exception 'TEST FALLITO (e): la proprietaria contribuisce alla propria colletta';
  exception when insufficient_privilege then null;
  end;
  if public.item_can_pledge('00000000-0000-4000-8000-0000000000f1') or public.item_can_pledge('00000000-0000-4000-8000-0000000000f2')
    then raise exception 'TEST FALLITO (e): la proprietaria scopre qualcosa da item_can_pledge'; end if;
  delete from public.pledges;
end $$;
-- Carla vede l'importo ma non il nome, e non tocca il contributo di Bruno
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000c","role":"authenticated"}', true);
do $$ declare n int; r record; begin
  select count(*) into n from public.pledges;
  if n <> 0 then raise exception 'TEST FALLITO (e): Carla legge righe altrui'; end if;
  select * into r from public.wishlist_pledges('00000000-0000-4000-8000-00000000000a') where item_id = '00000000-0000-4000-8000-0000000000f2';
  if r.amount_chf is distinct from 50 or r.name is not null or r.mine then raise exception 'TEST FALLITO (e): contributo anonimo mostrato male'; end if;
  update public.pledges set amount_chf = 1;
  delete from public.pledges;
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);
do $$ declare n int; begin
  select count(*) into n from public.pledges where amount_chf = 50;
  if n <> 1 then raise exception 'TEST FALLITO (e): un altro ha cambiato il contributo'; end if;
end $$;
reset role;

select '✅ TUTTI I TEST DI PRIVACY SUPERATI' as risultato;

rollback;  -- nessun dato di prova resta nel database
