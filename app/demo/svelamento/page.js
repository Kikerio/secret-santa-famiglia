'use client';
import { useState } from 'react';
import { Avatar } from '@/components/UI';
import { Ico } from '@/components/Icons';
import { GiftHero } from '@/components/Illustrations';
import ScratchCard from '@/components/ScratchCard';

// Anteprima con nomi finti: non legge né scrive nulla. Si può togliere quando non serve più.
const FAKE = [
  { id: 'a', display_name: 'Anna', avatar_url: null },
  { id: 'b', display_name: 'Luca', avatar_url: null },
  { id: 'c', display_name: 'Maria', avatar_url: null },
  { id: 'd', display_name: 'Marco', avatar_url: null },
  { id: 'e', display_name: 'Giulia', avatar_url: null },
  { id: 'f', display_name: 'Nonna Rosa', avatar_url: null },
];
// Solo le due persone che servono a me: nessuna catena completa prima dello svelamento.
const MY_SANTA = FAKE[2];
const MY_RECEIVER = FAKE[3];

export default function Preview() {
  const [step, setStep] = useState('scratch');
  return (
    <div className="stack" style={{ padding: 16 }}>
      <div className="row">
        <h1 style={{ fontSize: 25 }}>Il Grande Svelamento</h1>
      </div>
      <p className="small muted">Anteprima con nomi finti. Nessun dato reale.</p>

      {step === 'scratch' ? (
        <section className="glass strong card stack" aria-labelledby="my-h">
          <h2 id="my-h">Il tuo babbo natale segreto</h2>
          <p className="small muted">Gratta la lamina per scoprire chi è.</p>
          <ScratchCard onReveal={() => setStep('revealed')}>
            <div className="center stack" style={{ minHeight: 160, justifyContent: 'center' }}>
              <Avatar src={MY_SANTA.avatar_url} name={MY_SANTA.display_name} size={84} />
              <b style={{ fontSize: 26 }}>{MY_SANTA.display_name}</b>
            </div>
          </ScratchCard>
        </section>
      ) : (
        <section className="glass strong card stack center" aria-live="polite">
          <GiftHero />
          <p>Il tuo babbo natale segreto è</p>
          <Avatar src={MY_SANTA.avatar_url} name={MY_SANTA.display_name} size={84} />
          <b style={{ fontSize: 26 }}>{MY_SANTA.display_name}</b>
          <p className="small muted">Tu fai il regalo a <b>{MY_RECEIVER.display_name}</b>.</p>
        </section>
      )}

      <p className="tiny center"><Ico.check width={14} height={14} /> Nessuno vede l’estrazione degli altri.</p>
    </div>
  );
}
