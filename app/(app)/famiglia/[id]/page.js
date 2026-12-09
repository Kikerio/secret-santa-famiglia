'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';
import { getSupabase, api as apiFetch } from '@/lib/supabaseClient';
import { Avatar, Spinner } from '@/components/UI';
import { Ico } from '@/components/Icons';
import { Stocking } from '@/components/Illustrations';
import { BandFilter, ItemsByBand, ItemCard, IdentikitView } from '@/components/Wishlist';
import { useClaims, ReserveSheet, CashCard } from '@/components/Claims';
import GiftActions, { GiftStatus } from '@/components/GiftShare';
import { usePledges, PotCard, PledgeSheet } from '@/components/Pots';
import InviteSheet from '@/components/InviteSheet';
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
  const [reserving, setReserving] = useState(null); // { item, bought }
  const own = id === profile.id;
  const [pledging, setPledging] = useState(null); // { item, share, mine, start }
  const [inviting, setInviting] = useState(null); // item a cui chiedere una mano a persone scelte
  const pot = usePledges(id, !own, profile.id);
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

  if (own || !member || !items || !api.claims || !pot.loaded) return <Spinner />;

  const cash = items.find((i) => i.kind === 'cash');
  const pots = items.filter((i) => i.kind === 'pot');
  const gifts = cash?.cash_only ? [] : items.filter((i) => i.kind !== 'cash' && i.kind !== 'pot');
  const shareOf = (i) => (pot.pledges || []).filter((p) => p.item_id === i.id);
  // tre gruppi: da dividere (non ancora comprati), liberi, già presi
  const open = (i) => shareOf(i).length > 0 && api.claims[i.id]?.status !== 'purchased';
  const free = gifts.filter((i) => !api.claims[i.id] && !shareOf(i).length);
  const inFilter = (i) => filter === 'all' || PRICE_BANDS.find((b) => b.id === filter)?.test(i.price_chf === null || i.price_chf === undefined ? null : Number(i.price_chf));
  const toShare = gifts.filter((i) => open(i) && inFilter(i));
  // presi: prima quelli prenotati da me
  const taken = gifts.filter((i) => api.claims[i.id] && !open(i) && inFilter(i)).sort((a, b) => Number(api.claims[b.id].mine) - Number(api.claims[a.id].mine));

  // si può prenotare in anonimo solo con la migrazione 002; prima si prenota subito
  const reserve = (item) => (api.anonReady ? setReserving({ item }) : api.act(item, 'reserve'));
  const bought = (item) => (api.anonReady ? setReserving({ item, bought: true }) : api.act(item, 'buy'));

  async function confirmShare({ item, mine, start }, amount, anonymous) {
    // blocco: il Babbo Natale non può chiedere una mano sui regali della sua persona
    try { await apiFetch('/api/share/check', { method: 'POST', body: { item_id: item.id } }); }
    catch (e) { alert(e.message || 'Non puoi farlo'); return false; }
    // chi chiede una mano su un regalo libero lo prenota: sarà lui a comprarlo
    if (start && !api.claims[item.id] && !(await api.act(item, 'reserve', anonymous))) return false;
    const ok = await pot.save(item.id, amount, anonymous, !!mine);
    // stesso anonimato per prenotazione e parte, così il nome non trapela
    const c = api.claims[item.id];
    if (ok && api.anonReady && c?.mine && c.anonymous !== anonymous) await api.act(item, 'anonymous', anonymous);
    return ok;
  }
  async function setAnonymous(item, value, mine) {
    if (mine) await pot.save(item.id, mine.amount_chf, value, true);
    await api.act(item, 'anonymous', value);
  }
  async function cancel(item, mine) {
    if (mine && !confirm('Annullare la prenotazione? Si toglie anche la tua parte.')) return;
    if (mine) await pot.remove(item.id);
    await api.act(item, 'cancel');
    pot.reload();
  }

  const card = (it) => {
    const c = api.claims[it.id];
    const share = shareOf(it);
    return <ItemCard key={it.id} item={it} dim={!!c && !c.mine && !share.length} status={<GiftStatus claim={c} share={share} />}
      actions={<GiftActions item={it} claim={c} share={share} canShare={!!pot.pledges} claims={api} pot={pot}
        onReserve={reserve} onBought={bought} onShare={setPledging} onInvite={setInviting} onAnonymous={setAnonymous} onCancel={cancel} />} />;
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
      ) : !cash && gifts.length === 0 && pots.length === 0 ? (
        <div className="glass card empty">
          <Stocking style={{ width: 110, height: 110 }} />
          <h2>Lista ancora vuota</h2>
          <p className="small muted">Dai un’occhiata alla scheda identikit. Se è la persona che hai pescato, chiedi un’idea in Santa Mail!</p>
        </div>
      ) : (
        <>
          {cash && <CashCard item={cash} claim={api.claims[cash.id]} api={api} onReserve={reserve} budget={event?.budget_chf} />}
          {cash?.cash_only && <p className="small muted center">{member.display_name} ha chiesto solo contanti.</p>}
          {pots.length > 0 && (
            <div className="pot-grid">{pots.map((p) => <PotCard key={p.id} item={p} api={pot} onPledge={(item, mine) => setPledging({ item, mine })} />)}</div>
          )}
          {gifts.length > 0 && (
            <>
              <BandFilter value={filter} onChange={setFilter} budget={event?.budget_chf} />
              {toShare.length > 0 && (
                <section aria-labelledby="share-h">
                  <div className="group-head"><h3 id="share-h">Cercano una mano</h3></div>
                  <div className="items viewer">{toShare.map(card)}</div>
                </section>
              )}
              {free.some(inFilter)
                ? <ItemsByBand items={free} filter={filter} budget={event?.budget_chf} className="viewer" render={card} />
                : !toShare.length && <p className="muted small center mt-16">{free.length ? 'Nessun regalo disponibile in questa fascia.' : 'I regali sono già tutti presi.'}</p>}
              {taken.length > 0 && (
                <section aria-labelledby="taken-h">
                  <div className="group-head"><h3 id="taken-h">Già presi</h3></div>
                  <div className="items viewer">{taken.map(card)}</div>
                </section>
              )}
            </>
          )}
          <p className="tiny center mt-8">{member.display_name} non vede mai le prenotazioni{pot.pledges && ' né i contributi'} sulla sua lista.</p>
        </>
      )}
      <PledgeSheet target={pledging} onClose={() => setPledging(null)} onConfirm={confirmShare} busy={pot.busy} />
      <InviteSheet item={inviting} onClose={() => setInviting(null)} onSent={() => api.reload?.()} />
      <ReserveSheet item={reserving?.item} bought={reserving?.bought} onClose={() => setReserving(null)}
        onConfirm={(it, anon) => { const action = reserving.bought ? 'buy' : 'reserve'; setReserving(null); api.act(it, action, anon); }} />
    </div>
  );
}
