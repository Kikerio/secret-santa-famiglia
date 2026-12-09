'use client';
import { useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import IceReveal from '@/components/IceReveal';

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
    <>
      <IceReveal key={run} name={FAKE.display_name} avatarUrl={FAKE.avatar_url} label="Devi fare il regalo a" startAt={startAt} backHref="/admin" note="Anteprima con dati di prova" />
      <div className="preview-controls">
        <button type="button" className="btn ghost" onClick={() => { setStartAt('letter'); setRun((n) => n + 1); }}>Salta al foglio</button>
        <button type="button" className="btn primary" onClick={() => { setStartAt('ice'); setRun((n) => n + 1); }}>Rigioca</button>
      </div>
    </>
  );
}
