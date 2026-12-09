'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/components/AuthProvider';
import { api, getSupabase } from '@/lib/supabaseClient';
import { Avatar, Spinner } from '@/components/UI';
import { GlassIcon, Ico } from '@/components/Icons';
import SetupBanner from '@/components/SetupBanner';
import ScratchCard from '@/components/ScratchCard';
import { useCountdown } from '@/components/Countdown';
import InstallBanner from '@/components/InstallBanner';
import { celebrate } from '@/lib/celebrate';
import { chf, dateLong } from '@/lib/format';

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Buongiorno';
  if (h < 18) return 'Buon pomeriggio';
  return 'Buonasera';
}

export default function Home() {
  const { profile, event } = useAuth();
  const [draw, setDraw] = useState(null);
  const [revealed, setRevealed] = useState(false);

  const loadDraw = useCallback(() => {
    setDraw(null);
    api('/api/draw/me').then(setDraw).catch((e) => setDraw({ status: 'error', message: e?.message, expired: e?.status === 401 }));
  }, []);
  useEffect(() => { loadDraw(); }, [loadDraw]);

  const revealOpen = event?.reveal_at && new Date(event.reveal_at) <= new Date() && event?.drawn_at;
  const firstName = profile.display_name;

  function onReveal() {
    setRevealed(true);
    celebrate();
    api('/api/draw/scratch', { method: 'POST' }).catch(() => {});
  }

  const mapsUrl = (q) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;

  return (
    <div className="home">
      <header className="hello">
        <div className="grow">
          <div className="greet">{greeting()}, {firstName}</div>
          <h1>Secret Santa</h1>
        </div>
        <Link href="/profilo" aria-label="Apri il profilo"><Avatar src={profile.avatar_url} name={profile.display_name} size={44} /></Link>
      </header>

      <SetupBanner />

      <div className="bento">
        <section className="bento-wide" aria-labelledby="draw-title">
          <h2 id="draw-title" className="sr-only">La tua estrazione</h2>
          {!draw && <div className="hero-card"><Spinner /></div>}
          {draw?.status === 'pending' && (
            <div className="hero-card">
              <h2>L’estrazione arriva presto</h2>
              <p>Qui comparirà la tua card da grattare.</p>
            </div>
          )}
          {draw?.status === 'not-participating' && (
            <div className="glass card empty">
              <h2>Quest’anno non partecipi</h2>
              <p className="muted">Se è un errore, chiedi all’organizzatore di includerti.</p>
            </div>
          )}
          {draw?.status === 'no-event' && <div className="glass card muted">Nessun evento attivo.</div>}
          {draw?.status === 'error' && (
            <div className="glass card error-box">
              <p>Non riesco a caricare l’estrazione.</p>
              {draw.message && <p className="tiny">{draw.message}</p>}
              {draw.status === 'error' && draw.expired ? (
                <button type="button" className="btn primary" onClick={() => { getSupabase().auth.signOut().finally(() => { window.location.href = '/login'; }); }}>Accedi di nuovo</button>
              ) : (
                <button type="button" className="btn ghost" onClick={loadDraw}>Riprova</button>
              )}
            </div>
          )}
          {draw?.status === 'ready' && (draw.scratched || revealed ? (
            <ReceiverCard r={draw.receiver} fresh={revealed} />
          ) : (
            <ScratchCard onReveal={onReveal}>
              <ReceiverInner r={draw.receiver} />
            </ScratchCard>
          ))}
        </section>

        <Days target={event?.exchange_at} />
        <div className="glass stat bento-box" aria-label="Budget">
          <span className="k">Budget</span>
          <span className="big days budget-amt">{event?.budget_chf ? `${Math.floor(Number(event.budget_chf))} Fr.` : '—'}</span>
          <span className="unit">al massimo</span>
        </div>

        <section className="glass card bento-wide" aria-labelledby="ev-title">
          <h2 id="ev-title" className="bento-title">Lo scambio</h2>
          <dl className="info">
            <div><dt>Quando</dt><dd>{event?.exchange_at ? `${dateLong(event.exchange_at)}` : 'Da definire'}</dd></div>
            <div><dt>Dove</dt><dd>{event?.location || 'Da definire'}</dd></div>
          </dl>
          {event?.location && <a className="btn ghost block" href={mapsUrl(event.location)} target="_blank" rel="noopener noreferrer">Apri in Google Maps</a>}
        </section>

        <section className="glass card bento-wide" aria-labelledby="lunch-title">
          <h2 id="lunch-title" className="bento-title">Il pranzo</h2>
          <dl className="info">
            <div><dt>Quando</dt><dd>{event?.lunch_at ? `${dateLong(event.lunch_at)}` : 'Da definire'}</dd></div>
            <div><dt>Dove</dt><dd>{event?.lunch_location || 'Da definire'}</dd></div>
            {event?.lunch_notes && <div><dt>Note</dt><dd>{event.lunch_notes}</dd></div>}
          </dl>
          {event?.lunch_location && <a className="btn ghost block" href={mapsUrl(event.lunch_location)} target="_blank" rel="noopener noreferrer">Apri in Google Maps</a>}
        </section>

        {event?.drawn_at && (
          revealOpen ? (
            <Link href="/svelamento" className="glass banner-reveal bento-wide">
              <GlassIcon name="sparkle" tone="red" size={40} />
              <div className="grow"><b>Il Grande Svelamento è aperto</b><div className="small muted">Scopri chi ha pescato chi</div></div>
              <Ico.chevron className="chev" />
            </Link>
          ) : (
            <div className="glass banner-reveal bento-wide" aria-disabled="true">
              <GlassIcon name="lock" tone="ink" size={40} />
              <div className="grow"><b>Grande Svelamento</b><div className="small muted">Si sblocca {dateLong(event?.reveal_at)}</div></div>
            </div>
          )
        )}

        <div className="bento-wide"><InstallBanner /></div>
      </div>
    </div>
  );
}

function Days({ target }) {
  const c = useCountdown(target);
  const today = c && c.ms === 0;
  return (
    <div className="glass stat bento-box" role="timer" aria-label={c ? `Mancano ${c.d} giorni allo scambio` : 'Data da definire'}>
      <span className="k">Mancano</span>
      <span className={`big days ${c && c.d > 99 ? 'long' : ''}`}>{!c ? '—' : today ? '0' : c.d}</span>
      <span className="unit">{!c ? 'data da definire' : today ? 'È oggi!' : c.d === 1 ? 'giorno' : 'giorni'}</span>
    </div>
  );
}

function ReceiverInner({ r }) {
  return (
    <div className="reveal-glass">
      <Avatar src={r?.avatar_url} name={r?.display_name} size={76} />
      <span className="tiny">Fai il regalo a</span>
      <h2>{r?.display_name}</h2>
    </div>
  );
}

function ReceiverCard({ r, fresh }) {
  return (
    <div className="glass strong receiver-card" aria-live={fresh ? 'polite' : undefined}>
      <span className="sheen" aria-hidden="true" />
      <div className="reveal-glass" style={{ gap: 10 }}>
        <span className="who">Quest’anno fai il regalo a</span>
        <Avatar src={r?.avatar_url} name={r?.display_name} size={96} />
        <h2>{r?.display_name}</h2>
        <p className="small muted">È un segreto: non dirlo a nessuno</p>
        <div className="row wrap center" style={{ gap: 10 }}>
          <Link href={`/famiglia/${r?.id}`} className="btn primary">Guarda la sua wishlist</Link>
          <Link href="/santa-mail?tab=giftee" className="btn ghost">Scrivi in Santa Mail</Link>
        </div>
      </div>
    </div>
  );
}
