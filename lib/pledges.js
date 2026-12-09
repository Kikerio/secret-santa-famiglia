import { adminClient, activeEvent, loadPairs } from '@/lib/server';

/** Il Babbo Natale di questo regalo non può contribuirci (né essere invitato). */
export async function isSantaOf(meId, ownerId) {
  const ev = await activeEvent();
  if (!ev) return false;
  const pairs = await loadPairs(ev.id);
  return pairs.some((p) => p.giver === meId && p.receiver === ownerId);
}

/** Si può contribuire? Stesse regole della 003 (item_can_pledge), lato server. */
export async function canPledge(meId, item) {
  const sb = adminClient();
  if (item.owner_id === meId) return false;
  if (item.kind === 'pot') return true;
  if (item.kind !== 'gift') return false;
  const { data: others } = await sb.from('claims').select('item_id').eq('item_id', item.id).neq('claimer_id', meId).limit(1);
  if (!others?.length) return true;
  const { data: any } = await sb.from('pledges').select('item_id').eq('item_id', item.id).limit(1);
  return !!any?.length;
}

/** Regali divisi: quota uguale per ogni partecipante (il prezzo diviso per il numero di persone). */
export async function rebalanceGift(item) {
  if (item.kind !== 'gift') return;
  const sb = adminClient();
  const { data: rows } = await sb.from('pledges').select('user_id').eq('item_id', item.id);
  const n = rows?.length || 0;
  if (!n || !item.price_chf) return;
  const share = Math.max(0.01, Math.round((Number(item.price_chf) / n) * 100) / 100);
  await sb.from('pledges').update({ amount_chf: share }).eq('item_id', item.id);
}
