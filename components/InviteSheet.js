'use client';
import { useEffect, useState } from 'react';
import { Sheet, useToast } from './UI';
import { getSupabase, api } from '@/lib/supabaseClient';

/** "Chiedo una mano a…": scegli uno o più account. Chi viene invitato deve accettare. */
export default function InviteSheet({ item, onClose, onSent }) {
  const toast = useToast();
  const [people, setPeople] = useState([]);
  const [picked, setPicked] = useState([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!item) return;
    setPicked([]);
    getSupabase().from('profiles').select('id, display_name').neq('id', item.owner_id).order('display_name')
      .then(({ data }) => setPeople(data || []));
  }, [item]);
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  async function send() {
    if (!picked.length) return toast('Scegli almeno una persona');
    setBusy(true);
    try {
      const r = await api('/api/invites', { method: 'POST', body: { item_id: item.id, invitee_ids: picked } });
      toast(r.sent ? `Invito inviato a ${r.sent} ${r.sent === 1 ? 'persona' : 'persone'} ✓` : 'Già invitate');
      onSent?.(); onClose();
    } catch (e) { toast(e.message || 'Non inviato'); }
    finally { setBusy(false); }
  }
  return (
    <Sheet open={!!item} onClose={onClose} title="Chiedo una mano a…">
      {item && (
        <div className="stack">
          <p className="small muted">Scegli chi vuoi invitare a dividere “{item.title}”. Ognuno pagherà la stessa quota. Chi viene invitato deve accettare.</p>
          <ul className="stack" style={{ listStyle: 'none', padding: 0, margin: 0, gap: 8 }}>
            {people.map((p) => (
              <li key={p.id}>
                <label className="row" style={{ minHeight: 44 }}>
                  <input type="checkbox" checked={picked.includes(p.id)} onChange={() => toggle(p.id)} />
                  <span className="grow">{p.display_name}</span>
                </label>
              </li>
            ))}
          </ul>
          <div className="sheet-actions"><button type="button" className="btn primary block" disabled={busy} onClick={send}>Invia l’invito</button></div>
        </div>
      )}
    </Sheet>
  );
}
