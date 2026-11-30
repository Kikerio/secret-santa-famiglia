'use client';
import { useEffect, useState } from 'react';
import { Switch, useToast } from './UI';
import { getSupabase } from '@/lib/supabaseClient';

/** "Preferisco ricevere soldi": la scelta è una riga speciale della propria lista. */
export default function CashSettings({ userId, cash, onChange }) {
  const toast = useToast();
  const [purpose, setPurpose] = useState(cash?.notes || '');
  const [busy, setBusy] = useState(false);
  useEffect(() => { setPurpose(cash?.notes || ''); }, [cash?.id, cash?.notes]);

  async function run(query, ok) {
    setBusy(true);
    const { error } = await query;
    setBusy(false);
    toast(error ? 'Non salvato, riprova' : ok);
    await onChange();
  }
  const table = () => getSupabase().from('wishlist_items');
  function toggle(on) {
    if (on) return run(table().insert({ owner_id: userId, kind: 'cash', title: 'Preferisce contanti', notes: purpose.trim() || null }), 'Preferenza salvata ✓');
    if (!confirm('Togliere “Preferisco soldi” dalla tua lista?')) return;
    return run(table().delete().eq('id', cash.id), 'Preferenza tolta');
  }

  return (
    <section className="glass card sm stack" aria-labelledby="cash-h">
      <div className="row">
        <span className="cash-emoji" aria-hidden="true">💶</span>
        <b id="cash-h" className="grow">Preferisco ricevere soldi in contanti</b>
        <Switch checked={!!cash} disabled={busy} onChange={toggle} label="Preferisco ricevere soldi in contanti" />
      </div>
      {cash && (
        <>
          <div className="field">
            <label htmlFor="cash-why">A cosa servono? (facoltativo)</label>
            <input id="cash-why" className="input" value={purpose} maxLength={200} onChange={(e) => setPurpose(e.target.value)} placeholder="es. per il viaggio in Brasile" />
          </div>
          {purpose.trim() !== (cash.notes || '') && (
            <button type="button" className="btn primary block" disabled={busy} onClick={() => run(table().update({ notes: purpose.trim() || null }).eq('id', cash.id), 'Salvato ✓')}>Salva il motivo</button>
          )}
          <div className="segmented" role="tablist" aria-label="Rapporto con la lista">
            <button role="tab" aria-selected={!cash.cash_only} disabled={busy} onClick={() => run(table().update({ cash_only: false }).eq('id', cash.id), 'Contanti insieme alla lista')}>Insieme alla lista</button>
            <button role="tab" aria-selected={!!cash.cash_only} disabled={busy} onClick={() => run(table().update({ cash_only: true }).eq('id', cash.id), 'Solo contanti')}>Al posto della lista</button>
          </div>
          {cash.cash_only && <p className="small muted">Chi guarda la tua lista vede solo i contanti. I tuoi desideri restano salvati.</p>}
        </>
      )}
    </section>
  );
}
