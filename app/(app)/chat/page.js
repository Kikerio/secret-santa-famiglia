'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { api, getSupabase } from '@/lib/supabaseClient';
import { Spinner, useToast } from '@/components/UI';
import { Ico } from '@/components/Icons';

// Chat: con il tuo Babbo Natale (Santa Mail), di gruppo e al partner di una persona. Tutto in anonimo.
export default function Chat() {
  const toast = useToast();
  const [tab, setTab] = useState('group');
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
    <div className="stack">
      <div className="page-head"><div><h1>Chat</h1><p className="sub">Tutto in anonimo</p></div></div>

      <Link href="/santa-mail" className="glass card row" style={{ textDecoration: 'none', color: 'inherit' }}>
        <Ico.mail width={22} height={22} aria-hidden="true" /><span className="grow"><b>Babbo Natale segreto</b><span className="small muted"> · la tua Santa Mail</span></span>
      </Link>

      <div className="row" role="tablist" aria-label="Conversazioni" style={{ gap: 8 }}>
        <button type="button" role="tab" className="pill" aria-selected={tab === 'group'} aria-pressed={tab === 'group'} onClick={() => setTab('group')}>Gruppo</button>
        <button type="button" role="tab" className="pill" aria-selected={tab === 'partner'} aria-pressed={tab === 'partner'} onClick={() => setTab('partner')}>Partner di una persona</button>
      </div>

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
    </div>
  );
}
