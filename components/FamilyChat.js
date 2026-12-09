'use client';
import { useCallback, useEffect, useState } from 'react';
import { api, getSupabase } from '@/lib/supabaseClient';
import { Spinner, useToast } from '@/components/UI';

// Chat di gruppo e al partner: tutto in anonimo. Usata dentro Santa Mail.
export default function FamilyChat({ mode }) {
  const toast = useToast();
  const tab = mode;
  const [notes, setNotes] = useState(null);
  const [people, setPeople] = useState([]);
  const [about, setAbout] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const sb = getSupabase();
    const [n, p] = await Promise.all([sb.rpc('my_family_notes'), sb.from('profiles').select('id, display_name').order('display_name')]);
    setNotes(n.error ? [] : n.data || []);
    setPeople(p.data || []);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function send(e) {
    e.preventDefault();
    if (!text.trim()) return toast('Scrivi un messaggio');
    if (tab === 'partner' && !about) return toast('Scegli una persona');
    setBusy(true);
    try {
      await api('/api/notes', { method: 'POST', body: { kind: tab === 'partner' ? 'partner' : 'group', about_id: about, body: text } });
      setText(''); toast('Inviato in anonimo ✓'); load();
    } catch (err) { toast(err.message || 'Non inviato'); }
    finally { setBusy(false); }
  }

  const shown = (notes || []).filter((n) => (tab === 'partner' ? n.kind === 'partner' : n.kind === 'group'));
  return (
    <>
      <section className="glass card stack" aria-label={tab === 'partner' ? 'Messaggi al partner' : 'Messaggi di gruppo'}>
        {notes === null ? <Spinner /> : shown.length === 0
          ? <p className="small muted">{tab === 'partner' ? 'Nessun messaggio al partner.' : 'Nessun messaggio di gruppo per ora.'}</p>
          : shown.map((n) => (
            <p key={n.id} className="note-line small"><b>{n.mine ? 'Scritto da te' : 'Anonimo'}:</b> {n.body}</p>
          ))}
      </section>

      <form className="glass card stack" onSubmit={send}>
        {tab === 'partner' && (
          <div className="field"><label htmlFor="ch-about">Al partner di</label>
            <select id="ch-about" className="select" value={about} onChange={(e) => setAbout(e.target.value)}>
              <option value="">Scegli…</option>
              {people.map((p) => <option key={p.id} value={p.id}>{p.display_name}</option>)}
            </select></div>
        )}
        <div className="field"><label htmlFor="ch-text">Messaggio</label>
          <textarea id="ch-text" className="input" rows={3} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} /></div>
        <button className="btn primary block" disabled={busy}>Invia in anonimo</button>
      </form>
    </>
  );
}
