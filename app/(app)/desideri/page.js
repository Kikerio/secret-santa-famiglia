'use client';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { getSupabase } from '@/lib/supabaseClient';
import Link from 'next/link';
import { Avatar, Spinner, useToast } from '@/components/UI';
import { Ico } from '@/components/Icons';
import { Gingerbread } from '@/components/Illustrations';
import { BandFilter, ItemsByBand, ItemCard, DETAIL_FIELDS } from '@/components/Wishlist';
import ItemForm from '@/components/ItemForm';
import CashSettings from '@/components/CashSettings';
import { OwnPotCard, PotForm } from '@/components/Pots';

export default function MyWishlist() {
  const { profile, event } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState('list');
  const [items, setItems] = useState(null);
  const [filter, setFilter] = useState('all');
  const [editing, setEditing] = useState(null); // null | 'new' | item

  const [cashReady, setCashReady] = useState(false);
  // la riga "contanti" ha la sua card, non è un desiderio della lista
  const [cash, setCash] = useState(null);
  // le collette (migrazione 003)
  const [potReady, setPotReady] = useState(false);
  const [pots, setPots] = useState([]);
  const [editingPot, setEditingPot] = useState(null); // null | 'new' | colletta

  async function load() {
    const sb = getSupabase();
    const [{ data }, probe, potProbe] = await Promise.all([
      sb.from('wishlist_items').select('*').eq('owner_id', profile.id).order('created_at', { ascending: false }),
      sb.from('wishlist_items').select('kind').limit(1),
      sb.from('wishlist_items').select('saved_chf').limit(1),
    ]);
    setPotReady(!potProbe.error);
    setPots((data || []).filter((i) => i.kind === 'pot'));
    setCashReady(!probe.error);
    setCash((data || []).find((i) => i.kind === 'cash') || null);
    setItems((data || []).filter((i) => i.kind !== 'cash' && i.kind !== 'pot'));
  }
  useEffect(() => { load(); }, []); // eslint-disable-line

  async function save(values) {
    const sb = getSupabase();
    const q = editing && editing !== 'new'
      ? sb.from('wishlist_items').update(values).eq('id', editing.id)
      : sb.from('wishlist_items').insert({ ...values, owner_id: profile.id });
    const { error } = await q;
    if (error) throw new Error('Salvataggio non riuscito');
    toast('Desiderio salvato');
    load();
  }
  async function savePot(values, current) {
    const table = getSupabase().from('wishlist_items');
    const { error } = current ? await table.update(values).eq('id', current.id) : await table.insert({ ...values, owner_id: profile.id });
    if (error) throw new Error('Salvataggio non riuscito');
    toast('Colletta salvata ✓');
    load();
  }
  async function removePot(item) {
    if (!confirm(`Eliminare la colletta “${item.title}”? Si cancellano anche i contributi promessi.`)) return;
    const { error } = await getSupabase().from('wishlist_items').delete().eq('id', item.id);
    toast(error ? 'Non eliminata, riprova' : 'Colletta eliminata'); load();
  }
  async function remove(item) {
    if (!confirm(`Eliminare “${item.title}”?`)) return;
    await getSupabase().from('wishlist_items').delete().eq('id', item.id);
    toast('Eliminato'); load();
  }
  async function toggleTop(item) {
    await getSupabase().from('wishlist_items').update({ is_top: !item.is_top }).eq('id', item.id);
    load();
  }

  return (
    <div className="stack">
      <div className="page-head">
        <div className="row" style={{ gap: 12 }}>
          <Avatar src={profile.avatar_url} name={profile.display_name} size={56} />
          <div><h1>{profile.display_name}</h1><p className="sub">Aiuta il tuo Babbo Natale Segreto</p></div>
        </div>
        <Link href="/impostazioni" className="btn ghost icon" aria-label="Impostazioni"><Ico.more width={22} height={22} /></Link>
      </div>
      <div className="segmented" role="tablist" aria-label="Sezioni">
        <button role="tab" aria-selected={tab === 'list'} onClick={() => setTab('list')}>Wishlist</button>
        <button role="tab" aria-selected={tab === 'id'} onClick={() => setTab('id')}>Identikit</button>
      </div>

      {tab === 'list' ? (
        <>
          <div className="wish-actions">
            <button type="button" className="btn primary add-wish" onClick={() => setEditing('new')}><Ico.plus width={22} height={22} /> Aggiungi desiderio</button>
            {potReady && <button type="button" className="btn ghost add-wish" onClick={() => setEditingPot('new')}><span aria-hidden="true">🎯</span> Crea una colletta</button>}
          </div>
          {cashReady && <CashSettings userId={profile.id} cash={cash} onChange={load} />}
          {pots.length > 0 && (
            <section aria-labelledby="pots-h">
              <div className="group-head"><h3 id="pots-h">Le mie collette</h3></div>
              <div className="pot-grid">{pots.map((p) => <OwnPotCard key={p.id} item={p} onEdit={setEditingPot} onRemove={removePot} />)}</div>
            </section>
          )}
          {!items ? <Spinner /> : items.length === 0 ? pots.length > 0 ? null : (
            <div className="glass card empty">
              <Gingerbread style={{ width: 120, height: 120 }} />
              <h2>La tua lista è vuota</h2>
              <p className="small muted">Tocca “Aggiungi desiderio”: cerca nei negozi, incolla un link o scrivi un’idea. Chi ti ha pescato ti ringrazierà!</p>
            </div>
          ) : (
            <>
              {items.filter((i) => i.kind !== 'cash').length < 3 && (
                <p className="glass card sm small center"><b>Inserisci almeno 3 idee regalo.</b> Così chi ti ha pescato sa cosa ti piace.</p>
              )}
              <BandFilter value={filter} onChange={setFilter} budget={event?.budget_chf} />
              <ItemsByBand items={items} filter={filter} budget={event?.budget_chf} render={(it) => (
                <ItemCard key={it.id} item={it} actions={<>
                  <button className="star-toggle" onClick={() => toggleTop(it)} aria-pressed={it.is_top} aria-label={it.is_top ? 'Togli da desiderio top' : 'Segna come desiderio top'}>
                    {it.is_top ? <Ico.starFill style={{ color: 'var(--gold)' }} /> : <Ico.star style={{ color: 'var(--ink-3)' }} />}
                  </button>
                  <button className="star-toggle" onClick={() => setEditing(it)} aria-label={`Modifica ${it.title}`}><Ico.edit /></button>
                  <button className="star-toggle" onClick={() => remove(it)} aria-label={`Elimina ${it.title}`}><Ico.trash style={{ color: 'var(--berry-deep)' }} /></button>
                </>} />
              )} />
              <p className="tiny center mt-8">Non vedrai mai chi ha scelto i tuoi regali: la sorpresa è garantita.</p>
            </>
          )}
        </>
      ) : <Identikit userId={profile.id} />}

      <PotForm open={editingPot} onClose={() => setEditingPot(null)} onSave={savePot} />
      <ItemForm open={!!editing} initial={editing && editing !== 'new' ? editing : null} onClose={() => setEditing(null)} onSave={save} />
    </div>
  );
}

function Identikit({ userId }) {
  const toast = useToast();
  const [d, setD] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    getSupabase().from('profile_details').select('*').eq('user_id', userId).maybeSingle().then(({ data }) => setD(data || {}));
  }, [userId]);
  if (!d) return <Spinner />;
  async function save(e) {
    e.preventDefault(); setBusy(true);
    const row = { user_id: userId, updated_at: new Date().toISOString() };
    for (const f of DETAIL_FIELDS) row[f.k] = (d[f.k] || '').trim() || null;
    const { error } = await getSupabase().from('profile_details').upsert(row);
    setBusy(false);
    toast(error ? 'Non salvato, riprova' : 'Identikit salvato ✓');
  }
  return (
    <form className="glass card stack" onSubmit={save}>
      <p className="small muted">Queste informazioni sono visibili a tutta la famiglia: aiutano a scegliere la taglia giusta.</p>
      {DETAIL_FIELDS.map((f) => (
        <div className="field" key={f.k}>
          <label htmlFor={f.k}>{f.label}</label>
          {['no_gifts', 'extra_notes', 'allergies'].includes(f.k)
            ? <textarea id={f.k} className="textarea" value={d[f.k] || ''} onChange={(e) => setD({ ...d, [f.k]: e.target.value })} placeholder={f.ph} />
            : <input id={f.k} className="input" value={d[f.k] || ''} onChange={(e) => setD({ ...d, [f.k]: e.target.value })} placeholder={f.ph} />}
        </div>
      ))}
      <button className="btn primary block" disabled={busy}>{busy ? 'Salvataggio…' : 'Salva identikit'}</button>
    </form>
  );
}
