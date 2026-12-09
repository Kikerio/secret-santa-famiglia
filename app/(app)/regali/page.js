'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { api, getSupabase } from '@/lib/supabaseClient';
import { useAuth } from '@/components/AuthProvider';
import { Avatar, Spinner, Sheet, useToast } from '@/components/UI';
import { Ico } from '@/components/Icons';
import { chf } from '@/lib/format';

// Pagina privata: la vedi solo tu (RLS su gift_plans). Mai visibile agli altri.
const STATUS = [
  { id: 'da_comprare', label: 'Da comprare' },
  { id: 'comprato', label: 'Comprato' },
  { id: 'consegnato', label: 'Consegnato di persona' },
];
const EMPTY = { receiver_id: '', receiver_name: '', title: '', price: '', status: 'da_comprare' };

export default function Regali() {
  const { profile } = useAuth();
  const toast = useToast();
  const [draw, setDraw] = useState(null);
  const [plans, setPlans] = useState(null);
  const [people, setPeople] = useState([]);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const sb = getSupabase();
    const [p, g] = await Promise.all([
      sb.from('profiles').select('id, display_name, avatar_url').neq('id', profile.id).order('display_name'),
      sb.from('gift_plans').select('*').order('created_at'),
    ]);
    setPeople(p.data || []);
    if (g.error) { setPlans([]); return toast('Lista regali non ancora attiva (migrazione 004)'); }
    setPlans(g.data || []);
  }, [profile.id, toast]);

  useEffect(() => {
    api('/api/draw/me').then(setDraw).catch(() => setDraw({ status: 'error' }));
    load();
  }, [load]);

  const groups = useMemo(() => {
    const m = new Map();
    for (const x of plans || []) {
      const key = x.receiver_id || x.receiver_name.toLowerCase();
      if (!m.has(key)) m.set(key, { key, name: x.receiver_name, items: [] });
      m.get(key).items.push(x);
    }
    return [...m.values()];
  }, [plans]);
  const total = (plans || []).reduce((s, x) => s + Number(x.price_chf || 0), 0);
  const delivered = (plans || []).filter((x) => x.status === 'consegnato').length;

  async function save(e) {
    e.preventDefault();
    const name = form.receiver_id ? people.find((p) => p.id === form.receiver_id)?.display_name : form.receiver_name.trim();
    const price = Number(String(form.price).replace(',', '.'));
    if (!name || !form.title.trim() || !(price >= 0)) return toast('Controlla destinatario, regalo e prezzo');
    setBusy(true);
    const { error } = await getSupabase().from('gift_plans').insert({
      giver_id: profile.id, receiver_id: form.receiver_id || null, receiver_name: name,
      title: form.title.trim(), price_chf: price, status: form.status, delivered_in_person: form.status === 'consegnato',
    });
    setBusy(false);
    if (error) return toast('Non salvato, riprova');
    setForm(null); toast('Regalo aggiunto ✓'); load();
  }
  async function setStatus(x, status) {
    const { error } = await getSupabase().from('gift_plans').update({ status, delivered_in_person: status === 'consegnato' }).eq('id', x.id);
    if (error) return toast('Non aggiornato, riprova');
    load();
  }
  async function remove(x) {
    if (!confirm(`Eliminare “${x.title}” per ${x.receiver_name}? Non si recupera.`)) return;
    const { error } = await getSupabase().from('gift_plans').delete().eq('id', x.id);
    if (error) return toast('Non eliminato, riprova');
    load();
  }

  return (
    <div className="stack">
      <div className="page-head"><div><h1>I tuoi regali</h1><p className="sub">Solo tu vedi questa pagina</p></div></div>

      {!draw ? <Spinner /> : draw.status === 'ready' && draw.receiver && (
        <section className="glass strong card stack" aria-labelledby="rg-h">
          <h2 id="rg-h"><span aria-hidden="true">🎅 </span>Babbo Natale segreto: sei tu per</h2>
          <div className="row">
            <Avatar src={draw.receiver.avatar_url} name={draw.receiver.display_name} size={56} />
            <div className="grow"><b style={{ fontSize: 22 }}>{draw.receiver.display_name}</b></div>
          </div>
          <Link href={`/famiglia/${draw.receiver.id}`} className="btn primary block">Apri la sua lista desideri</Link>
        </section>
      )}

      {plans && (
        <>
          <div className="glass card row">
            <span className="grow"><b>Totale</b><span className="small muted"> · {plans.length} {plans.length === 1 ? 'regalo' : 'regali'} · {delivered} consegnati</span></span>
            <b style={{ fontSize: 22 }}>{chf(total)}</b>
          </div>
          <button type="button" className="btn primary block" onClick={() => setForm({ ...EMPTY })}>+ Aggiungi regalo</button>

          {groups.length === 0 && <div className="glass card empty"><p className="small muted">Nessun regalo ancora. Aggiungi quello che vuoi fare a ciascuno.</p></div>}

          {groups.map((g) => (
            <section key={g.key} className="glass card stack" aria-label={`Regali per ${g.name}`}>
              <div className="row">
                <b className="grow" style={{ fontSize: 18 }}>{g.name}</b>
                <span className="small muted">{chf(g.items.reduce((s, x) => s + Number(x.price_chf || 0), 0))}</span>
              </div>
              <ul className="list" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                {g.items.map((x) => (
                  <li key={x.id} className="stack" style={{ gap: 8, padding: '10px 0', borderTop: '1px solid var(--sep)' }}>
                    <div className="row">
                      {x.status === 'consegnato' && <Ico.sack width={22} height={22} aria-label="Consegnato di persona" style={{ color: 'var(--red)' }} />}
                      <span className="grow"><b>{x.title}</b></span>
                      <b>{chf(x.price_chf)}</b>
                      <button type="button" className="btn ghost icon" onClick={() => remove(x)} aria-label={`Elimina ${x.title}`}><Ico.trash width={18} height={18} /></button>
                    </div>
                    <div className="row" role="group" aria-label={`Stato di ${x.title}`} style={{ flexWrap: 'wrap', gap: 6 }}>
                      {STATUS.map((s) => (
                        <button key={s.id} type="button" className="pill" aria-pressed={x.status === s.id} onClick={() => setStatus(x, s.id)}>{s.label}</button>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}

      <Sheet open={!!form} onClose={() => setForm(null)} title="Nuovo regalo">
        {form && (
          <form className="stack" onSubmit={save}>
            <div className="field">
              <label htmlFor="gr-who">Per chi</label>
              <select id="gr-who" className="select" value={form.receiver_id} onChange={(e) => setForm({ ...form, receiver_id: e.target.value })}>
                <option value="">Persona non registrata</option>
                {people.map((p) => <option key={p.id} value={p.id}>{p.display_name}</option>)}
              </select>
            </div>
            {!form.receiver_id && (
              <div className="field"><label htmlFor="gr-name">Nome</label><input id="gr-name" className="input" maxLength={40} value={form.receiver_name} onChange={(e) => setForm({ ...form, receiver_name: e.target.value })} /></div>
            )}
            <div className="field"><label htmlFor="gr-title">Regalo</label><input id="gr-title" className="input" maxLength={80} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="es. Sciarpa di lana" /></div>
            <div className="field"><label htmlFor="gr-price">Prezzo (CHF)</label><input id="gr-price" className="input" inputMode="decimal" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="30" /></div>
            <div className="field">
              <label htmlFor="gr-status">Stato</label>
              <select id="gr-status" className="select" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                {STATUS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
            </div>
            <div className="sheet-actions"><button className="btn primary block" disabled={busy}>Salva regalo</button></div>
          </form>
        )}
      </Sheet>
    </div>
  );
}
