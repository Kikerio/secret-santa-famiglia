export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
import { adminClient, json, fail, requireUser } from '@/lib/server';
import { isSantaOf, canPledge, rebalanceGift } from '@/lib/pledges';

// Contributi alle collette e alle spese divise: passano sempre da qui.
// Il blocco del Babbo Natale vale anche per chi prova a scrivere direttamente nel database.

export async function POST(req) {
  const { profile: me, error } = await requireUser(req);
  if (error) return error;
  const { item_id, amount_chf, anonymous } = await req.json().catch(() => ({}));
  const amount = Number(amount_chf);
  if (!item_id || !(amount >= 0)) return fail('Importo non valido');
  const sb = adminClient();
  const { data: item } = await sb.from('wishlist_items').select('id, owner_id, kind, price_chf').eq('id', item_id).maybeSingle();
  if (!item) return fail('Regalo non trovato', 404);
  if (await isSantaOf(me.id, item.owner_id)) return fail('Come Babbo Natale non puoi chiedere una mano sui regali di chi devi servire', 403);
  if (!(await canPledge(me.id, item))) return fail('Non puoi contribuire a questo regalo', 403);
  const { data: existing } = await sb.from('pledges').select('item_id').eq('item_id', item_id).eq('user_id', me.id).maybeSingle();
  // per i regali divisi la quota è uguale: la decide il server
  const value = item.kind === 'gift' ? (item.price_chf ? Math.max(0.01, Number(item.price_chf)) : 0.01) : Math.max(0.01, amount);
  const res = existing
    ? await sb.from('pledges').update({ amount_chf: value, anonymous: !!anonymous }).eq('item_id', item_id).eq('user_id', me.id)
    : await sb.from('pledges').insert({ item_id, user_id: me.id, amount_chf: value, anonymous: !!anonymous });
  if (res.error) return fail('Non salvato, riprova');
  await rebalanceGift(item);
  return json({ ok: true });
}

export async function DELETE(req) {
  const { profile: me, error } = await requireUser(req);
  if (error) return error;
  const { item_id } = await req.json().catch(() => ({}));
  if (!item_id) return fail('Regalo non valido');
  const sb = adminClient();
  const { error: e } = await sb.from('pledges').delete().eq('item_id', item_id).eq('user_id', me.id);
  if (e) return fail('Non eliminato, riprova');
  const { data: item } = await sb.from('wishlist_items').select('id, kind, price_chf').eq('id', item_id).maybeSingle();
  if (item) await rebalanceGift(item);
  return json({ ok: true });
}
