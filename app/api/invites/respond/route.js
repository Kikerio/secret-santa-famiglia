export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
import { adminClient, json, fail, requireUser } from '@/lib/server';
import { isSantaOf, rebalanceGift } from '@/lib/pledges';

// Accetto o rifiuto un invito a dividere un regalo.
export async function POST(req) {
  const { profile: me, error } = await requireUser(req);
  if (error) return error;
  const { invite_id, accept } = await req.json().catch(() => ({}));
  const sb = adminClient();
  const { data: inv } = await sb.from('gift_invites').select('id, item_id, status').eq('id', invite_id).eq('invitee_id', me.id).maybeSingle();
  if (!inv || inv.status !== 'pending') return fail('Invito non più valido', 404);
  if (!accept) {
    await sb.from('gift_invites').update({ status: 'declined' }).eq('id', inv.id);
    return json({ ok: true });
  }
  const { data: item } = await sb.from('wishlist_items').select('id, owner_id, kind, price_chf').eq('id', inv.item_id).maybeSingle();
  if (!item) return fail('Regalo non trovato', 404);
  if (await isSantaOf(me.id, item.owner_id)) return fail('Come Babbo Natale non puoi partecipare ai regali di chi devi servire', 403);
  const { error: e } = await sb.from('pledges').insert({ item_id: item.id, user_id: me.id, amount_chf: Math.max(0.01, Number(item.price_chf) || 0.01), anonymous: false });
  if (e) return fail('Non salvato, riprova');
  await sb.from('gift_invites').update({ status: 'accepted' }).eq('id', inv.id);
  await rebalanceGift(item);
  return json({ ok: true });
}
