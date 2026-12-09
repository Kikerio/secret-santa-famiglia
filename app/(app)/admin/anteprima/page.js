'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/components/AuthProvider';
import IceReveal from '@/components/IceReveal';
import { Ico } from '@/components/Icons';

// Anteprima dell'animazione di svelamento con un nome di prova.
// Non legge nessun dato: non mostra abbinamenti reali.
const FAKE = { display_name: 'Nome di prova', avatar_url: '/avatars/natale-3.webp' };

export default function Anteprima() {
  const { profile } = useAuth();
  const [startAt, setStartAt] = useState('ice');
  const [run, setRun] = useState(0); // cambia per rigiocare l'animazione

  if (!profile?.is_admin) {
    return (
      <div className="stack">
        <div className="glass card empty"><h2>Pagina riservata</h2><p className="small muted">Solo l’organizzatrice può vederla.</p></div>
      </div>
    );
  }

  return (
    <div className="reveal-screen" key={run} role="dialog" aria-modal="true" aria-label="Anteprima dello svelamento">
      <Link href="/admin" className="btn ghost icon" aria-label="Torna al pannello" style={{ alignSelf: 'flex-start' }}><Ico.back width={22} height={22} /></Link>
      <p className="small muted" style={{ textAlign: 'center', margin: 0 }}>Anteprima con dati di prova</p>
      <h1 className="reveal-title">Il Grande Svelamento</h1>
      <p className="reveal-sub">Colpisci il ghiaccio per rompere la lastra e scoprire chi devi servire</p>
      <IceReveal key={run} name={FAKE.display_name} avatarUrl={FAKE.avatar_url} label="Devi fare il regalo a" startAt={startAt} />
      <div className="preview-actions">
        <button type="button" className="btn ghost" onClick={() => { setStartAt('letter'); setRun((n) => n + 1); }}>Salta al foglio</button>
        <button type="button" className="btn primary" onClick={() => { setStartAt('ice'); setRun((n) => n + 1); }}>Rigioca</button>
      </div>
    </div>
  );
}
