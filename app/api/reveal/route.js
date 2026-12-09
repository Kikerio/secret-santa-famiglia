export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
import { adminClient, json, fail, requireUser, activeEvent, loadPairs } from '@/lib/server';

export async function GET(req) {
  const { profile: me, error } = await requireUser(req);
  if (error) return error;
  const ev = await activeEvent();
  if (!ev || !ev.drawn_at) return json({ status: 'no-draw' });
  if (!ev.reveal_at || new Date(ev.reveal_at) > new Date())
    return json({ status: 'locked', reveal_at: ev.reveal_at });

  const pairs = await loadPairs(ev.id);
  const { data: people } = await adminClient().from('profiles').select('id, display_name, avatar_url');
  const P = Object.fromEntries((people || []).map((p) => [p.id, p]));
  // Solo il mio Babbo Natale: nessun altro abbinamento in questa risposta.
  const mineSanta = pairs.find((p) => p.receiver === me.id);
  const santaRow = mineSanta ? P[mineSanta.giver] : null;
  const mySanta = santaRow ? { id: santaRow.id, display_name: santaRow.display_name, avatar_url: santaRow.avatar_url } : null;
  return json({ status: 'open', mySanta });
}
