'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/components/AuthProvider';
import ScratchCard from '@/components/ScratchCard';
import { Avatar } from '@/components/UI';
import { Ico } from '@/components/Icons';
import { celebrate } from '@/lib/celebrate';

// Anteprima dell'animazione di svelamento con un nome di prova.
// Non legge nessun dato: non mostra abbinamenti reali.
const FAKE = { display_name: 'Nome di prova', avatar_url: '/avatars/natale-3.webp' };

export default function Anteprima() {
  const { profile } = useAuth();
  const [stage, setStage] = useState('ice'); // ice → letter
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
      <p className="reveal-sub">Rompi il ghiaccio per scoprire il tuo Babbo Natale segreto</p>
      {stage === 'ice' ? (
        <>
          <ScratchCard variant="ice" label="Rompi il ghiaccio" sub="Passa il dito o il mouse" onReveal={() => { celebrate(); setStage('letter'); }}>
            <div className="reveal-letter-closed" aria-hidden="true" />
          </ScratchCard>
          <button type="button" className="btn ghost block" onClick={() => { celebrate(); setStage('letter'); }}>Mostra la lettera</button>
        </>
      ) : (
        <div className="letter-open" aria-live="polite">
          <div className="letter-card">
            <p className="small muted">Il tuo Babbo Natale segreto è</p>
            <Avatar src={FAKE.avatar_url} name={FAKE.display_name} size={92} />
            <b className="letter-name">{FAKE.display_name}</b>
          </div>
          <button type="button" className="btn primary block" onClick={() => { setStage('ice'); setRun((n) => n + 1); }}>Rigioca l’animazione</button>
        </div>
      )}
    </div>
  );
}
