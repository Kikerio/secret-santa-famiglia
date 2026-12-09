export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
import { adminClient, json, fail, requireUser } from '@/lib/server';
import { isSantaOf } from '@/lib/pledges';

// Invito a "Chiedo una mano" su uno o più account scelti. Chi viene invitato deve accettare.
export async function POST(req) {
  const { profile: me, error } = await requireUser(req);
  if (error) return error;
  const { item_id, invitee_ids } = await req.json().catch(() => ({}));
  if (!item_id || !Array.isArray(invitee_ids) || !invitee_ids.length) return fail('Scegli almeno una persona');
  const sb = adminClient();
  const { data: item } = await sb.from('wishlist_items').select('id, owner_id, kind').eq('id', item_id).maybeSingle();
  if (!item || item.kind !== 'gift') return fail('Solo i regali si possono dividere', 400);
  if (item.owner_id === me.id) return fail('Non puoi chiedere una mano sul tuo stesso regalo', 403);
  // chi invita deve già essere nel regalo (prenotato o con una quota)
  const { data: part } = await sb.from('pledges').select('item_id').eq('item_id', item_id).eq('user_id', me.id).maybeSingle();
  const { data: claim } = await sb.from('claims').select('item_id').eq('item_id', item_id).eq('claimer_id', me.id).maybeSingle();
  if (!part && !claim) return fail('Puoi invitare solo se partecipi a questo regalo', 403);

  const ids = [...new Set(invitee_ids.map(String))].filter((id) => id !== item.owner_id && id !== me.id);
  const { data: existing } = await sb.from('gift_invites').select('invitee_id, status').eq('item_id', item_id).in('invitee_id', ids.length ? ids : ['00000000-0000-0000-0000-000000000000']);
  const done = new Set((existing || []).filter((x) => x.status !== 'declined').map((x) => x.invitee_id));
  const created = [];
  for (const invitee of ids) {
    if (done.has(invitee)) continue;
    if (await isSantaOf(invitee, item.owner_id)) continue; // il Babbo Natale non può entrare
    created.push({ item_id, inviter_id: me.id, invitee_id: invitee, status: 'pending' });
  }
  if (created.length) {
    const { error: e } = await sb.from('gift_invites').upsert(created, { onConflict: 'item_id,invitee_id' });
    if (e) return fail('Invito non inviato, riprova');
  }
  return json({ ok: true, sent: created.length });
}
