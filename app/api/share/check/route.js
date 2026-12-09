export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
import { adminClient, json, fail, requireUser, activeEvent, loadPairs } from '@/lib/server';

// Prima di chiedere una mano su un regalo: il Babbo Natale non può farlo sui regali
// della persona per cui è Babbo Natale. Il sorteggio resta sul server, la risposta è solo ok/no.
export async function POST(req) {
  const { profile: me, error } = await requireUser(req);
  if (error) return error;
  const { item_id } = await req.json().catch(() => ({}));
  if (!item_id) return fail('Regalo non valido');
  const { data: item } = await adminClient().from('wishlist_items').select('owner_id').eq('id', item_id).maybeSingle();
  if (!item) return fail('Regalo non trovato', 404);
  const ev = await activeEvent();
  if (ev) {
    const pairs = await loadPairs(ev.id);
    if (pairs.some((p) => p.giver === me.id && p.receiver === item.owner_id))
      return fail('Come Babbo Natale non puoi chiedere una mano sui regali di chi devi servire', 403);
  }
  return json({ ok: true });
}
