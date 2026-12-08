'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/supabaseClient';
import { Avatar, Spinner } from '@/components/UI';
import { Ico } from '@/components/Icons';

// Pagina privata: la vedi solo tu. Mostra a chi fai il regalo (l'estrazione è tua).
export default function Regali() {
  const [draw, setDraw] = useState(null);
  useEffect(() => { api('/api/draw/me').then(setDraw).catch(() => setDraw({ status: 'error' })); }, []);
  return (
    <div className="stack">
      <h1 style={{ fontSize: 28 }}>I tuoi regali</h1>
      <p className="small muted">Solo tu vedi questa pagina.</p>
      {!draw ? <Spinner /> : draw.status === 'ready' && draw.receiver ? (
        <section className="glass strong card stack" aria-labelledby="rg-h">
          <h2 id="rg-h"><span aria-hidden="true">🎅 </span>Regalo da fare</h2>
          <div className="row">
            <Avatar src={draw.receiver.avatar_url} name={draw.receiver.display_name} size={56} />
            <div className="grow"><b style={{ fontSize: 22 }}>{draw.receiver.display_name}</b><p className="small muted">Babbo Natale segreto: sei tu</p></div>
          </div>
          <Link href={`/famiglia/${draw.receiver.id}`} className="btn primary block">Apri la sua lista desideri</Link>
        </section>
      ) : (
        <div className="glass card empty"><h2>Ancora niente</h2><p className="small muted">L’estrazione non è ancora stata fatta.</p></div>
      )}
      <p className="tiny center">Le altre persone da regalare e i totali arriveranno nella prossima versione.</p>
    </div>
  );
}
