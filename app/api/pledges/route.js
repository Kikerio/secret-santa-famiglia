export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
import { adminClient, json, fail, requireUser, activeEvent, loadPairs } from '@/lib/server';

// Contributi alle collette e alle spese divise: passano sempre da qui, così il blocco
// "Chiedo una mano" vale anche per chi prova a scrivere direttamente nel database.

async function santaOf(meId, ownerId) {
  const ev = await activeEvent();
  if (!ev) return false;
  const pairs = await loadPairs(ev.id);
  return pairs.some((p) => p.giver === meId && p.receiver === ownerId);
}

async function canPledge(sb, meId, item) {
  if (item.owner_id === meId) return false;
  if (item.kind === 'pot') return true;
  if (item.kind !== 'gift') return false;
  const { data: others } = await sb.from('claims').select('item_id').eq('item_id', item.id).neq('claimer_id', meId).limit(1);
  if (!others?.length) return true;
  const { data: any } = await sb.from('pledges').select('item_id').eq('item_id', item.id).limit(1);
  return !!any?.length;
}

export async function POST(req) {
  const { profile: me, error } = await requireUser(req);
  if (error) return error;
  const { item_id, amount_chf, anonymous } = await req.json().catch(() => ({}));
  const amount = Number(amount_chf);
  if (!item_id || !(amount >= 0)) return fail('Importo non valido');
  const sb = adminClient();
  const { data: item } = await sb.from('wishlist_items').select('id, owner_id, kind').eq('id', item_id).maybeSingle();
  if (!item) return fail('Regalo non trovato', 404);
  if (await santaOf(me.id, item.owner_id)) return fail('Come Babbo Natale non puoi chiedere una mano sui regali di chi devi servire', 403);
  if (!(await canPledge(sb, me.id, item))) return fail('Non puoi contribuire a questo regalo', 403);
  const { data: existing } = await sb.from('pledges').select('item_id').eq('item_id', item_id).eq('user_id', me.id).maybeSingle();
  const res = existing
    ? await sb.from('pledges').update({ amount_chf: amount, anonymous: !!anonymous }).eq('item_id', item_id).eq('user_id', me.id)
    : await sb.from('pledges').insert({ item_id, user_id: me.id, amount_chf: amount, anonymous: !!anonymous });
  if (res.error) return fail('Non salvato, riprova');
  return json({ ok: true });
}

export async function DELETE(req) {
  const { profile: me, error } = await requireUser(req);
  if (error) return error;
  const { item_id } = await req.json().catch(() => ({}));
  if (!item_id) return fail('Regalo non valido');
  const { error: e } = await adminClient().from('pledges').delete().eq('item_id', item_id).eq('user_id', me.id);
  if (e) return fail('Non eliminato, riprova');
  return json({ ok: true });
}
