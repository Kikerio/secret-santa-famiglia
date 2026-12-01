'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Ico } from './Icons';
import { Sheet, Switch, useToast } from './UI';
import { getSupabase } from '@/lib/supabaseClient';
import { chf, vibrate } from '@/lib/format';

const NO_FUNCTION = ['PGRST202', '42883'];

/**
 * Prenotazioni della lista di un'altra persona. Con la migrazione 002 legge la funzione
 * wishlist_claims (che nasconde i nomi anonimi); prima, la tabella claims come in passato.
 */
export function useClaims(ownerId, itemIds, me) {
  const toast = useToast();
  const [claims, setClaims] = useState(null);
  const [anonReady, setAnonReady] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const ids = useRef([]);
  ids.current = itemIds;
  const key = itemIds.join(',');

  const load = useCallback(async () => {
    const sb = getSupabase();
    const r = await sb.rpc('wishlist_claims', { p_owner: ownerId });
    if (!r.error) {
      setAnonReady(true);
      return setClaims(Object.fromEntries((r.data || []).map((c) => [c.item_id, c])));
    }
    if (!NO_FUNCTION.includes(r.error.code)) return; // errore passeggero: tengo quello che ho
    if (!ids.current.length) return setClaims({});
    const [{ data }, { data: people }] = await Promise.all([
      sb.from('claims').select('*').in('item_id', ids.current),
      sb.from('profiles').select('id, display_name'),
    ]);
    const name = Object.fromEntries((people || []).map((p) => [p.id, p.display_name]));
    setClaims(Object.fromEntries((data || []).map((c) => [c.item_id, { ...c, anonymous: false, mine: c.claimer_id === me, claimer_name: name[c.claimer_id] }])));
  }, [ownerId, me]);

  // aggiornamento regolare finché la pagina è visibile
  useEffect(() => {
    load();
    const tick = () => { if (document.visibilityState === 'visible') load(); };
    const t = setInterval(tick, 12000);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', tick); };
  }, [load, key]);

  async function act(item, action, anonymous = false) {
    const table = getSupabase().from('claims');
    setBusyId(item.id);
    let q;
    if (action === 'reserve' || action === 'buy') q = table.insert({ item_id: item.id, claimer_id: me, status: 'reserved', ...(anonReady && { anonymous }) });
    if (action === 'purchase') q = table.update({ status: 'purchased' }).eq('item_id', item.id);
    if (action === 'unpurchase') q = table.update({ status: 'reserved' }).eq('item_id', item.id);
    if (action === 'anonymous') q = table.update({ anonymous }).eq('item_id', item.id);
    if (action === 'cancel') q = table.delete().eq('item_id', item.id);
    let { error } = await q;
    // "L'ho già comprato": il database accetta prima la prenotazione, poi l'acquisto
    if (!error && action === 'buy') ({ error } = await getSupabase().from('claims').update({ status: 'purchased' }).eq('item_id', item.id));
    setBusyId(null);
    if (error) toast(error.code === '23505' ? 'Ops, qualcuno l’ha appena preso!' : 'Non riuscito, riprova');
    else {
      vibrate(10);
      toast({
        reserve: anonymous ? 'Prenotato in anonimo' : 'Prenotato!', purchase: 'Segnato come fatto', buy: 'Segnato come comprato', unpurchase: 'Tornato a “prenotato”',
        cancel: 'Prenotazione annullata', anonymous: anonymous ? 'Ora sei anonimo' : 'Ora si vede il tuo nome',
      }[action]);
    }
    await load();
    return !error;
  }

  return { claims, anonReady, busyId, act };
}

/** Etichetta grande in stile iOS. */
export function StateLabel({ claim, done = 'Acquistato' }) {
  if (!claim) return <span className="state free">Disponibile</span>;
  const bought = claim.status === 'purchased';
  const who = claim.mine ? 'da te' : claim.claimer_name ? `da ${claim.claimer_name}` : '';
  return (
    <span className={`state ${bought ? 'bought' : 'reserved'}`}>
      {bought && <Ico.check width={20} height={20} />}
      <span>{bought ? done : 'Prenotato'}{who && ` ${who}`}{claim.mine && claim.anonymous ? ' (anonimo)' : ''}</span>
    </span>
  );
}

/** Pulsanti: solo chi ha prenotato può cambiare o annullare. */
export function ClaimActions({ item, claim, api, onReserve, reserveLabel = 'Lo prendo io', doneLabel = 'L’ho comprato' }) {
  const busy = api.busyId === item.id;
  if (!claim) return <button type="button" className="btn primary claim-btn" disabled={busy} onClick={() => onReserve(item)}>{reserveLabel}</button>;
  if (!claim.mine) return null;
  return (
    <>
      {claim.status === 'reserved'
        ? <button type="button" className="btn green claim-btn" disabled={busy} onClick={() => api.act(item, 'purchase')}><Ico.check width={20} height={20} /> {doneLabel}</button>
        : <button type="button" className="btn ghost claim-btn" disabled={busy} onClick={() => api.act(item, 'unpurchase')}>Segna “non ancora”</button>}
      <button type="button" className="btn ghost claim-btn" disabled={busy} onClick={() => api.act(item, 'cancel')}>Annulla prenotazione</button>
      {api.anonReady && (
        <label className="anon-row"><span>In anonimo</span>
          <Switch checked={claim.anonymous} disabled={busy} onChange={(v) => api.act(item, 'anonymous', v)} label={`Prenotazione anonima: ${item.title}`} />
        </label>
      )}
    </>
  );
}

/** Conferma della prenotazione, con la scelta "in anonimo". */
export function ReserveSheet({ item, onClose, onConfirm, bought = false }) {
  const [anonymous, setAnonymous] = useState(false);
  const [lastId, setLastId] = useState(item?.id);
  if (item?.id !== lastId) { setLastId(item?.id); setAnonymous(false); }
  return (
    <Sheet open={!!item} onClose={onClose} title={bought ? 'L’hai già comprato?' : item?.kind === 'cash' ? 'Ci pensi tu?' : 'Lo prendi tu?'}>
      <div className="stack">
        <p><b>{item?.title}</b></p>
        <div className="glass card sm row">
          <div className="grow"><b>{bought ? 'In anonimo' : 'Prenota in anonimo'}</b><div className="small muted">Gli altri vedono solo “{bought ? 'Acquistato' : 'Prenotato'}”, senza il tuo nome.</div></div>
          <Switch checked={anonymous} onChange={setAnonymous} label="Prenota in anonimo" />
        </div>
        <div className="sheet-actions"><button type="button" className="btn primary block" onClick={() => onConfirm(item, anonymous)}>Conferma</button></div>
      </div>
    </Sheet>
  );
}

/** "Preferisce contanti": in cima alla lista, con le stesse regole di prenotazione. */
export function CashCard({ item, claim, api, onReserve, budget }) {
  return (
    <section className={`glass strong card stack cash-card ${claim && !claim.mine ? 'dim' : ''}`} aria-labelledby="cash-title">
      <h2 id="cash-title"><span aria-hidden="true">💶 </span>Preferisce contanti</h2>
      {item.notes && <p className="cash-why">{item.notes}</p>}
      {!!Number(budget) && <p className="cash-amount">Importo suggerito <b>{chf(budget)}</b></p>}
      <StateLabel claim={claim} done="Preparati" />
      <ClaimActions item={item} claim={claim} api={api} onReserve={onReserve} reserveLabel="Ci penso io" doneLabel="Li ho preparati" />
    </section>
  );
}
