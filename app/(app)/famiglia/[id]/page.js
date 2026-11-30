'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';
import { getSupabase } from '@/lib/supabaseClient';
import { Avatar, Spinner } from '@/components/UI';
import { Ico } from '@/components/Icons';
import { Stocking } from '@/components/Illustrations';
import { BandFilter, ItemsByBand, ItemCard, IdentikitView } from '@/components/Wishlist';
import { useClaims, StateLabel, ClaimActions, ReserveSheet, CashCard } from '@/components/Claims';
import { PRICE_BANDS } from '@/lib/format';

export default function MemberWishlist() {
  const { id } = useParams();
  const router = useRouter();
  const { profile, event } = useAuth();
  const [member, setMember] = useState(null);
  const [details, setDetails] = useState(null);
  const [items, setItems] = useState(null);
  const [filter, setFilter] = useState('all');
  const [tab, setTab] = useState('list');
  const [reserving, setReserving] = useState(null);
  const own = id === profile.id;
  const api = useClaims(id, (items || []).map((x) => x.id), profile.id);

  useEffect(() => { if (own) router.replace('/desideri'); }, [own, router]);

  useEffect(() => {
    const sb = getSupabase();
    (async () => {
      const [{ data: m }, { data: d }, { data: w }] = await Promise.all([
        sb.from('profiles').select('id, display_name, avatar_url').eq('id', id).maybeSingle(),
        sb.from('profile_details').select('*').eq('user_id', id).maybeSingle(),
        sb.from('wishlist_items').select('*').eq('owner_id', id).order('created_at', { ascending: false }),
      ]);
      setMember(m); setDetails(d); setItems(w || []);
    })();
  }, [id]);

  if (own || !member || !items || !api.claims) return <Spinner />;

  const cash = items.find((i) => i.kind === 'cash');
  const gifts = cash?.cash_only ? [] : items.filter((i) => i.kind !== 'cash');
  const free = gifts.filter((i) => !api.claims[i.id]);
  const inFilter = (i) => filter === 'all' || PRICE_BANDS.find((b) => b.id === filter)?.test(i.price_chf === null || i.price_chf === undefined ? null : Number(i.price_chf));
  // presi: prima quelli prenotati da me
  const taken = gifts.filter((i) => api.claims[i.id] && inFilter(i)).sort((a, b) => Number(api.claims[b.id].mine) - Number(api.claims[a.id].mine));

  // si può prenotare in anonimo solo con la migrazione 002; prima si prenota subito
  const reserve = (item) => (api.anonReady ? setReserving(item) : api.act(item, 'reserve'));

  const card = (it) => {
    const c = api.claims[it.id];
    return <ItemCard key={it.id} item={it} dim={!!c && !c.mine} status={<StateLabel claim={c} />}
      actions={<ClaimActions item={it} claim={c} api={api} onReserve={reserve} />} />;
  };

  return (
    <div className="stack">
      <div className="row">
        <Link href="/famiglia" className="btn ghost icon" aria-label="Torna alla famiglia"><Ico.back width={22} height={22} /></Link>
        <Avatar src={member.avatar_url} name={member.display_name} size={52} />
        <div className="grow"><h1 style={{ fontSize: 24 }}>{member.display_name}</h1><p className="small muted">La sua lista dei desideri</p></div>
      </div>
      <div className="segmented" role="tablist" aria-label="Sezioni">
        <button role="tab" aria-selected={tab === 'list'} onClick={() => setTab('list')}>Wishlist</button>
        <button role="tab" aria-selected={tab === 'id'} onClick={() => setTab('id')}>Identikit</button>
      </div>
      {tab === 'id' ? (
        <div className="glass card"><IdentikitView details={details} /></div>
      ) : !cash && gifts.length === 0 ? (
        <div className="glass card empty">
          <Stocking style={{ width: 110, height: 110 }} />
          <h2>Lista ancora vuota</h2>
          <p className="small muted">Dai un’occhiata alla scheda identikit. Se è la persona che hai pescato, chiedi un’idea in Santa Mail!</p>
        </div>
      ) : (
        <>
          {cash && <CashCard item={cash} claim={api.claims[cash.id]} api={api} onReserve={reserve} budget={event?.budget_chf} />}
          {cash?.cash_only && <p className="small muted center">{member.display_name} ha chiesto solo contanti.</p>}
          {gifts.length > 0 && (
            <>
              <BandFilter value={filter} onChange={setFilter} budget={event?.budget_chf} />
              {free.some(inFilter)
                ? <ItemsByBand items={free} filter={filter} budget={event?.budget_chf} className="viewer" render={card} />
                : <p className="muted small center mt-16">{free.length ? 'Nessun regalo disponibile in questa fascia.' : 'I regali sono già tutti presi.'}</p>}
              {taken.length > 0 && (
                <section aria-labelledby="taken-h">
                  <div className="group-head"><h3 id="taken-h">Già presi</h3></div>
                  <div className="items viewer">{taken.map(card)}</div>
                </section>
              )}
            </>
          )}
          <p className="tiny center mt-8">{member.display_name} non vede mai le prenotazioni sulla sua lista.</p>
        </>
      )}
      <ReserveSheet item={reserving} onClose={() => setReserving(null)} onConfirm={(it, anon) => { setReserving(null); api.act(it, 'reserve', anon); }} />
    </div>
  );
}
