'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Ico } from './Icons';
import { Sheet, Switch, useToast } from './UI';
import GiftImage from './GiftImage';
import { getSupabase, api } from '@/lib/supabaseClient';
import { parsePrice } from '@/lib/product';
import { shrink } from '@/lib/shrink';
import { chf, vibrate } from '@/lib/format';

const cents = (v) => Math.round(Number(v || 0) * 100);

/**
 * Contributi (collette e regali divisi) sulla lista di un'altra persona. Passano dalla funzione
 * wishlist_pledges, che al proprietario non restituisce niente e nasconde i nomi anonimi.
 */
export function usePledges(ownerId, enabled, me) {
  const toast = useToast();
  const [pledges, setPledges] = useState(null);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false); // primo tentativo concluso (senza la 003 resta null)

  const load = useCallback(async () => {
    const { data, error } = await getSupabase().rpc('wishlist_pledges', { p_owner: ownerId });
    if (!error) setPledges(data || []);
    setLoaded(true);
  }, [ownerId]);

  // aggiornamento regolare finché la pagina è visibile
  useEffect(() => {
    if (!enabled) return;
    load();
    const tick = () => { if (document.visibilityState === 'visible') load(); };
    const t = setInterval(tick, 12000);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', tick); };
  }, [load, enabled]);

  async function run(query, ok) {
    setBusy(true);
    const { error } = await query;
    setBusy(false);
    if (!error) vibrate(10);
    toast(error ? (error.message || 'Non riuscito, riprova') : ok);
    await load();
    return !error;
  }
  // i contributi passano dal server, che controlla il blocco "Chiedo una mano"
  const callPledge = async (method, body) => {
    try { await api('/api/pledges', { method, body }); return { error: null }; }
    catch (e) { return { error: e }; }
  };
  const save = (itemId, amount, anonymous) => run(callPledge('POST', { item_id: itemId, amount_chf: amount, anonymous }), 'Contributo salvato ✓');
  const remove = (itemId) => run(callPledge('DELETE', { item_id: itemId }), 'Contributo tolto');

  return { pledges, loaded, busy, save, remove, reload: load };
}

/** Contatore, barra e partecipanti: uguale per collette e regali divisi. */
export function Counter({ goal, saved = 0, list, label }) {
  // si somma in centesimi per non avere errori di arrotondamento
  const target = cents(goal);
  const own = cents(saved);
  const given = list.reduce((s, p) => s + cents(p.amount_chf), 0);
  const total = own + given;
  const left = Math.max(0, target - total);
  const part = (v) => `${Math.min(100, (v / target) * 100)}%`;
  return (
    <>
      <p className="pot-total"><b className="price">{chf(total / 100)}</b> <span>{target ? `di ${chf(target / 100)}` : 'raccolti'}</span></p>
      {!!target && (
        <div className="pot-bar" role="progressbar" aria-label={`${label}: ${chf(total / 100)} di ${chf(target / 100)}`}
          aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.floor((total / target) * 100))}>
          {own > 0 && <i className="saved" style={{ width: part(own) }} />}
          {given > 0 && <i className="given" style={{ width: part(Math.min(given, Math.max(0, target - own))) }} />}
        </div>
      )}
      {own > 0 && (
        <ul className="pot-legend">
          <li><i className="saved" aria-hidden="true" />Ha già <b>{chf(own / 100)}</b></li>
          <li><i className="given" aria-hidden="true" />Promessi dalla famiglia <b>{chf(given / 100)}</b></li>
        </ul>
      )}
      {!!target && <p className="pot-left">{left ? `Mancano ${chf(left / 100)}` : 'Cifra raggiunta! 🎉'}</p>}
      {list.length > 0 && (
        <ul className="pot-people" aria-label="Chi partecipa">
          {list.map((p, i) => (
            <li key={i}><span>{p.mine ? `Tu${p.anonymous ? ' (anonimo)' : ''}` : p.name || 'Anonimo'}</span><b>{chf(p.amount_chf)}</b></li>
          ))}
        </ul>
      )}
    </>
  );
}

/** La colletta vista dagli altri: contatore, barra, chi partecipa. */
export function PotCard({ item, api: pot, onPledge }) {
  if (!pot.pledges) return null;
  const list = pot.pledges.filter((p) => p.item_id === item.id);
  const mine = list.find((p) => p.mine);
  return (
    <section className="glass strong card stack pot-card" aria-labelledby={`pot-${item.id}`}>
      {item.image_url && <div className="cover"><GiftImage src={item.image_url} /></div>}
      <h2 id={`pot-${item.id}`}><span aria-hidden="true">🎯 </span>{item.title}</h2>
      {item.notes && <p className="pot-notes">{item.notes}</p>}
      <Counter goal={item.price_chf} saved={item.saved_chf} list={list} label="Raccolti" />
      {mine ? (
        <div className="stack" style={{ gap: 8 }}>
          <button type="button" className="btn primary claim-btn" disabled={pot.busy} onClick={() => onPledge(item, mine)}>Cambia il mio contributo</button>
          <button type="button" className="btn ghost claim-btn" disabled={pot.busy}
            onClick={() => { if (confirm('Togliere il tuo contributo?')) pot.remove(item.id); }}>Togli il mio contributo</button>
        </div>
      ) : <button type="button" className="btn primary claim-btn" disabled={pot.busy} onClick={() => onPledge(item, null)}>Partecipo</button>}
      {item.url && <a href={item.url} target="_blank" rel="noopener noreferrer" className="btn ghost sm">Apri il link</a>}
      <p className="small muted">L’app tiene solo il conto: i soldi si consegnano di persona.</p>
    </section>
  );
}

/**
 * "Quanto vuoi dare?" · target: { item, mine, start, share }.
 * start = chi chiede una mano su un regalo (lo prenota e mette la sua parte).
 */
export function PledgeSheet({ target, onClose, onConfirm, busy }) {
  const toast = useToast();
  const [amount, setAmount] = useState('');
  const [anonymous, setAnonymous] = useState(false);
  const [sending, setSending] = useState(false);
  const [last, setLast] = useState(null);
  const key = target ? target.item.id : null;
  if (key !== last) {
    setLast(key); setSending(false);
    if (target) { setAmount(target.mine ? String(Number(target.mine.amount_chf)) : ''); setAnonymous(!!(target.mine?.anonymous || target.anonymous)); }
  }
  const gift = !!target && target.item.kind !== 'pot';
  const price = gift ? Number(target.item.price_chf) || 0 : 0;
  // quanto manca, senza contare la mia parte attuale
  const left = price ? Math.max(0, cents(price) - (target.share || []).filter((p) => !p.mine).reduce((s, p) => s + cents(p.amount_chf), 0)) / 100 : 0;
  const quick = [...new Set([...(price ? [Math.round(price * 50) / 100, left] : []), 20, 50, 100])].filter((v) => v > 0).slice(0, 4);

  async function submit(e) {
    e.preventDefault();
    const n = parsePrice(amount);
    if (!n) return toast('Scrivi un importo, per esempio 50');
    setSending(true);
    const ok = await onConfirm(target, n, anonymous);
    setSending(false);
    if (ok) onClose();
  }
  return (
    <Sheet open={!!target} onClose={onClose} title={target?.start ? 'Chiedi una mano' : gift ? 'Quanto metti tu?' : 'Quanto vuoi dare?'}>
      <form className="stack" onSubmit={submit}>
        <p><b>{target?.item.title}</b>{price > 0 && <span className="muted"> · {chf(price)}{left < price && left > 0 ? `, mancano ${chf(left)}` : ''}</span>}</p>
        {target?.start && <p className="small muted">Lo compri tu: gli altri della famiglia aggiungono la loro parte. Scrivi quanto metti tu.</p>}
        <div className="field"><label htmlFor="amt">La tua parte (CHF)</label>
          <input id="amt" className="input price" inputMode="decimal" enterKeyHint="done" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="es. 50" /></div>
        <div className="pills" role="group" aria-label="Importi rapidi">
          {quick.map((v) => <button key={v} type="button" className="pill plain" aria-pressed={amount === String(v)} onClick={() => setAmount(String(v))}>{chf(v)}</button>)}
        </div>
        <div className="glass card sm row">
          <div className="grow"><b>In anonimo</b><div className="small muted">Gli altri vedono l’importo, non il tuo nome.</div></div>
          <Switch checked={anonymous} onChange={setAnonymous} label="Contributo anonimo" />
        </div>
        <div className="sheet-actions"><button className="btn primary block" disabled={busy || sending || !amount.trim()}>{busy || sending ? 'Salvataggio…' : 'Conferma'}</button></div>
      </form>
    </Sheet>
  );
}

/** La propria colletta: solo ciò che ha scritto il proprietario. Nessun contributo. */
export function OwnPotCard({ item, onEdit, onRemove }) {
  return (
    <article className="glass card sm stack pot-card" aria-labelledby={`own-${item.id}`}>
      {item.image_url && <div className="cover"><GiftImage src={item.image_url} /></div>}
      <h2 id={`own-${item.id}`}><span aria-hidden="true">🎯 </span>{item.title}</h2>
      {item.notes && <p className="pot-notes">{item.notes}</p>}
      <ul className="pot-legend own">
        <li>Totale che ti serve <b>{chf(item.price_chf)}</b></li>
        <li>Hai già <b>{chf(item.saved_chf)}</b></li>
      </ul>
      <p className="small muted">Quello che promettono gli altri non lo vedi: è una sorpresa.</p>
      <div className="row wrap">
        <button type="button" className="btn ghost sm grow" onClick={() => onEdit(item)}><Ico.edit width={20} height={20} /> Modifica</button>
        <button type="button" className="btn ghost sm grow" onClick={() => onRemove(item)}><Ico.trash width={20} height={20} /> Elimina</button>
      </div>
    </article>
  );
}

const EMPTY = { title: '', goal: '', saved: '', notes: '', url: '', image_url: '' };
const fromItem = (i) => ({
  title: i.title, goal: String(Number(i.price_chf)), saved: Number(i.saved_chf) ? String(Number(i.saved_chf)) : '',
  notes: i.notes || '', url: i.url || '', image_url: i.image_url || '',
});

/** Crea o modifica una colletta. `open`: false | 'new' | oggetto. */
export function PotForm({ open, onClose, onSave }) {
  const toast = useToast();
  const initial = open && open !== 'new' ? open : null;
  const [f, setF] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);
  const key = open ? (initial?.id || 'new') : null;
  const [last, setLast] = useState(null);
  if (key !== last) { setLast(key); setF(initial ? fromItem(initial) : EMPTY); setBusy(false); setUploading(false); }
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));

  async function changePhoto(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.set('file', await shrink(file), 'foto.jpg');
      const r = await api('/api/image', { method: 'POST', form: fd });
      setF((s) => ({ ...s, image_url: r.image_url }));
    } catch { toast('Foto non caricata, prova con un’altra'); }
    finally { setUploading(false); }
  }

  async function submit(e) {
    e.preventDefault();
    const goal = parsePrice(f.goal);
    const saved = f.saved.trim() ? parsePrice(f.saved) : 0;
    if (!goal) return toast('Scrivi quanto serve in totale, per esempio 5000');
    if (saved === null) return toast('Controlla quanto hai già');
    const url = f.url.trim();
    if (url && !/^https?:\/\//i.test(url)) return toast('Il link deve iniziare con https://');
    setBusy(true);
    try {
      await onSave({ kind: 'pot', title: f.title.trim().slice(0, 160), price_chf: goal, saved_chf: saved, notes: f.notes.trim() || null, url: url || null, image_url: f.image_url || null }, initial);
      onClose();
    } catch (err) { toast(err.message || 'Salvataggio non riuscito'); }
    finally { setBusy(false); }
  }

  return (
    <Sheet open={!!open} onClose={onClose} title={initial ? 'Modifica colletta' : 'Nuova colletta'}>
      <form className="stack" onSubmit={submit}>
        <p className="small muted">Per un regalo grande: scrivi quanto serve e quanto hai già. La famiglia indica quanto vuole darti, e tu non vedi il conto.</p>
        <div className="field"><label htmlFor="pt">Cosa vuoi comprare?</label><input id="pt" className="input" value={f.title} onChange={set('title')} required maxLength={160} placeholder="es. Moto" /></div>
        <div className="field"><label htmlFor="pg">Quanto serve in totale (CHF)</label><input id="pg" className="input price" inputMode="decimal" value={f.goal} onChange={set('goal')} required placeholder="es. 5000" /></div>
        <div className="field"><label htmlFor="ps">Quanto hai già (CHF)</label><input id="ps" className="input price" inputMode="decimal" value={f.saved} onChange={set('saved')} placeholder="es. 1200 (vuoto = zero)" /></div>
        <div className="field"><label htmlFor="pn">Note (facoltativo)</label><textarea id="pn" className="textarea" value={f.notes} onChange={set('notes')} maxLength={500} placeholder="es. Per andare al lavoro" /></div>
        <div className="field"><label htmlFor="pu">Link (facoltativo)</label><input id="pu" className="input" inputMode="url" autoCapitalize="none" autoCorrect="off" value={f.url} onChange={set('url')} placeholder="https://" /></div>
        {f.image_url && <div className="cover"><GiftImage src={f.image_url} alt="Foto della colletta" /></div>}
        <div className="row wrap center">
          <button type="button" className="btn ghost sm" onClick={() => fileRef.current?.click()} disabled={uploading}><Ico.camera width={20} height={20} /> {uploading ? 'Carico…' : f.image_url ? 'Cambia foto' : 'Aggiungi una foto'}</button>
          {f.image_url && <button type="button" className="btn ghost sm" onClick={() => setF((s) => ({ ...s, image_url: '' }))}>Togli foto</button>}
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={changePhoto} />
        </div>
        <div className="sheet-actions"><button className="btn primary block" disabled={busy || uploading || !f.title.trim() || !f.goal.trim()}>{busy ? 'Salvataggio…' : initial ? 'Salva colletta' : 'Crea colletta'}</button></div>
      </form>
    </Sheet>
  );
}
